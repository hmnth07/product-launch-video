# LaunchVid — The "One Command" Product Launch Video Generator

## What Is This?

You give it a URL. It gives you a polished 30-60 second launch video for your project. Like having a video production team that works in minutes instead of days.

```bash
launchvid https://github.com/you/your-awesome-project --style hacker
```

That's it. It scrapes your project, writes a script, generates voiceover, syncs everything to music, and renders an MP4.

## The Big Idea: Intelligence vs. Rendering

Here's the architectural insight that makes this whole thing work:

**Python handles all the thinking. Remotion handles all the rendering. The JSON spec is the contract between them.**

Think of it like a movie production. The Python side is the director, screenwriter, and sound engineer rolled into one — it decides *what* the video should contain. The Remotion side is the camera crew and VFX team — it takes those decisions and makes them look gorgeous.

The spec JSON is literally the shot list. It says "at frame 120, show a feature scene with this headline, this screenshot, using a slide-left transition." Remotion doesn't think, it just executes.

This separation is powerful because:
1. You can regenerate the spec without re-rendering (iterate on the script)
2. You can re-render from a saved spec (iterate on the visuals)
3. You can debug by just reading the JSON
4. Each side can evolve independently

## How the Pipeline Works

Imagine you run `launchvid https://github.com/fastify/fastify`:

### Step 1: Analysis (`engine/analyzer.py`)
The analyzer is like a research assistant. It hits the GitHub API and pulls everything it can find — repo name, description, stars, forks, language, topics. Then it parses the README to extract feature bullets and tech stack. If the project has a homepage, Playwright fires up a headless browser and takes screenshots of the live site.

It's doing what you would do if someone said "make me a video about this project" — the first thing you'd do is go learn about it.

### Step 2: Scriptwriting (`engine/scriptwriter.py`)
This is where Claude comes in. The analyzer's output gets fed to Claude with a carefully crafted system prompt that says "you are a world-class product video scriptwriter." Claude outputs structured JSON with scene breakdowns — intro, features, code snippet, metrics, outro — each with narration text, visual descriptions, and timing hints.

The auto-style detection is fun: it looks at the project's language, topics, and description to guess whether it should be a dark "hacker terminal" aesthetic or a clean "SaaS" look. Rust CLI tool? Hacker. React dashboard? SaaS. Game engine? Indie.

### Step 3: Voiceover (`engine/voiceover.py`)
ElevenLabs turns the narration text into speech. The key detail is **word-level timestamps** — we know exactly when each word is spoken, so we can sync text reveals and scene transitions to the voiceover. This is what separates a professional video from a janky one.

### Step 4: Music & Beats (`engine/music.py`)
This is where librosa does its magic. It analyzes the music track and extracts:
- **Beats**: every rhythmic pulse
- **Downbeats**: every 4th beat (the "one" in "one-two-three-four")
- **Drops**: moments where the energy spikes (the "drop" in EDM terms)

These become a "snap grid" for the timeline.

### Step 5: Timeline (`engine/timeline.py`)
The timeline engine takes the script's scene durations and *snaps them to the beat grid*. Scene transitions land on beats. Big transitions (intro → first feature) land on drops or downbeats. This is why the final video feels "right" musically — nothing happens randomly, everything is synced to the rhythm.

### Step 6: Spec Building (`engine/spec_builder.py`)
All the data gets compiled into a single `video_spec.json` file. This is the contract. It has everything Remotion needs: dimensions, theme colors, scene list with frame-accurate timing, audio paths, beat timestamps.

### Step 7: Rendering (`remotion/`)
Remotion reads the spec and renders each scene. The scene components are pure functions of their data — `IntroScene` takes a project name and tagline, `CodeScene` takes code and language, etc. The `TransitionLayer` adds visual transitions between scenes. The `AudioLayer` handles music and voiceover mixing.

## The Template System

Four built-in styles:

- **Hacker**: Dark background, green terminal text, scanlines, CRT curvature, glitch transitions. Think "Mr. Robot opening credits."
- **SaaS**: Clean white background, blue accents, smooth slide transitions. Think "Linear's landing page."
- **Indie**: Warm amber tones, bouncy transitions, playful. Think "indie game trailer."
- **Enterprise**: Dark navy, professional blue accents, subtle fades. Think "Datadog product demo."

Each template is a simple JSON file that defines colors, fonts, transition preferences, and special effects. Remotion's theme system maps these to CSS variables and component props.

## Tech Stack & Why

| Tech | Why |
|------|-----|
| **Typer** | Best Python CLI framework. Rich integration for free. |
| **Anthropic SDK** | Claude writes better scripts than GPT-4 for this use case — more concise, punchier. |
| **ElevenLabs** | Best TTS quality. Word-level timestamps are crucial for sync. |
| **Playwright** | Headless browser screenshots. Chromium renders everything perfectly. |
| **librosa** | Industry-standard audio analysis. Beat tracking works great. |
| **Pydantic** | Data validation across the pipeline. Catches type errors early. |
| **Remotion** | React-based video rendering. Programmatic, composable, deterministic. |
| **prism-react-renderer** | Syntax highlighting that works in Remotion (no DOM dependency). |

## Codebase Structure

```
product-launch-video/
├── cli.py                     # Typer CLI — the "front door"
├── engine/                    # Python intelligence layer
│   ├── models.py              # All Pydantic models (shared types)
│   ├── analyzer.py            # GitHub API + Playwright scraping
│   ├── scriptwriter.py        # Claude → structured video script
│   ├── voiceover.py           # ElevenLabs TTS + timestamps
│   ├── music.py               # Track selection + librosa beats
│   ├── timeline.py            # Beat-snap algorithm
│   ├── spec_builder.py        # → video_spec.json
│   └── orchestrator.py        # Wires everything together
├── templates/                 # Style presets (JSON)
├── remotion/                  # Video renderer (TypeScript/React)
│   └── src/
│       ├── Root.tsx            # Remotion entry
│       ├── LaunchVideo.tsx     # Main composition
│       └── components/        # Scene components
└── output/                    # Generated videos
```

## Beat-Sync & SFX — Making It Feel Alive

### Beat Pulse
Every scene component that shows a headline, metric card, or project name receives the beat timestamps from the spec. The `useBeatPulse` hook calculates the distance to the nearest beat and applies an exponential decay pulse — so elements grow by ~5% on each beat and snap back. It's subtle, but it's the difference between "static slides" and "music video."

### SFX Layer
The `SfxLayer` component sits alongside `AudioLayer` in the composition. It:
- Plays a **whoosh** (rising filtered noise sweep) 5 frames before each scene transition
- Plays an **impact** (low sine thud + noise transient) on each drop point

Both SFX are synthesized by `engine/music.py:generate_sfx()` — no external files needed. The synthesis is dead simple: whoosh is `noise * cos(frequency_sweep) * bell_envelope`, impact is `exp_decay * sin(60Hz) + exp_decay * noise`.

### Upgraded Fallback Music
The fallback track went from "metronome with a drone" to something that sounds like actual electronic music:
- **Sub-bass** with side-chain pumping (the classic EDM "breathing" effect)
- **Snare/clap** on beats 2 and 4 with bandpass filtering
- **3-note arpeggio** (root, 5th, octave) on a saw wave
- **Risers** before drop points — noise with rising center frequency for tension

## Lessons Learned

### The JSON Boundary Pattern
The biggest win was deciding early that Python and Remotion communicate through a JSON spec. Early prototypes had Python directly generating React code or Remotion reaching back to Python for data. Both were nightmares. The clean JSON boundary means you can `cat output/video_spec.json` and understand exactly what the video will contain.

### Beat Snapping Is Non-Trivial
The naive approach (snap everything to the nearest beat) creates scenes that are too short or too long. The algorithm needs constraints: minimum scene duration, maximum drift from target timing, preference for downbeats over regular beats for major transitions. It's essentially a constraint satisfaction problem with soft constraints.

### Voiceover Drives the Timeline
Originally the pipeline generated the timeline first and then tried to fit voiceover into it. This doesn't work — voiceover has a fixed duration determined by speech rate. The correct flow is: generate voiceover first, use its duration as a constraint for the timeline, then fit scenes to both beats AND voiceover segments.

### Auto-Style Detection
Simple heuristics work surprisingly well. Language + topics + description gives you enough signal to pick a style with ~80% accuracy. The fallback (SaaS) is safe because it's the most neutral.

### Parallel Pipeline Steps
Steps 3-5 (voiceover, screenshots, music analysis) are independent and run in parallel with `asyncio.gather`. This cuts total pipeline time by ~40%.

## How Good Engineers Think About This

1. **Separation of concerns at the right boundary.** Not at the class level or module level, but at the *system* level. Python and Remotion are different runtimes with different strengths. The JSON spec is the API contract between them.

2. **Progressive enhancement.** The tool works without voiceover (music only), without music (silent), without screenshots (text-only scenes). Each feature makes the output better but isn't required.

3. **Debuggability.** Every intermediate step produces inspectable output. `--spec-only` generates just the JSON. `--verbose` shows every decision. You can re-render from a saved spec. No black boxes.

4. **Composition over configuration.** The Remotion components are small, focused, and composable. Each scene type is its own component. Transitions are a separate layer. Audio is a separate layer. You can add a new scene type without touching any other code.
