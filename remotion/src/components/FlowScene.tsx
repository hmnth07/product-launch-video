import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import React from "react";
import type { FlowData, ThemeSpec } from "../utils/types";
import { getThemeStyles } from "../styles/themes";

interface Props {
  data: FlowData;
  theme: ThemeSpec;
}

const STEP_DELAY = 8;

export const FlowScene: React.FC<Props> = ({ data, theme }) => {
  const styles = getThemeStyles(theme);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const steps = data.steps.slice(0, 8);
  // Fewer steps → bigger type; keeps 5–6 steps comfortably inside 1080px.
  const many = steps.length > 4;
  const circle = many ? 92 : 110;
  const textSize = many ? 60 : 72;
  const connector = many ? 28 : 44;

  return (
    <AbsoluteFill style={styles.container}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "center",
          padding: 100,
        }}
      >
        {steps.map((step, i) => {
          const delay = i * STEP_DELAY;
          const progress = spring({
            frame: frame - delay,
            fps,
            config: { damping: 14, mass: 0.3, stiffness: 200 },
          });
          const isActive = frame >= delay;
          const lineProgress = spring({
            frame: frame - delay - 4,
            fps,
            config: { damping: 20, stiffness: 150 },
          });

          return (
            <React.Fragment key={i}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 40,
                  opacity: progress,
                  transform: `translateX(${interpolate(progress, [0, 1], [-60, 0])}px)`,
                }}
              >
                <div
                  style={{
                    width: circle,
                    height: circle,
                    borderRadius: "50%",
                    backgroundColor: isActive ? theme.primary : `${theme.primary}30`,
                    color: theme.background,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: circle * 0.45,
                    fontWeight: 800,
                    fontFamily: theme.headingFont,
                    flexShrink: 0,
                    boxShadow: `0 0 40px ${theme.primary}50`,
                  }}
                >
                  {i + 1}
                </div>
                <div style={{ ...styles.body, fontSize: textSize, fontWeight: 600 }}>
                  {step}
                </div>
              </div>

              {i < steps.length - 1 && (
                <div
                  style={{
                    width: 4,
                    height: connector,
                    marginLeft: circle / 2 - 2,
                    backgroundColor: `${theme.primary}60`,
                    transform: `scaleY(${lineProgress})`,
                    transformOrigin: "top",
                  }}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
