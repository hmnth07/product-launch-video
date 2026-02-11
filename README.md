# LaunchVid

Generate polished product launch videos from a URL. One command. No editing. No templates. Just give it your GitHub repo or live site and get a beat-synced, narrated, professionally styled MP4.

```bash
python cli.py main https://github.com/honojs/hono --style hacker --duration 30
```

## Quick Start

```bash
# Clone
git clone https://github.com/youruser/product-launch-video.git
cd product-launch-video

# Install
pip install -r requirements.txt
python cli.py setup

# Generate
python cli.py main https://github.com/your/project
```

## How It Works

```
URL ──► Analyze ──► Script (Claude) ──► Voiceover (ElevenLabs)
                                              │
              ┌───────────────────────────────┘
              ▼
        Music + Beats (librosa) ──► Beat-Synced Timeline ──► JSON Spec ──► Remotion ──► MP4
```

1. **Analyze** — scrapes GitHub API + README, captures screenshots with Playwright
2. **Script** — Claude writes a structured scene-by-scene script with timing hints
3. **Voiceover** — ElevenLabs generates narration with word-level timestamps
4. **Music** — selects a track by style, extracts beats/drops with librosa
5. **Timeline** — snaps scene boundaries to beats and drops for music sync
6. **Spec** — compiles everything into a JSON contract
7. **Render** — Remotion renders the final MP4 with transitions, SFX, and beat-synced animations

## Styles

| Style | Aesthetic |
|-------|-----------|
| `hacker` | Dark terminal, green text, scanlines, CRT curvature, glitch transitions |
| `saas` | Clean white, blue accents, smooth slides |
| `indie` | Warm amber, bouncy transitions, playful |
| `enterprise` | Dark navy, professional blues, subtle fades |
| `auto` | Auto-detected from project language and topics |

## CLI Reference

```
python cli.py main <url>           # Generate a video
python cli.py setup                # Install deps + configure API keys
python cli.py analyze <url>        # Print project analysis JSON
python cli.py script <url>         # Print generated script JSON
python cli.py timeline <url>       # Print beat-synced timeline JSON
```

### Options

| Flag | Default | Description |
|------|---------|-------------|
| `--style, -s` | `auto` | Video style: hacker, saas, indie, enterprise, auto |
| `--duration, -d` | `30` | Target duration in seconds |
| `--format, -f` | `landscape` | Output format: landscape, vertical, square |
| `--music, -m` | bundled | Custom music track path |
| `--voice` | `Adam` | ElevenLabs voice ID |
| `--output, -o` | auto | Output file path |
| `--preview` | off | Open Remotion studio instead of rendering |
| `--spec-only` | off | Generate spec JSON without rendering |
| `--from-spec` | - | Render from existing spec JSON |
| `--no-voiceover` | off | Skip voiceover, music only |
| `--verbose, -v` | off | Detailed logging |

## Architecture

```
product-launch-video/
├── cli.py                     # Typer CLI entry point
├── engine/                    # Python intelligence layer
│   ├── models.py              # Pydantic models (shared types)
│   ├── analyzer.py            # GitHub API + Playwright scraping
│   ├── scriptwriter.py        # Claude → structured video script
│   ├── voiceover.py           # ElevenLabs TTS + word timestamps
│   ├── music.py               # Track selection + beats + SFX synthesis
│   ├── timeline.py            # Beat-snap algorithm
│   ├── spec_builder.py        # Builds video_spec.json
│   └── orchestrator.py        # Pipeline coordinator
├── templates/                 # Style preset JSONs
├── assets/music/              # Bundled music tracks
├── remotion/                  # Video renderer (React/TypeScript)
│   └── src/
│       ├── LaunchVideo.tsx     # Main composition
│       ├── components/        # Scene + audio + SFX components
│       ├── styles/            # Theme system
│       └── utils/             # Animations, types
└── output/                    # Generated videos + specs
```

## Requirements

- Python 3.8+
- Node.js 18+
- API keys: `ANTHROPIC_API_KEY` (required), `ELEVENLABS_API_KEY` (optional for voiceover)

## License

MIT
