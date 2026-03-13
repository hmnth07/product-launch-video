"""LaunchVid CLI — generate product launch videos from a URL."""

from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path
from typing import Optional

import typer
from dotenv import load_dotenv
from rich.console import Console
from rich.panel import Panel

from engine.models import VideoOptions

load_dotenv()

app = typer.Typer(
    name="launchvid",
    help="Generate polished product launch videos from a URL.",
    add_completion=False,
)
console = Console()


@app.command()
def main(
    url: str = typer.Argument(..., help="Project URL (GitHub repo or live site)"),
    style: str = typer.Option(
        "auto",
        "--style",
        "-s",
        help="Video style: hacker, saas, indie, enterprise, or auto",
    ),
    duration: int = typer.Option(
        30, "--duration", "-d", help="Target duration in seconds"
    ),
    format: str = typer.Option(
        "landscape",
        "--format",
        "-f",
        help="Output format: landscape, vertical, or square",
    ),
    music: Optional[Path] = typer.Option(
        None, "--music", "-m", help="Custom music track path"
    ),
    voice: str = typer.Option(
        "Adam", "--voice", help="ElevenLabs voice ID"
    ),
    output: Optional[Path] = typer.Option(
        None, "--output", "-o", help="Output file path"
    ),
    preview: bool = typer.Option(
        False, "--preview", help="Open Remotion preview instead of rendering"
    ),
    spec_only: bool = typer.Option(
        False, "--spec-only", help="Generate spec JSON without rendering"
    ),
    from_spec: Optional[Path] = typer.Option(
        None, "--from-spec", help="Render from existing spec JSON"
    ),
    no_voiceover: bool = typer.Option(
        False, "--no-voiceover", help="Skip voiceover, music only"
    ),
    verbose: bool = typer.Option(
        False, "--verbose", "-v", help="Detailed logging"
    ),
) -> None:
    """Generate a product launch video from a project URL."""
    console.print(
        Panel(
            f"[bold green]LaunchVid[/bold green] — Generating launch video for:\n[cyan]{url}[/cyan]",
            border_style="green",
        )
    )

    options = VideoOptions(
        style=style,
        duration=duration,
        format=format,
        music_path=music,
        voice_id=voice,
        output_path=output,
        preview=preview,
        spec_only=spec_only,
        from_spec=from_spec,
        no_voiceover=no_voiceover,
        verbose=verbose,
    )

    if from_spec:
        console.print(f"[yellow]Rendering from existing spec:[/yellow] {from_spec}")
        from engine.orchestrator import render_from_spec

        result = asyncio.run(render_from_spec(from_spec, options))
        console.print(f"\n[bold green]Video rendered:[/bold green] {result}")
        return

    from engine.orchestrator import generate_video

    result = asyncio.run(generate_video(url, options))
    console.print(f"\n[bold green]Video generated:[/bold green] {result}")


@app.command()
def analyze(
    url: str = typer.Argument(..., help="Project URL to analyze"),
    verbose: bool = typer.Option(False, "--verbose", "-v"),
) -> None:
    """Analyze a project and print the analysis JSON."""
    from engine.analyzer import analyze_project

    console.print(f"[cyan]Analyzing:[/cyan] {url}")
    analysis = asyncio.run(analyze_project(url))
    console.print_json(analysis.model_dump_json(indent=2))


@app.command()
def script(
    url: str = typer.Argument(..., help="Project URL"),
    style: str = typer.Option("auto", "--style", "-s"),
    duration: int = typer.Option(30, "--duration", "-d"),
) -> None:
    """Generate a video script from a project URL."""
    from engine.analyzer import analyze_project
    from engine.scriptwriter import generate_script

    console.print(f"[cyan]Analyzing:[/cyan] {url}")
    analysis = asyncio.run(analyze_project(url))

    console.print("[cyan]Generating script...[/cyan]")
    video_script = asyncio.run(generate_script(analysis, style, duration))
    console.print_json(video_script.model_dump_json(indent=2))


@app.command()
def timeline(
    url: str = typer.Argument(..., help="Project URL"),
    style: str = typer.Option("auto", "--style", "-s"),
    duration: int = typer.Option(30, "--duration", "-d"),
) -> None:
    """Generate a beat-synced timeline from a project URL."""
    from engine.analyzer import analyze_project
    from engine.music import analyze_beats, select_track
    from engine.scriptwriter import generate_script
    from engine.timeline import compute_timeline

    console.print(f"[cyan]Analyzing:[/cyan] {url}")
    analysis = asyncio.run(analyze_project(url))

    console.print("[cyan]Generating script...[/cyan]")
    video_script = asyncio.run(generate_script(analysis, style, duration))

    console.print("[cyan]Analyzing music beats...[/cyan]")
    track = select_track(style, duration)
    beats = analyze_beats(track, float(duration))

    console.print("[cyan]Computing timeline...[/cyan]")
    tl = compute_timeline(video_script, beats, float(duration), fps=30)
    console.print_json(tl.model_dump_json(indent=2))


@app.command()
def setup() -> None:
    """Set up dependencies and API keys for LaunchVid."""
    import os
    import subprocess

    from rich.prompt import Prompt

    project_root = Path(__file__).parent
    remotion_dir = project_root / "remotion"
    env_path = project_root / ".env"

    console.print(
        Panel("[bold green]LaunchVid Setup[/bold green]", border_style="green")
    )

    # 1. Install Remotion dependencies
    node_modules = remotion_dir / "node_modules"
    if not node_modules.exists():
        console.print("[cyan]Installing Remotion dependencies...[/cyan]")
        result = subprocess.run(
            ["npm", "install"],
            cwd=str(remotion_dir),
            capture_output=True,
            text=True,
        )
        if result.returncode != 0:
            console.print(f"[red]npm install failed:[/red]\n{result.stderr}")
            raise typer.Exit(1)
        console.print("[green]Remotion dependencies installed.[/green]")
    else:
        console.print("[dim]Remotion dependencies already installed.[/dim]")

    # 2. Install Playwright chromium
    console.print("[cyan]Checking Playwright chromium...[/cyan]")
    result = subprocess.run(
        [sys.executable, "-m", "playwright", "install", "chromium"],
        capture_output=True,
        text=True,
    )
    if result.returncode == 0:
        console.print("[green]Playwright chromium ready.[/green]")
    else:
        console.print("[yellow]Playwright install had issues (may already be installed).[/yellow]")

    # 3. Check/prompt for API keys
    env_vars = {}
    if env_path.exists():
        for line in env_path.read_text().splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                env_vars[k.strip()] = v.strip()

    required_keys = {
        "ANTHROPIC_API_KEY": "Anthropic API key (for script generation)",
        "ELEVENLABS_API_KEY": "ElevenLabs API key (for voiceover, optional)",
    }

    updated = False
    for key, desc in required_keys.items():
        if key not in env_vars and not os.getenv(key):
            value = Prompt.ask(f"[cyan]{desc}[/cyan]", default="skip")
            if value and value != "skip":
                env_vars[key] = value
                updated = True
        else:
            console.print(f"[dim]{key} already set.[/dim]")

    if updated:
        lines = [f"{k}={v}" for k, v in env_vars.items()]
        env_path.write_text("\n".join(lines) + "\n")
        console.print(f"[green]API keys saved to {env_path}[/green]")

    console.print(
        Panel(
            "[bold green]Setup complete![/bold green]\n\n"
            "Run: [cyan]python cli.py main <url>[/cyan] to generate your first video.",
            border_style="green",
        )
    )


if __name__ == "__main__":
    app()
