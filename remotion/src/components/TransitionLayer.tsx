import React from "react";
import {
  AbsoluteFill,
  interpolate,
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
  children: React.ReactNode;
}

/**
 * Wraps scene content and applies entry/exit crossfade animations.
 * - Entry: first `transitionFrames` frames — fade/slide/zoom content IN (skipped for first scene)
 * - Exit: last `transitionFrames` frames — fade/slide/zoom content OUT (skipped for last scene)
 * - Middle: full opacity, no transform
 */
export const SceneWrapper: React.FC<Props> = ({
  type,
  theme,
  durationInFrames,
  transitionFrames,
  isFirst,
  isLast,
  children,
}) => {
  const frame = useCurrentFrame();

  // Entry progress: 0 → 1 over first transitionFrames (skip for first scene)
  const entryProgress = isFirst
    ? 1
    : interpolate(frame, [0, transitionFrames], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  // Exit progress: 0 → 1 over last transitionFrames (skip for last scene)
  const exitStart = durationInFrames - transitionFrames;
  const exitProgress = isLast
    ? 0
    : interpolate(frame, [exitStart, durationInFrames], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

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
  const overlay = getOverlay(type, theme, frame, transitionFrames, entryProgress, isFirst);

  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          opacity,
          transform,
        }}
      >
        {children}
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
  if (isFirst) return null;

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
