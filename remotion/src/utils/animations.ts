/** Reusable animation helpers for Remotion compositions. */

import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

/** Spring animation that goes from 0 to 1 over the given duration. */
export function useSpringIn(delay: number = 0) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return spring({
    frame: frame - delay,
    fps,
    config: { damping: 14, mass: 0.3, stiffness: 200 },
  });
}

/** Slide in from the left. Returns a translateX value in pixels. */
export function useSlideIn(
  direction: "left" | "right" | "up" | "down" = "left",
  delay: number = 0,
  distance: number = 120,
) {
  const progress = useSpringIn(delay);
  const offset = interpolate(progress, [0, 1], [distance, 0]);

  switch (direction) {
    case "left":
      return { transform: `translateX(${-offset}px)`, opacity: progress };
    case "right":
      return { transform: `translateX(${offset}px)`, opacity: progress };
    case "up":
      return { transform: `translateY(${-offset}px)`, opacity: progress };
    case "down":
      return { transform: `translateY(${offset}px)`, opacity: progress };
  }
}

/** Fade in with optional scale. */
export function useFadeIn(delay: number = 0, withScale: boolean = false) {
  const progress = useSpringIn(delay);

  if (withScale) {
    const scale = interpolate(progress, [0, 1], [0.8, 1]);
    return { opacity: progress, transform: `scale(${scale})` };
  }

  return { opacity: progress };
}

/** Zoom in from a scale. */
export function useZoomIn(delay: number = 0, fromScale: number = 0.5) {
  const progress = useSpringIn(delay);
  const scale = interpolate(progress, [0, 1], [fromScale, 1]);
  return { opacity: progress, transform: `scale(${scale})` };
}

/** Typewriter effect — returns how many characters to show. */
export function useTypewriter(text: string, charsPerFrame: number = 2) {
  const frame = useCurrentFrame();
  const charCount = Math.min(Math.floor(frame * charsPerFrame), text.length);
  return text.slice(0, charCount);
}

/** Counter animation — animates a number from 0 to target. */
export function useCounter(target: number, durationFrames: number = 60) {
  const frame = useCurrentFrame();
  const progress = Math.min(frame / durationFrames, 1);
  // Ease out cubic
  const eased = 1 - Math.pow(1 - progress, 3);
  return Math.round(target * eased);
}

/** Interpolate a value based on frame position within a scene. */
export function useSceneProgress() {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return frame / durationInFrames;
}

/** Pulse effect for beat sync — returns a scale multiplier. */
export function useBeatPulse(
  beats: number[],
  intensity: number = 0.05,
) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTime = frame / fps;

  // Find the nearest beat
  let nearestDist = Infinity;
  for (const beat of beats) {
    const dist = Math.abs(currentTime - beat);
    if (dist < nearestDist) nearestDist = dist;
  }

  // Pulse decays exponentially from the nearest beat
  const decay = Math.exp(-nearestDist * 15);
  return 1 + decay * intensity;
}
