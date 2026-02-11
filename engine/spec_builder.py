"""Spec builder — generates the Remotion-consumable video_spec.json."""

import json
import shutil
import ssl
import urllib.request
from pathlib import Path
from typing import List, Optional

from rich.console import Console

from engine.models import (
    AudioSpec,
    BeatAnalysis,
    MetaSpec,
    ProjectAnalysis,
    SceneSpec,
    ThemeSpec,
    Timeline,
    VideoOptions,
    VideoScript,
    VideoSpec,
    VoiceoverResult,
)
from engine.timeline import TRANSITION_FRAMES

console = Console()

_TEMPLATES_DIR = Path(__file__).parent.parent / "templates"
_OUTPUT_DIR = Path(__file__).parent.parent / "output"
_REMOTION_PUBLIC = Path(__file__).parent.parent / "remotion" / "public"

# Format → dimensions
_FORMAT_DIMS = {
    "landscape": (1920, 1080),
    "vertical": (1080, 1920),
    "square": (1080, 1080),
}


def build_spec(
    analysis: ProjectAnalysis,
    script: VideoScript,
    timeline: Timeline,
    beats: BeatAnalysis,
    voiceover: Optional[VoiceoverResult],
    options: VideoOptions,
) -> VideoSpec:
    """Build the complete video spec JSON from all pipeline outputs."""
    fps = timeline.fps
    width, height = _FORMAT_DIMS.get(options.format, (1920, 1080))

    # Load theme from template
    theme = _load_theme(options.style if options.style != "auto" else "saas")

    # Build meta
    meta = MetaSpec(
        fps=fps,
        width=width,
        height=height,
        durationInFrames=timeline.total_frames,
        format=options.format,
        transition_frames=TRANSITION_FRAMES,
    )

    # Build audio spec — use relative path for files inside remotion/public/
    music_str = ""
    if options.music_path and options.music_path.exists():
        try:
            rel = options.music_path.resolve().relative_to(_REMOTION_PUBLIC.resolve())
            music_str = str(rel)
        except ValueError:
            music_str = str(options.music_path)

    # Check for SFX files in remotion/public/sfx/
    sfx_whoosh = ""
    sfx_impact = ""
    sfx_dir = _REMOTION_PUBLIC / "sfx"
    if (sfx_dir / "whoosh.wav").exists():
        sfx_whoosh = "sfx/whoosh.wav"
    if (sfx_dir / "impact.wav").exists():
        sfx_impact = "sfx/impact.wav"

    audio = AudioSpec(
        music_path=music_str,
        voiceover_path=str(voiceover.audio_path) if voiceover and voiceover.duration > 0 else "",
        music_volume=0.3 if voiceover and voiceover.duration > 0 else 0.6,
        voiceover_volume=1.0,
        beats=beats.beats,
        drops=beats.drops,
        sfx_whoosh_path=sfx_whoosh,
        sfx_impact_path=sfx_impact,
    )

    # Build scene specs
    scenes = _build_scenes(timeline, script, analysis, voiceover)

    spec = VideoSpec(
        meta=meta,
        theme=theme,
        audio=audio,
        scenes=scenes,
    )

    return spec


def save_spec(spec: VideoSpec, output_path: Optional[Path] = None) -> Path:
    """Save the spec JSON to disk."""
    path = output_path or (_OUTPUT_DIR / "video_spec.json")
    path.parent.mkdir(parents=True, exist_ok=True)

    # Convert to camelCase for Remotion consumption
    data = _to_camel_case_deep(spec.model_dump())
    path.write_text(json.dumps(data, indent=2))

    console.print(f"[green]Spec saved:[/green] {path}")
    return path


def _load_theme(style: str) -> ThemeSpec:
    """Load theme from a template JSON file."""
    template_path = _TEMPLATES_DIR / f"{style}.json"
    if not template_path.exists():
        console.print(f"[yellow]Template not found: {style}, using defaults[/yellow]")
        return ThemeSpec(name=style)

    data = json.loads(template_path.read_text())
    colors = data.get("colors", {})
    typo = data.get("typography", {})

    return ThemeSpec(
        name=data.get("name", style),
        background=colors.get("background", "#ffffff"),
        primary=colors.get("primary", "#2563eb"),
        secondary=colors.get("secondary", "#1e40af"),
        accent=colors.get("accent", "#3b82f6"),
        text=colors.get("text", "#111111"),
        text_muted=colors.get("textMuted", "#666666"),
        font_family=typo.get("bodyFont", "Inter"),
        heading_font=typo.get("headingFont", "Inter"),
        code_font=typo.get("codeFont", "JetBrains Mono"),
    )


def _build_scenes(
    timeline: Timeline,
    script: VideoScript,
    analysis: ProjectAnalysis,
    voiceover: Optional[VoiceoverResult],
) -> List[SceneSpec]:
    """Convert timeline scenes to Remotion SceneSpecs with enriched data."""
    specs: List[SceneSpec] = []

    for i, ts in enumerate(timeline.scenes):
        # Get the corresponding script scene for narration/visual data
        script_scene = script.scenes[i] if i < len(script.scenes) else None

        data = dict(ts.data)

        # Enrich data based on scene type
        if ts.type == "intro":
            data.setdefault("projectName", analysis.name)
            data.setdefault("tagline", script.tagline or analysis.tagline or analysis.description[:80])
            if analysis.logo_url:
                local_logo = _download_logo(analysis.logo_url)
                if local_logo:
                    data["logoUrl"] = local_logo
                # If download failed, skip logo entirely rather than using an external URL

        elif ts.type == "feature":
            # Copy screenshot to remotion/public/ and use relative path
            screenshot_idx = data.get("screenshotIndex", i - 1)
            if 0 <= screenshot_idx < len(analysis.screenshots):
                src = analysis.screenshots[screenshot_idx].path
                if src.exists():
                    dest_dir = _REMOTION_PUBLIC / "captures"
                    dest_dir.mkdir(parents=True, exist_ok=True)
                    dest = dest_dir / src.name
                    shutil.copy2(str(src), str(dest))
                    data["screenshotPath"] = f"captures/{src.name}"

        elif ts.type == "code":
            data.setdefault("language", analysis.language.lower() or "javascript")

        elif ts.type == "metrics":
            if "items" not in data and analysis.stars > 0:
                items = []
                if analysis.stars > 0:
                    items.append({"label": "GitHub Stars", "value": analysis.stars, "icon": "star"})
                if analysis.forks > 0:
                    items.append({"label": "Forks", "value": analysis.forks, "icon": "code"})
                if analysis.contributors > 0:
                    items.append({"label": "Contributors", "value": analysis.contributors, "icon": "user"})
                data["items"] = items

        elif ts.type == "outro":
            data.setdefault("url", analysis.url)
            data.setdefault("projectName", analysis.name)
            data.setdefault("cta", "Try it now")

        # Attach voiceover segment
        if ts.voiceover_segment and voiceover and voiceover.segments:
            matching = [
                s for s in voiceover.segments if s.get("scene_type") == ts.type
            ]
            if matching:
                data["voiceoverSegment"] = {
                    "start": matching[0]["start"],
                    "end": matching[0]["end"],
                }
            else:
                data["voiceoverSegment"] = ts.voiceover_segment

        specs.append(SceneSpec(
            type=ts.type,
            startFrame=ts.start_frame,
            durationInFrames=ts.duration_in_frames,
            transition=ts.transition,
            data=data,
        ))

    return specs


def _download_logo(url: str) -> Optional[str]:
    """Download logo from URL to remotion/public/ and return relative path."""
    try:
        _REMOTION_PUBLIC.mkdir(parents=True, exist_ok=True)
        # Determine extension from URL, default to .png
        ext = Path(url.split("?")[0]).suffix or ".png"
        dest = _REMOTION_PUBLIC / f"logo{ext}"
        # Try default SSL first, fall back to unverified for macOS missing certs
        try:
            urllib.request.urlretrieve(url, str(dest))
        except Exception:
            ctx = ssl._create_unverified_context()
            req = urllib.request.Request(url)
            with urllib.request.urlopen(req, context=ctx) as resp, open(str(dest), "wb") as f:
                f.write(resp.read())
        console.print(f"[green]Logo downloaded:[/green] {dest}")
        return f"logo{ext}"
    except Exception as e:
        console.print(f"[yellow]Failed to download logo: {e}[/yellow]")
        return None


def _to_camel_case_deep(obj):
    """Recursively convert snake_case keys to camelCase."""
    if isinstance(obj, dict):
        new = {}
        for k, v in obj.items():
            # Convert snake_case to camelCase
            parts = k.split("_")
            camel = parts[0] + "".join(p.capitalize() for p in parts[1:])
            new[camel] = _to_camel_case_deep(v)
        return new
    if isinstance(obj, list):
        return [_to_camel_case_deep(item) for item in obj]
    return obj
