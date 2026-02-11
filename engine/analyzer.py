"""Project analyzer — scrapes GitHub repos and websites to build a ProjectAnalysis."""

import os
import re
from pathlib import Path
from typing import List, Tuple
from urllib.parse import urlparse

import httpx
from rich.console import Console

from engine.models import ProjectAnalysis, Screenshot

console = Console()

_GITHUB_API = "https://api.github.com"
_OUTPUT_DIR = Path(__file__).parent.parent / "output"


async def analyze_project(url: str) -> ProjectAnalysis:
    """Main entry: dispatches to GitHub or web analyzer based on URL."""
    parsed = urlparse(url)
    if "github.com" in parsed.netloc:
        return await _analyze_github(url)
    return await _analyze_website(url)


# ── GitHub analyzer ──────────────────────────────────────────────────────────


def _parse_github_url(url: str) -> Tuple[str, str]:
    """Extract owner/repo from a GitHub URL."""
    parsed = urlparse(url)
    parts = parsed.path.strip("/").split("/")
    if len(parts) < 2:
        raise ValueError(f"Invalid GitHub URL: {url}")
    return parts[0], parts[1]


async def _analyze_github(url: str) -> ProjectAnalysis:
    """GitHub API: repo info, README, releases, contributors count."""
    owner, repo = _parse_github_url(url)
    headers = {"Accept": "application/vnd.github.v3+json"}
    token = os.getenv("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = f"Bearer {token}"

    async with httpx.AsyncClient(headers=headers, timeout=30) as client:
        # Fetch repo info + README + contributors in parallel
        repo_resp, readme_resp, contribs_resp = await _gather_requests(
            client,
            f"{_GITHUB_API}/repos/{owner}/{repo}",
            f"{_GITHUB_API}/repos/{owner}/{repo}/readme",
            f"{_GITHUB_API}/repos/{owner}/{repo}/contributors?per_page=1&anon=true",
        )

        repo_data = repo_resp.json() if repo_resp.status_code == 200 else {}
        readme_text = _decode_readme(readme_resp) if readme_resp.status_code == 200 else ""
        contributors = _parse_contributor_count(contribs_resp)

        features, tech_stack = _extract_features_from_readme(readme_text)

        # Attempt screenshots of homepage if it exists
        homepage = repo_data.get("homepage", "")
        screenshots: List[Screenshot] = []
        if homepage:
            try:
                screenshots = await _capture_screenshots(homepage, _OUTPUT_DIR / "captures")
            except Exception as e:
                console.print(f"[yellow]Screenshot capture failed:[/yellow] {e}")

        return ProjectAnalysis(
            url=url,
            name=repo_data.get("name", repo),
            description=repo_data.get("description", ""),
            tagline=repo_data.get("description", ""),
            language=repo_data.get("language", ""),
            topics=repo_data.get("topics", []),
            stars=repo_data.get("stargazers_count", 0),
            forks=repo_data.get("forks_count", 0),
            contributors=contributors,
            features=features,
            tech_stack=tech_stack,
            readme_summary=readme_text[:2000],
            screenshots=screenshots,
            logo_url=repo_data.get("owner", {}).get("avatar_url"),
            homepage_url=homepage or None,
            source_type="github",
        )


async def _gather_requests(
    client: httpx.AsyncClient, *urls: str
) -> List[httpx.Response]:
    """Fetch multiple URLs concurrently."""
    import asyncio

    tasks = [client.get(url) for url in urls]
    return await asyncio.gather(*tasks)


def _decode_readme(resp: httpx.Response) -> str:
    """Decode base64-encoded README content from GitHub API."""
    import base64

    data = resp.json()
    content = data.get("content", "")
    encoding = data.get("encoding", "base64")
    if encoding == "base64" and content:
        return base64.b64decode(content).decode("utf-8", errors="replace")
    return content


def _parse_contributor_count(resp: httpx.Response) -> int:
    """Extract total contributor count from the Link header pagination."""
    if resp.status_code != 200:
        return 0
    # GitHub returns contributor count in the Link header last page
    link = resp.headers.get("Link", "")
    match = re.search(r'page=(\d+)>; rel="last"', link)
    if match:
        return int(match.group(1))
    # If no pagination, count items directly
    data = resp.json()
    return len(data) if isinstance(data, list) else 0


def _extract_features_from_readme(readme: str) -> Tuple[List[str], List[str]]:
    """Extract feature bullets and tech stack from README markdown."""
    features: List[str] = []
    tech_stack: List[str] = []

    lines = readme.split("\n")
    in_features_section = False
    in_tech_section = False

    for line in lines:
        lower = line.lower().strip()

        # Detect section headers
        if re.match(r"^#{1,3}\s+.*(feature|highlight|what|why|benefit)", lower):
            in_features_section = True
            in_tech_section = False
            continue
        if re.match(r"^#{1,3}\s+.*(tech|stack|built with|dependencies|powered)", lower):
            in_tech_section = True
            in_features_section = False
            continue
        if re.match(r"^#{1,3}\s+", lower):
            in_features_section = False
            in_tech_section = False
            continue

        # Extract bullet points
        bullet = re.match(r"^[\s]*[-*]\s+(.+)", line)
        if bullet:
            text = bullet.group(1).strip()
            # Strip markdown formatting
            text = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
            text = re.sub(r"`(.+?)`", r"\1", text)
            text = text.strip()
            if len(text) > 5 and len(text) < 200:
                if in_features_section:
                    features.append(text)
                elif in_tech_section:
                    tech_stack.append(text)

    return features[:8], tech_stack[:10]


# ── Website analyzer ─────────────────────────────────────────────────────────


async def _analyze_website(url: str) -> ProjectAnalysis:
    """Playwright: scrape live site, extract text, take screenshots."""
    screenshots = await _capture_screenshots(url, _OUTPUT_DIR / "captures")

    # Also scrape page text for analysis
    page_text = ""
    title = ""
    try:
        from playwright.async_api import async_playwright

        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True)
            page = await browser.new_page(viewport={"width": 1920, "height": 1080})
            await page.goto(url, wait_until="networkidle", timeout=30000)
            title = await page.title()
            page_text = await page.inner_text("body")
            page_text = page_text[:3000]
            await browser.close()
    except Exception as e:
        console.print(f"[yellow]Text extraction failed:[/yellow] {e}")

    parsed = urlparse(url)
    name = title or parsed.netloc.replace("www.", "")

    return ProjectAnalysis(
        url=url,
        name=name,
        description=page_text[:500],
        tagline=title,
        screenshots=screenshots,
        homepage_url=url,
        source_type="website",
    )


async def _capture_screenshots(url: str, output_dir: Path) -> List[Screenshot]:
    """Playwright: navigate site, capture hero + key pages."""
    output_dir.mkdir(parents=True, exist_ok=True)
    screenshots: List[Screenshot] = []

    try:
        from playwright.async_api import async_playwright

        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True)
            page = await browser.new_page(viewport={"width": 1920, "height": 1080})

            # Navigate to the page
            await page.goto(url, wait_until="networkidle", timeout=30000)
            title = await page.title()

            # 1. Hero screenshot (above the fold)
            hero_path = output_dir / "hero.png"
            await page.screenshot(path=str(hero_path), full_page=False)
            screenshots.append(
                Screenshot(path=hero_path, page_title=f"{title} — Hero")
            )

            # 2. Scroll down and capture mid-page
            await page.evaluate("window.scrollTo(0, window.innerHeight)")
            await page.wait_for_timeout(1000)
            mid_path = output_dir / "mid_page.png"
            await page.screenshot(path=str(mid_path), full_page=False)
            screenshots.append(
                Screenshot(path=mid_path, page_title=f"{title} — Features")
            )

            # 3. Scroll further and capture
            await page.evaluate("window.scrollTo(0, window.innerHeight * 2)")
            await page.wait_for_timeout(1000)
            bottom_path = output_dir / "bottom_page.png"
            await page.screenshot(path=str(bottom_path), full_page=False)
            screenshots.append(
                Screenshot(path=bottom_path, page_title=f"{title} — Details")
            )

            # 4. Try clicking a primary CTA and capture the result
            try:
                cta = page.locator(
                    'a:has-text("Get Started"), '
                    'a:has-text("Try"), '
                    'a:has-text("Demo"), '
                    'a:has-text("Sign Up"), '
                    'button:has-text("Get Started"), '
                    'button:has-text("Try")'
                ).first
                if await cta.is_visible(timeout=3000):
                    await cta.click()
                    await page.wait_for_timeout(2000)
                    cta_path = output_dir / "cta_page.png"
                    await page.screenshot(path=str(cta_path), full_page=False)
                    cta_title = await page.title()
                    screenshots.append(
                        Screenshot(path=cta_path, page_title=f"{cta_title} — CTA")
                    )
            except Exception:
                pass  # CTA click is best-effort

            await browser.close()

    except Exception as e:
        console.print(f"[yellow]Screenshot capture error:[/yellow] {e}")

    return screenshots
