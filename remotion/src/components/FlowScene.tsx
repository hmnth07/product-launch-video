import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { FlowData, ThemeSpec } from "../utils/types";
import { getThemeStyles } from "../styles/themes";

interface Props {
  data: FlowData;
  theme: ThemeSpec;
}

const MAX_STEPS = 10;

export const FlowScene: React.FC<Props> = ({ data, theme }) => {
  const styles = getThemeStyles(theme);
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const framesPerStep = Math.floor(
    durationInFrames / Math.max(data.steps.length, 1)
  );

  // Pre-compute all fade animations at the top level (no hooks in loops)
  const fadeStyles = Array.from({ length: MAX_STEPS }, (_, i) => {
    const delay = i * 8;
    const progress = spring({
      frame: frame - delay,
      fps,
      config: { damping: 14, mass: 0.3, stiffness: 200 },
    });
    return { opacity: progress };
  });

  return (
    <AbsoluteFill style={styles.container}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 32,
          padding: 80,
          width: "100%",
        }}
      >
        {data.steps.map((step, i) => {
          const stepDelay = i * 8;
          const isActive = frame >= stepDelay;
          const fadeIn = fadeStyles[i] || { opacity: 0 };

          return (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 24,
                ...fadeIn,
                width: "60%",
              }}
            >
              {/* Step number */}
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: "50%",
                  backgroundColor: isActive ? theme.primary : `${theme.primary}30`,
                  color: isActive ? theme.background : theme.textMuted,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 20,
                  fontWeight: 700,
                  fontFamily: theme.headingFont,
                  flexShrink: 0,
                }}
              >
                {i + 1}
              </div>

              {/* Step text */}
              <div
                style={{
                  ...styles.body,
                  fontSize: 24,
                }}
              >
                {step}
              </div>

              {/* Connector line */}
              {i < data.steps.length - 1 && (
                <div
                  style={{
                    position: "absolute",
                    left: "calc(50% - 30% + 24px)",
                    top: `${48 + i * 80 + 48}px`,
                    width: 2,
                    height: 32,
                    backgroundColor: `${theme.primary}30`,
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
