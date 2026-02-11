"""Timeline computation — snaps scenes to beats for music-synced videos."""

from typing import List, Optional

from rich.console import Console

from engine.models import BeatAnalysis, Timeline, TimelineScene, VideoScript

console = Console()

# Number of frames of overlap between consecutive scenes for crossfade
TRANSITION_FRAMES = 10


def compute_timeline(
    script: VideoScript,
    beats: BeatAnalysis,
    voiceover_duration: float,
    fps: int = 30,
) -> Timeline:
    """Compute a beat-synced timeline from the script and beat analysis.

    Algorithm:
    1. Compute raw scene durations from duration_hints
    2. Scale to fit total duration
    3. Snap scene boundaries to nearest beat/downbeat
    4. Align voiceover segments to their scenes
    """
    total_target = script.total_duration
    scenes = script.scenes

    if not scenes:
        return Timeline(fps=fps, total_frames=0, scenes=[])

    # Step 1: Compute raw durations and normalize to target
    raw_total = sum(s.duration_hint for s in scenes)
    scale = total_target / raw_total if raw_total > 0 else 1.0

    raw_durations = [s.duration_hint * scale for s in scenes]

    # Step 2: Compute cumulative start times in seconds
    raw_starts: List[float] = [0.0]
    for dur in raw_durations[:-1]:
        raw_starts.append(raw_starts[-1] + dur)

    # Step 3: Snap start times to beats
    # Build a snap grid from beats, downbeats, and drops
    snap_grid = _build_snap_grid(beats)

    snapped_starts = [0.0]  # First scene always starts at 0
    for i in range(1, len(raw_starts)):
        raw_t = raw_starts[i]
        scene = scenes[i]
        prev_scene = scenes[i - 1]

        # "Big" transitions snap to drops or downbeats
        is_big_transition = (
            prev_scene.type == "intro"
            or scene.type == "outro"
            or (prev_scene.type == "metrics" and scene.type == "outro")
        )

        if is_big_transition and beats.drops:
            snapped = _snap_to_nearest(raw_t, beats.drops, max_drift=3.0)
            if snapped is None:
                snapped = _snap_to_nearest(raw_t, beats.downbeats, max_drift=1.5)
        elif beats.downbeats:
            snapped = _snap_to_nearest(raw_t, beats.downbeats, max_drift=1.5)
        else:
            snapped = _snap_to_nearest(raw_t, beats.beats, max_drift=0.5)

        # Fall back to raw time if no good snap found
        if snapped is None:
            snapped = raw_t

        # Ensure we don't go backwards
        if snapped <= snapped_starts[-1]:
            snapped = snapped_starts[-1] + 1.0 / fps

        snapped_starts.append(snapped)

    # Step 4: Compute durations from snapped starts
    timeline_scenes: List[TimelineScene] = []
    for i, scene in enumerate(scenes):
        start_sec = snapped_starts[i]
        if i < len(scenes) - 1:
            end_sec = snapped_starts[i + 1]
        else:
            end_sec = total_target

        start_frame = int(round(start_sec * fps))
        end_frame = int(round(end_sec * fps))
        duration_frames = max(end_frame - start_frame, 1)

        # Choose transition based on scene type
        transition = _pick_transition(scene.type, scenes[i - 1].type if i > 0 else None)

        timeline_scenes.append(TimelineScene(
            type=scene.type,
            start_frame=start_frame,
            duration_in_frames=duration_frames,
            transition=transition,
            data=scene.data,
            voiceover_segment=(
                {"start": start_sec, "end": end_sec}
                if scene.narration_text
                else None
            ),
        ))

    total_frames = int(round(total_target * fps))

    # Overlap pass: extend scenes so consecutive pairs share TRANSITION_FRAMES
    # frames, enabling smooth crossfades instead of hard cuts.
    if len(timeline_scenes) > 1:
        for i in range(len(timeline_scenes)):
            if i > 0:
                # Pull this scene's start earlier by TRANSITION_FRAMES
                timeline_scenes[i].start_frame = max(
                    0, timeline_scenes[i].start_frame - TRANSITION_FRAMES
                )
                timeline_scenes[i].duration_in_frames += TRANSITION_FRAMES
            if i < len(timeline_scenes) - 1:
                # Extend this scene's duration to cover the overlap
                timeline_scenes[i].duration_in_frames += TRANSITION_FRAMES

    console.print(f"[dim]Timeline: {len(timeline_scenes)} scenes, {total_frames} frames ({total_target}s @ {fps}fps)[/dim]")

    return Timeline(
        fps=fps,
        total_frames=total_frames,
        scenes=timeline_scenes,
    )


def _build_snap_grid(beats: BeatAnalysis) -> List[float]:
    """Combine beats, downbeats, and drops into a sorted snap grid."""
    grid = set(beats.beats + beats.downbeats + beats.drops)
    return sorted(grid)


def _snap_to_nearest(
    target: float, candidates: List[float], max_drift: float = 1.0
) -> Optional[float]:
    """Find the nearest candidate to target within max_drift seconds."""
    if not candidates:
        return None

    best = None
    best_dist = float("inf")

    for c in candidates:
        dist = abs(c - target)
        if dist < best_dist and dist <= max_drift:
            best = c
            best_dist = dist

    return best


def _pick_transition(scene_type: str, prev_type: Optional[str]) -> str:
    """Choose an appropriate transition for a scene."""
    if scene_type == "intro":
        return "fade"
    if scene_type == "outro":
        return "fade"
    if scene_type == "code":
        return "slide-left"
    if scene_type == "metrics":
        return "zoom-in"
    if prev_type == "intro":
        return "zoom-in"
    return "slide-left"
