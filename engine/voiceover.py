"""Voiceover — ElevenLabs TTS with word-level timestamps."""

import os
from pathlib import Path
from typing import List, Optional

from rich.console import Console

from engine.models import VideoScript, VoiceoverResult, WordTimestamp

console = Console()

_OUTPUT_DIR = Path(__file__).parent.parent / "output"


async def generate_voiceover(
    script: VideoScript,
    voice_id: str = "Adam",
    output_dir: Optional[Path] = None,
) -> VoiceoverResult:
    """Generate voiceover audio from the script using ElevenLabs API.

    Concatenates all scene narration texts and generates a single audio file
    with word-level timestamps for precise sync.
    """
    api_key = os.getenv("ELEVENLABS_API_KEY")
    if not api_key:
        raise RuntimeError("ELEVENLABS_API_KEY not set. Add it to your .env file.")

    out = output_dir or (_OUTPUT_DIR / "voiceover")
    out.mkdir(parents=True, exist_ok=True)
    audio_path = out / "voiceover.mp3"

    # Build full narration text with scene markers
    narration_parts: List[str] = []
    scene_boundaries: List[dict] = []

    for scene in script.scenes:
        if scene.narration_text.strip():
            start_char = sum(len(p) + 1 for p in narration_parts)
            narration_parts.append(scene.narration_text.strip())
            scene_boundaries.append({
                "scene_type": scene.type,
                "char_start": start_char,
                "char_end": start_char + len(scene.narration_text.strip()),
            })

    full_text = " ".join(narration_parts)

    if not full_text.strip():
        console.print("[yellow]No narration text in script, skipping voiceover.[/yellow]")
        return VoiceoverResult(
            audio_path=audio_path,
            duration=0.0,
            word_timestamps=[],
            segments=[],
        )

    console.print(f"[dim]Generating voiceover ({len(full_text)} chars, voice: {voice_id})[/dim]")

    from elevenlabs import ElevenLabs

    client = ElevenLabs(api_key=api_key)

    # Generate audio with timestamps
    response = client.text_to_speech.convert_with_timestamps(
        text=full_text,
        voice_id=_resolve_voice_id(client, voice_id),
        model_id="eleven_multilingual_v2",
        output_format="mp3_44100_128",
    )

    # Collect audio chunks and alignment data
    audio_chunks: List[bytes] = []
    word_timestamps: List[WordTimestamp] = []

    for item in response:
        if hasattr(item, "audio_base64") and item.audio_base64:
            import base64
            audio_chunks.append(base64.b64decode(item.audio_base64))
        if hasattr(item, "alignment") and item.alignment:
            alignment = item.alignment
            if hasattr(alignment, "characters"):
                # Build word timestamps from character-level alignment
                word_timestamps = _chars_to_words(alignment)

    # Write audio file
    audio_bytes = b"".join(audio_chunks)
    audio_path.write_bytes(audio_bytes)
    console.print(f"[green]Voiceover saved:[/green] {audio_path}")

    # Calculate duration from the audio
    duration = _get_audio_duration(audio_path)

    # Map word timestamps back to scenes
    segments = _build_segments(word_timestamps, scene_boundaries, full_text)

    return VoiceoverResult(
        audio_path=audio_path,
        duration=duration,
        word_timestamps=word_timestamps,
        segments=segments,
    )


def _resolve_voice_id(client, voice_name: str) -> str:
    """Resolve a voice name like 'Adam' to its actual voice ID."""
    # Common ElevenLabs voice name → ID mappings
    known_voices = {
        "adam": "pNInz6obpgDQGcFmaJgB",
        "rachel": "21m00Tcm4TlvDq8ikWAM",
        "domi": "AZnzlk1XvdvUeBnXmlld",
        "bella": "EXAVITQu4vr4xnSDxMaL",
        "josh": "TxGEqnHWrfWFTfGW9XjX",
        "sam": "yoZ06aMxZJJ28mfd3POQ",
    }

    lower = voice_name.lower()
    if lower in known_voices:
        return known_voices[lower]

    # If it looks like an ID already (long alphanumeric), use as-is
    if len(voice_name) > 15:
        return voice_name

    # Try to find by name via API
    try:
        voices = client.voices.get_all()
        for v in voices.voices:
            if v.name.lower() == lower:
                return v.voice_id
    except Exception:
        pass

    # Fall back to Adam
    return known_voices["adam"]


def _chars_to_words(alignment) -> List[WordTimestamp]:
    """Convert character-level alignment to word-level timestamps."""
    words: List[WordTimestamp] = []
    chars = alignment.characters if hasattr(alignment, "characters") else []
    starts = alignment.character_start_times_seconds if hasattr(alignment, "character_start_times_seconds") else []
    ends = alignment.character_end_times_seconds if hasattr(alignment, "character_end_times_seconds") else []

    if not chars or not starts or not ends:
        return words

    current_word = ""
    word_start = 0.0

    for i, char in enumerate(chars):
        if char == " " and current_word:
            words.append(WordTimestamp(
                word=current_word,
                start=word_start,
                end=ends[i - 1] if i > 0 else starts[i],
            ))
            current_word = ""
        elif char != " ":
            if not current_word:
                word_start = starts[i] if i < len(starts) else 0.0
            current_word += char

    # Last word
    if current_word:
        words.append(WordTimestamp(
            word=current_word,
            start=word_start,
            end=ends[-1] if ends else 0.0,
        ))

    return words


def _get_audio_duration(path: Path) -> float:
    """Get duration of an audio file in seconds."""
    try:
        import librosa
        duration = librosa.get_duration(path=str(path))
        return float(duration)
    except Exception:
        # Fallback: estimate from file size (128kbps mp3)
        size = path.stat().st_size
        return size / (128 * 1024 / 8)


def _build_segments(
    word_timestamps: List[WordTimestamp],
    scene_boundaries: List[dict],
    full_text: str,
) -> List[dict]:
    """Map word timestamps to scene segments for voiceover sync."""
    if not word_timestamps or not scene_boundaries:
        return []

    segments: List[dict] = []
    word_idx = 0

    for boundary in scene_boundaries:
        scene_start = None
        scene_end = None
        scene_words: List[str] = []

        # Find words that belong to this scene based on character position
        scene_text = full_text[boundary["char_start"]:boundary["char_end"]]
        scene_word_list = scene_text.split()

        for word_text in scene_word_list:
            if word_idx < len(word_timestamps):
                wt = word_timestamps[word_idx]
                if scene_start is None:
                    scene_start = wt.start
                scene_end = wt.end
                scene_words.append(wt.word)
                word_idx += 1

        if scene_start is not None:
            segments.append({
                "scene_type": boundary["scene_type"],
                "start": scene_start,
                "end": scene_end or scene_start,
                "text": " ".join(scene_words),
            })

    return segments
