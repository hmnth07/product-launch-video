"""Orchestrator — main pipeline coordinator that wires all modules together."""

import asyncio
import concurrent.futures
import json
import subprocess
from pathlib import Path

from rich.console import Console
from rich.progress import Progress, SpinnerColumn, TextColumn

from engine.models import VideoOptions, VoiceoverResult

console = Console()

_PROJECT_ROOT = Path(__file__).parent.parent
_REMOTION_DIR = _PROJECT_ROOT / "remotion"
_OUTPUT_DIR = _PROJECT_ROOT / "output"


async def generate_video(url: str, options: VideoOptions) -> Path:
    """Full pipeline: URL → analysis → script → assets → spec → render → MP4.

    Steps 3, 4, 5 run in parallel (voiceover, screenshots, music).
    """
    import os

    # Pre-flight checks
    if not (_REMOTION_DIR / "node_modules").exists():
        console.print(
            "[red]Remotion dependencies not installed.[/red]\n"
            "Run [cyan]python cli.py setup[/cyan] first."
        )
        raise RuntimeError("Run `python cli.py setup` to install dependencies.")

    if not os.getenv("ANTHROPIC_API_KEY"):
        console.print(
            "[red]ANTHROPIC_API_KEY not set.[/red]\n"
            "Run [cyan]python cli.py setup[/cyan] to configure API keys."
        )
        raise RuntimeError("Run `python cli.py setup` to configure API keys.")

    from engine.analyzer import analyze_project
    from engine.music import analyze_beats, generate_fallback_track, generate_sfx, select_track
    from engine.scriptwriter import generate_script
    from engine.spec_builder import build_spec, save_spec
    from engine.timeline import compute_timeline
    from engine.voiceover import generate_voiceover

    with Progress(
        SpinnerColumn(),
        TextColumn("[progress.description]{task.description}"),
        console=console,
    ) as progress:
        # Step 1: Analyze project
        task = progress.add_task("Analyzing project...", total=None)
        analysis = await analyze_project(url)
        progress.update(task, description=f"[green]Analyzed: {analysis.name}[/green]")

        # Step 2: Generate script
        task = progress.add_task("Generating script with Claude...", total=None)
        resolved_style = options.style
        script = await generate_script(analysis, resolved_style, options.duration)
        resolved_style = options.style if options.style != "auto" else "saas"
        progress.update(task, description=f"[green]Script: {len(script.scenes)} scenes[/green]")

        # Steps 3, 4, 5: Parallel — voiceover + music analysis
        task = progress.add_task("Generating voiceover & analyzing music...", total=None)

        # Voiceover (skip if --no-voiceover)
        voiceover_coro = (
            _noop_voiceover()
            if options.no_voiceover
            else generate_voiceover(script, options.voice_id)
        )

        # Music selection and beat analysis
        music_path = options.music_path or select_track(resolved_style, options.duration)

        # Run beat analysis in a thread (asyncio.to_thread requires 3.9+)
        loop = asyncio.get_event_loop()
        beats_future = loop.run_in_executor(
            None, analyze_beats, music_path, float(options.duration)
        )

        # Generate SFX in parallel too
        sfx_future = loop.run_in_executor(
            None, generate_sfx, _REMOTION_DIR / "public"
        )

        voiceover, beats, _sfx = await asyncio.gather(
            voiceover_coro,
            beats_future,
            sfx_future,
        )

        # Generate fallback track if no real music file exists
        if not music_path.exists() or not music_path.stat().st_size:
            remotion_public = _REMOTION_DIR / "public"
            music_path = generate_fallback_track(
                beats, float(options.duration), remotion_public
            )

        # Update music path in options for the spec
        options.music_path = music_path

        progress.update(task, description="[green]Audio assets ready[/green]")

        # Step 6: Compute timeline
        task = progress.add_task("Computing beat-synced timeline...", total=None)
        voiceover_dur = voiceover.duration if voiceover else 0.0
        timeline = compute_timeline(script, beats, voiceover_dur, fps=30)
        progress.update(task, description="[green]Timeline computed[/green]")

        # Step 7: Build spec JSON
        task = progress.add_task("Building video spec...", total=None)
        spec = build_spec(analysis, script, timeline, beats, voiceover, options)
        spec_path = save_spec(spec)
        progress.update(task, description=f"[green]Spec saved: {spec_path.name}[/green]")

        if options.spec_only:
            return spec_path

        # Step 8: Render with Remotion
        if options.preview:
            task = progress.add_task("Opening Remotion preview...", total=None)
            _launch_remotion_preview(spec_path)
            progress.update(task, description="[green]Preview opened[/green]")
            return spec_path

        task = progress.add_task("Rendering video with Remotion...", total=None)
        output_path = options.output_path or (_OUTPUT_DIR / f"{analysis.name}_launch.mp4")
        _render_with_remotion(spec_path, output_path)
        progress.update(task, description=f"[green]Rendered: {output_path.name}[/green]")

        return output_path


async def render_from_spec(spec_path: Path, options: VideoOptions) -> Path:
    """Render a video from an existing spec JSON."""
    if not spec_path.exists():
        raise FileNotFoundError(f"Spec file not found: {spec_path}")

    data = json.loads(spec_path.read_text())
    project_name = "video"
    for scene in data.get("scenes", []):
        if scene.get("type") == "intro":
            project_name = scene.get("data", {}).get("projectName", "video")
            break

    if options.preview:
        _launch_remotion_preview(spec_path)
        return spec_path

    output_path = options.output_path or (_OUTPUT_DIR / f"{project_name}_launch.mp4")
    _render_with_remotion(spec_path, output_path)
    return output_path


def _render_with_remotion(spec_path: Path, output_path: Path) -> None:
    """Call Remotion CLI to render the video."""
    output_path.parent.mkdir(parents=True, exist_ok=True)

    cmd = [
        "npx", "remotion", "render",
        "src/index.ts",
        "LaunchVideo",
        str(output_path),
        "--props", str(spec_path),
    ]

    console.print(f"[dim]Running: {' '.join(cmd)}[/dim]")

    result = subprocess.run(
        cmd,
        cwd=str(_REMOTION_DIR),
        capture_output=True,
        text=True,
        timeout=300,
    )

    if result.returncode != 0:
        console.print(f"[red]Remotion render failed:[/red]\n{result.stderr}")
        raise RuntimeError(f"Remotion render failed: {result.stderr[:500]}")

    console.print(f"[green]Render complete:[/green] {output_path}")


def _launch_remotion_preview(spec_path: Path) -> None:
    """Open Remotion studio for previewing the video."""
    cmd = [
        "npx", "remotion", "studio",
        "--props", str(spec_path),
    ]

    console.print(f"[dim]Opening Remotion studio...[/dim]")
    subprocess.Popen(cmd, cwd=str(_REMOTION_DIR))


async def _noop_voiceover() -> VoiceoverResult:
    """Return an empty voiceover result when --no-voiceover is set."""
    return VoiceoverResult(
        audio_path=Path("/dev/null"),
        duration=0.0,
        word_timestamps=[],
        segments=[],
    )
