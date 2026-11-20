import React from "react";
import {
  AbsoluteFill,
  interpolate,
  Sequence,
  useCurrentFrame,
} from "remotion";
import type { TransitionType, ThemeSpec } from "../utils/types";

interface Props {
  type: TransitionType;
  theme: ThemeSpec;
  durationInFrames: number;
  transitionFrames: number;
  isFirst: boolean;
  isLast: boolean;
  /** Frames this scene overlaps the previous one (0 = back-to-back). */
  overlapPrev?: number;
  /** Frames this scene overlaps the next one (0 = back-to-back). */
  overlapNext?: number;
  children: React.ReactNode;
}

/**
 * Wraps scene content and applies entry/exit animations.
 *
 * When scenes overlap (the timeline does this so cuts land on beats), the
 * outgoing scene finishes fading out in the first half of the overlap and the
 * incoming scene fades in during the second half. That way two scenes' text is
 * never fully visible on top of each other.
 * With no overlap, each side uses `transitionFrames`.
 */
export const SceneWrapper: React.FC<Props> = ({
  type,
  theme,
  durationInFrames,
  transitionFrames,
  isFirst,
  isLast,
  overlapPrev = 0,
  overlapNext = 0,
  children,
}) => {
  const frame = useCurrentFrame();

  // Entry window (local frames)
  const entryStart = overlapPrev > 0 ? Math.floor(overlapPrev / 2) : 0;
  const entryEnd = overlapPrev > 0 ? Math.max(overlapPrev, entryStart + 1) : transitionFrames;

  // Exit window (local frames)
  const exitStart =
    overlapNext > 0 ? durationInFrames - overlapNext : durationInFrames - transitionFrames;
  const exitEnd =
    overlapNext > 0
      ? Math.max(durationInFrames - Math.ceil(overlapNext / 2), exitStart + 1)
      : durationInFrames;

  const entryProgress = isFirst
    ? 1
    : interpolate(frame, [entryStart, entryEnd], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  const exitProgress = isLast
    ? 0
    : interpolate(frame, [exitStart, exitEnd], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  // Scene's own animations start when it actually becomes visible.
  const contentDelay = isFirst ? 0 : entryStart;

  // Combined opacity: entry fades in, exit fades out
  const entryOpacity = getOpacity(type, entryProgress);
  const exitOpacity = getOpacity(type, 1 - exitProgress);
  const opacity = Math.min(entryOpacity, exitOpacity);

  // Combined transform
  const entryTransform = getEntryTransform(type, entryProgress);
  const exitTransform = getExitTransform(type, exitProgress);
  const transform =
    entryProgress < 1 ? entryTransform : exitProgress > 0 ? exitTransform : undefined;

  // Special overlay effects (glitch, terminal-boot, fade-scanlines)
  const overlay = getOverlay(type, theme, frame - entryStart, entryEnd - entryStart, entryProgress, isFirst);

  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          opacity,
          transform,
        }}
      >
        <Sequence from={contentDelay} name="content">
          {children}
        </Sequence>
      </AbsoluteFill>
      {overlay}
    </AbsoluteFill>
  );
};

function getOpacity(type: TransitionType, progress: number): number {
  switch (type) {
    case "fade":
    case "zoom-in":
    case "zoom-out":
    case "bounce":
    case "terminal-boot":
    case "fade-scanlines":
      return progress;
    case "slide-left":
    case "slide-right":
      // Slight fade alongside the slide
      return interpolate(progress, [0, 0.5], [0, 1], {
        extrapolateRight: "clamp",
      });
    case "glitch":
      return progress;
    default:
      return progress;
  }
}

function getEntryTransform(type: TransitionType, progress: number): string | undefined {
  switch (type) {
    case "slide-left":
      return `translateX(${interpolate(progress, [0, 1], [100, 0])}%)`;
    case "slide-right":
      return `translateX(${interpolate(progress, [0, 1], [-100, 0])}%)`;
    case "zoom-in": {
      const scale = interpolate(progress, [0, 1], [0.8, 1]);
      return `scale(${scale})`;
    }
    case "zoom-out": {
      const scale = interpolate(progress, [0, 1], [1.2, 1]);
      return `scale(${scale})`;
    }
    case "bounce": {
      const scale = interpolate(progress, [0, 0.6, 1], [0.5, 1.05, 1], {
        extrapolateRight: "clamp",
      });
      return `scale(${scale})`;
    }
    default:
      return undefined;
  }
}

function getExitTransform(type: TransitionType, progress: number): string | undefined {
  switch (type) {
    case "slide-left":
      return `translateX(${interpolate(progress, [0, 1], [0, -100])}%)`;
    case "slide-right":
      return `translateX(${interpolate(progress, [0, 1], [0, 100])}%)`;
    case "zoom-in": {
      const scale = interpolate(progress, [0, 1], [1, 1.2]);
      return `scale(${scale})`;
    }
    case "zoom-out": {
      const scale = interpolate(progress, [0, 1], [1, 0.8]);
      return `scale(${scale})`;
    }
    default:
      return undefined;
  }
}

/** Additive overlay effects — no solid background rects. */
function getOverlay(
  type: TransitionType,
  theme: ThemeSpec,
  frame: number,
  transitionFrames: number,
  entryProgress: number,
  isFirst: boolean,
): React.ReactNode {
  if (isFirst || frame < 0) return null;

  switch (type) {
    case "glitch":
      if (frame >= transitionFrames) return null;
      return (
        <AbsoluteFill style={{ pointerEvents: "none" }}>
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundColor: theme.primary,
              opacity: 0.1 * (1 - entryProgress),
              transform: `translateX(${(1 - entryProgress) * 10}px)`,
              mixBlendMode: "screen",
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundColor: "#ff0000",
              opacity: 0.05 * (1 - entryProgress),
              transform: `translateX(${-(1 - entryProgress) * 5}px)`,
              mixBlendMode: "screen",
            }}
          />
        </AbsoluteFill>
      );

    case "terminal-boot": {
      if (frame >= transitionFrames) return null;
      const scanlinePos = interpolate(entryProgress, [0, 1], [-100, 110]);
      return (
        <AbsoluteFill style={{ pointerEvents: "none" }}>
          <div
            style={{
              position: "absolute",
              top: `${scanlinePos}%`,
              left: 0,
              width: "100%",
              height: 4,
              backgroundColor: theme.primary,
              opacity: 0.5 * (1 - entryProgress),
              boxShadow: `0 0 20px ${theme.primary}`,
            }}
          />
        </AbsoluteFill>
      );
    }

    case "fade-scanlines":
      if (frame >= transitionFrames) return null;
      return (
        <AbsoluteFill style={{ pointerEvents: "none" }}>
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.03) 2px, rgba(0,0,0,0.03) 4px)",
              opacity: 0.3 * (1 - entryProgress),
            }}
          />
        </AbsoluteFill>
      );

    default:
      return null;
  }
}

// Keep the old name as an alias for backwards compatibility during the transition
export const TransitionLayer = SceneWrapper;
