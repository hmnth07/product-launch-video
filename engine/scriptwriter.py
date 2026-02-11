"""Scriptwriter — uses Claude API to generate structured video scripts."""

import json
import os

import anthropic
from rich.console import Console

from engine.models import ProjectAnalysis, SceneScript, VideoScript

console = Console()

_SYSTEM_PROMPT = """You are a world-class product video scriptwriter. You create punchy,
high-energy launch videos that feel like movie trailers for developer tools.
Every second counts. No filler. No fluff. Make viewers want to try it NOW.

Your output MUST be valid JSON matching this schema exactly:
{
  "tagline": "short catchy tagline (under 10 words)",
  "tone": "professional|excited|casual|technical",
  "scenes": [
    {
      "type": "intro|feature|code|metrics|flow|outro",
      "narration_text": "what the voiceover says during this scene",
      "visual_description": "what appears on screen",
      "duration_hint": <seconds as number>,
      "data": { <scene-type-specific data> }
    }
  ],
  "total_duration": <number>
}

Scene types and their data fields:
- intro: { "projectName": "...", "tagline": "..." }
- feature: { "headline": "...", "description": "...", "screenshotIndex": 0 }
- code: { "code": "...", "language": "...", "highlightLines": [1,2] }
- metrics: { "items": [{"label": "...", "value": <number>, "icon": "star|download|user|code"}] }
- flow: { "steps": ["step1", "step2"] }
- outro: { "url": "...", "cta": "...", "projectName": "..." }

Rules:
1. Start with a compelling intro (2-3s) — hook the viewer FAST.
2. Show 2-3 features with concrete benefits, not vague claims. Each feature scene: 3-5s.
3. Include a code snippet IF the project has a clear API or CLI usage (4-5s max).
4. Include metrics IF the project has notable stars/downloads (3-4s).
5. End with a clear CTA (2-3s).
6. Keep narration ULTRA short — max 2 sentences per scene. If it can't be said in under 4 seconds, cut it.
7. Total scene duration_hints should sum to approximately the requested duration.
8. Match the tone to the requested style: hacker=technical, saas=professional, indie=casual, enterprise=professional.
9. Output ONLY the JSON, no markdown fences, no explanation.
10. Write like a trailer, not a tutorial. Short punchy sentences. Use power verbs.
11. Each scene should have ONE clear message. Don't cram multiple ideas into a scene.
12. Keep it fast. Every scene must earn its time. Viewers lose interest after 3 seconds of static content."""


async def generate_script(
    analysis: ProjectAnalysis,
    style: str = "auto",
    duration: int = 30,
) -> VideoScript:
    """Generate a structured video script using Claude."""
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        raise RuntimeError("ANTHROPIC_API_KEY not set. Add it to your .env file.")

    resolved_style = _resolve_style(analysis, style)
    user_prompt = _build_prompt(analysis, resolved_style, duration)

    console.print(f"[dim]Style: {resolved_style} | Duration: {duration}s[/dim]")

    client = anthropic.Anthropic(api_key=api_key)
    message = client.messages.create(
        model="claude-sonnet-4-5-20250929",
        max_tokens=4096,
        system=_SYSTEM_PROMPT,
        messages=[{"role": "user", "content": user_prompt}],
    )

    raw_text = message.content[0].text.strip()
    # Strip markdown fences if present
    if raw_text.startswith("```"):
        raw_text = raw_text.split("\n", 1)[1]
        if raw_text.endswith("```"):
            raw_text = raw_text[:-3]

    try:
        data = json.loads(raw_text)
    except json.JSONDecodeError as e:
        console.print(f"[red]Failed to parse Claude response as JSON:[/red] {e}")
        console.print(f"[dim]{raw_text[:500]}[/dim]")
        raise

    scenes = [SceneScript(**s) for s in data.get("scenes", [])]

    return VideoScript(
        tagline=data.get("tagline", analysis.tagline or analysis.name),
        tone=data.get("tone", "professional"),
        scenes=scenes,
        total_duration=data.get("total_duration", duration),
    )


def _resolve_style(analysis: ProjectAnalysis, style: str) -> str:
    """Auto-detect the best style based on project characteristics."""
    if style != "auto":
        return style

    lang = analysis.language.lower()
    topics = [t.lower() for t in analysis.topics]
    desc = analysis.description.lower()

    # Hacker: terminal tools, CLI, Rust/Go/C, systems programming
    hacker_signals = {"rust", "go", "c", "cpp", "cli", "terminal", "shell", "vim", "neovim"}
    if lang in hacker_signals or any(t in hacker_signals for t in topics):
        return "hacker"

    # Enterprise: Java, C#, large star counts, "enterprise" in description
    if lang in {"java", "csharp", "kotlin"} or "enterprise" in desc:
        return "enterprise"

    # Indie: small projects, creative tools, game dev
    indie_signals = {"game", "creative", "art", "music", "pixel", "retro"}
    if any(t in indie_signals for t in topics) or any(s in desc for s in indie_signals):
        return "indie"

    # Default: SaaS
    return "saas"


def _build_prompt(analysis: ProjectAnalysis, style: str, duration: int) -> str:
    """Build the user prompt for Claude with project context."""
    features_text = "\n".join(f"- {f}" for f in analysis.features) if analysis.features else "Not specified"
    tech_text = ", ".join(analysis.tech_stack) if analysis.tech_stack else "Not specified"

    screenshot_note = ""
    if analysis.screenshots:
        screenshot_note = f"\nThere are {len(analysis.screenshots)} screenshots available (indices 0-{len(analysis.screenshots)-1}). Use screenshotIndex in feature scenes to reference them."

    return f"""Create a {duration}-second product launch video script for this project:

PROJECT DETAILS:
- Name: {analysis.name}
- Description: {analysis.description}
- Language: {analysis.language}
- Stars: {analysis.stars} | Forks: {analysis.forks} | Contributors: {analysis.contributors}
- Topics: {', '.join(analysis.topics) if analysis.topics else 'N/A'}
- URL: {analysis.url}

FEATURES:
{features_text}

TECH STACK: {tech_text}

README SUMMARY:
{analysis.readme_summary[:1500]}
{screenshot_note}

STYLE: {style}
TARGET DURATION: {duration} seconds

Generate the video script JSON now."""
