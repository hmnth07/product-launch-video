"""Music selection and beat analysis using librosa."""

from pathlib import Path
from typing import Dict, List

import numpy as np
from rich.console import Console

from engine.models import BeatAnalysis

console = Console()

_ASSETS_DIR = Path(__file__).parent.parent / "assets" / "music"

# Style → preferred track mapping
_STYLE_TRACKS = {
    "hacker": "electronic",
    "saas": "corporate",
    "indie": "acoustic",
    "enterprise": "corporate",
}


def select_track(style: str, duration: int) -> Path:
    """Pick the best matching track from the bundled library.

    Falls back to any available track if the preferred one isn't found.
    """
    preferred = _STYLE_TRACKS.get(style, "corporate")

    # Look for tracks matching the style preference
    if _ASSETS_DIR.exists():
        for pattern in [f"*{preferred}*", "*.mp3", "*.wav"]:
            tracks = list(_ASSETS_DIR.glob(pattern))
            if tracks:
                console.print(f"[dim]Selected track: {tracks[0].name}[/dim]")
                return tracks[0]

    # No bundled tracks found — return a placeholder path
    # The pipeline will handle this gracefully (no music, or user provides --music)
    console.print("[yellow]No bundled music tracks found in assets/music/[/yellow]")
    console.print("[yellow]Use --music to provide a custom track, or add .mp3 files to assets/music/[/yellow]")
    return _ASSETS_DIR / "placeholder.mp3"


def analyze_beats(audio_path: Path, duration: float = 30.0) -> BeatAnalysis:
    """Extract beat timestamps, tempo, and energy peaks using librosa.

    Returns a BeatAnalysis with:
    - beats: all beat timestamps in seconds
    - downbeats: strong beats (every 4th beat)
    - drops: energy peaks where onset strength exceeds 2x mean
    - tempo: estimated BPM
    """
    if not audio_path.exists():
        console.print("[yellow]Audio file not found, generating synthetic beats.[/yellow]")
        return _generate_synthetic_beats(tempo=120.0, duration=duration)

    import librosa

    console.print(f"[dim]Analyzing beats: {audio_path.name}[/dim]")

    # Load audio at 22050 Hz (librosa default)
    y, sr = librosa.load(str(audio_path), sr=22050)

    # Extract tempo and beat frames
    tempo, beat_frames = librosa.beat.beat_track(y=y, sr=sr)
    beat_times: List[float] = librosa.frames_to_time(beat_frames, sr=sr).tolist()

    # Handle tempo - librosa may return array or scalar
    if isinstance(tempo, np.ndarray):
        tempo_val = float(tempo[0]) if len(tempo) > 0 else 120.0
    else:
        tempo_val = float(tempo)

    # Compute downbeats (every 4th beat, assuming 4/4 time)
    downbeats: List[float] = [beat_times[i] for i in range(0, len(beat_times), 4)]

    # Compute onset strength envelope for drop detection
    onset_env = librosa.onset.onset_strength(y=y, sr=sr)
    onset_times = librosa.times_like(onset_env, sr=sr)

    # Detect drops: frames where onset strength > 2× mean
    mean_strength = float(np.mean(onset_env))
    drops: List[float] = []
    min_drop_gap = 5.0  # Minimum seconds between detected drops

    for i, strength in enumerate(onset_env):
        if strength > 2.0 * mean_strength:
            t = float(onset_times[i])
            if not drops or (t - drops[-1]) > min_drop_gap:
                drops.append(t)

    console.print(
        f"[dim]Tempo: {tempo_val:.0f} BPM | "
        f"Beats: {len(beat_times)} | "
        f"Downbeats: {len(downbeats)} | "
        f"Drops: {len(drops)}[/dim]"
    )

    return BeatAnalysis(
        beats=beat_times,
        downbeats=downbeats,
        drops=drops,
        tempo=tempo_val,
    )


def generate_fallback_track(
    beats: BeatAnalysis,
    duration: float,
    output_dir: Path,
    sample_rate: int = 44100,
) -> Path:
    """Synthesize an electronic backing track when no music file exists.

    Creates a WAV with:
    - Kick drum on downbeats (low sine sweep, fast decay)
    - Sub-bass on downbeats (80 Hz sine with side-chain pump envelope)
    - Snare/clap on beats 2 and 4 (bandpass-filtered noise burst)
    - Hi-hat on every beat (noise burst, very fast decay)
    - Arpeggio pattern (3-note saw wave at low volume)
    - Riser before drop points (rising filtered noise)
    - Low ambient drone (55 Hz sine)
    """
    import soundfile as sf

    output_dir.mkdir(parents=True, exist_ok=True)
    out_path = output_dir / "fallback_music.wav"

    n_samples = int(duration * sample_rate)
    audio = np.zeros(n_samples, dtype=np.float64)
    t = np.arange(n_samples) / sample_rate

    # --- Ambient drone: 55 Hz sine ---
    drone = 0.05 * np.sin(2 * np.pi * 55 * t)
    audio += drone

    # --- Kick drum on downbeats ---
    kick_dur = int(0.15 * sample_rate)
    for db in beats.downbeats:
        if db >= duration:
            break
        start = int(db * sample_rate)
        end = min(start + kick_dur, n_samples)
        length = end - start
        kick_t = np.arange(length) / sample_rate
        freq = 150 * np.exp(-10 * kick_t) + 50
        phase = np.cumsum(2 * np.pi * freq / sample_rate)
        envelope = np.exp(-8 * kick_t)
        kick = 0.55 * envelope * np.sin(phase)
        audio[start:end] += kick

    # --- Sub-bass on downbeats with side-chain pump ---
    sub_dur = int(0.4 * sample_rate)
    for db in beats.downbeats:
        if db >= duration:
            break
        start = int(db * sample_rate)
        end = min(start + sub_dur, n_samples)
        length = end - start
        sub_t = np.arange(length) / sample_rate
        # Side-chain pump: quick duck then swell back
        pump = 1.0 - 0.8 * np.exp(-6 * sub_t)
        sub = 0.25 * pump * np.sin(2 * np.pi * 80 * sub_t) * np.exp(-2 * sub_t)
        audio[start:end] += sub

    # --- Snare/clap on beats 2 and 4 ---
    snare_dur = int(0.08 * sample_rate)
    for i, b in enumerate(beats.beats):
        if b >= duration:
            break
        # Beats 2 and 4 in a 4-beat bar (indices 1, 3, 5, 7, ...)
        if i % 4 in (1, 3):
            start = int(b * sample_rate)
            end = min(start + snare_dur, n_samples)
            length = end - start
            snare_t = np.arange(length) / sample_rate
            envelope = np.exp(-25 * snare_t)
            noise = np.random.randn(length)
            # Bandpass effect: mix high and mid-frequency content
            bp_low = 0.3 * np.sin(2 * np.pi * 200 * snare_t) * envelope
            snare = 0.25 * envelope * noise + bp_low
            audio[start:end] += snare

    # --- Hi-hat on every beat ---
    hat_dur = int(0.03 * sample_rate)
    for b in beats.beats:
        if b >= duration:
            break
        start = int(b * sample_rate)
        end = min(start + hat_dur, n_samples)
        length = end - start
        hat_t = np.arange(length) / sample_rate
        envelope = np.exp(-60 * hat_t)
        noise = np.random.randn(length)
        hat = 0.14 * envelope * noise
        audio[start:end] += hat

    # --- Arpeggio: 3-note saw wave pattern ---
    beat_interval = 60.0 / max(beats.tempo, 60)
    arp_notes = [110, 165, 220]  # A2, E3, A3 (root, 5th, octave)
    arp_dur = int(beat_interval * 0.3 * sample_rate)
    for i, b in enumerate(beats.beats):
        if b >= duration:
            break
        note_freq = arp_notes[i % 3]
        start = int(b * sample_rate)
        end = min(start + arp_dur, n_samples)
        length = end - start
        arp_t = np.arange(length) / sample_rate
        envelope = np.exp(-8 * arp_t)
        # Saw wave approximation (sum of harmonics)
        saw = np.zeros(length)
        for h in range(1, 5):
            saw += ((-1) ** h) * np.sin(2 * np.pi * note_freq * h * arp_t) / h
        arp = 0.06 * envelope * saw
        audio[start:end] += arp

    # --- Riser before drops (rising filtered noise) ---
    riser_dur = int(2.0 * sample_rate)  # 2 second riser
    for drop_t in beats.drops:
        if drop_t >= duration:
            break
        riser_start = max(0, int((drop_t - 2.0) * sample_rate))
        riser_end = min(int(drop_t * sample_rate), n_samples)
        length = riser_end - riser_start
        if length <= 0:
            continue
        rise_t = np.arange(length) / sample_rate
        # Rising volume and pitch
        volume_env = np.linspace(0.0, 0.3, length)
        freq_sweep = np.linspace(200, 2000, length)
        phase = np.cumsum(2 * np.pi * freq_sweep / sample_rate)
        noise = np.random.randn(length)
        # Multiply noise by sine to create tonal noise sweep
        riser = volume_env * noise * np.sin(phase) * 0.5
        audio[riser_start:riser_end] += riser

    # --- Normalize to prevent clipping ---
    peak = np.max(np.abs(audio))
    if peak > 0:
        audio = audio / peak * 0.9

    sf.write(str(out_path), audio, sample_rate, subtype="PCM_16")
    console.print(f"[green]Fallback track generated:[/green] {out_path}")
    return out_path


def generate_sfx(output_dir: Path, sample_rate: int = 44100) -> Dict[str, Path]:
    """Synthesize whoosh and impact SFX as WAV files.

    Returns a dict with keys 'whoosh' and 'impact' pointing to the generated paths.
    """
    import soundfile as sf

    sfx_dir = output_dir / "sfx"
    sfx_dir.mkdir(parents=True, exist_ok=True)

    results: Dict[str, Path] = {}

    # --- Whoosh: bandpass-filtered noise with rising center frequency ---
    whoosh_dur = 0.4  # seconds
    n = int(whoosh_dur * sample_rate)
    t = np.arange(n) / sample_rate
    noise = np.random.randn(n)
    # Rising frequency sweep for the bandpass center
    freq_sweep = np.linspace(300, 3000, n)
    phase = np.cumsum(2 * np.pi * freq_sweep / sample_rate)
    # Shape noise with tonal sweep
    envelope = np.sin(np.pi * t / whoosh_dur)  # bell-shaped envelope
    whoosh = 0.7 * envelope * noise * np.cos(phase)
    # Normalize
    peak = np.max(np.abs(whoosh))
    if peak > 0:
        whoosh = whoosh / peak * 0.8
    whoosh_path = sfx_dir / "whoosh.wav"
    sf.write(str(whoosh_path), whoosh, sample_rate, subtype="PCM_16")
    results["whoosh"] = whoosh_path

    # --- Impact: short low sine burst + noise transient ---
    impact_dur = 0.3  # seconds
    n = int(impact_dur * sample_rate)
    t = np.arange(n) / sample_rate
    # Low thud: 60Hz sine with fast decay
    thud = 0.8 * np.exp(-15 * t) * np.sin(2 * np.pi * 60 * t)
    # Noise transient: very short burst
    noise_env = np.exp(-40 * t)
    noise_burst = 0.4 * noise_env * np.random.randn(n)
    impact = thud + noise_burst
    peak = np.max(np.abs(impact))
    if peak > 0:
        impact = impact / peak * 0.85
    impact_path = sfx_dir / "impact.wav"
    sf.write(str(impact_path), impact, sample_rate, subtype="PCM_16")
    results["impact"] = impact_path

    console.print(f"[green]SFX generated:[/green] {sfx_dir}")
    return results


def _generate_synthetic_beats(tempo: float = 120.0, duration: float = 30.0) -> BeatAnalysis:
    """Generate synthetic beat data when no audio file is available."""
    beat_interval = 60.0 / tempo
    beats = []
    t = 0.0
    while t < duration:
        beats.append(round(t, 3))
        t += beat_interval

    downbeats = [beats[i] for i in range(0, len(beats), 4)]

    # Synthetic drops at ~1/3 and ~2/3 of the duration
    drops = [duration * 0.33, duration * 0.67]

    return BeatAnalysis(
        beats=beats,
        downbeats=downbeats,
        drops=drops,
        tempo=tempo,
    )
