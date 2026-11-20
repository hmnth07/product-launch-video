import { AbsoluteFill, Img, staticFile } from "remotion";
import React from "react";
import type { FeatureData, ThemeSpec } from "../utils/types";
import { useBeatPulse, useFadeIn, useSlideIn } from "../utils/animations";
import { getThemeStyles } from "../styles/themes";
import { useLayout } from "../utils/layout";

interface Props {
  data: FeatureData;
  theme: ThemeSpec;
  beats?: number[];
}

export const FeatureScene: React.FC<Props> = ({ data, theme, beats = [] }) => {
  const styles = getThemeStyles(theme);
  const headlineAnim = useSlideIn("left", 5);
  const descAnim = useFadeIn(15);
  const screenshotAnim = useSlideIn("right", 10, 300);
  const beatPulse = useBeatPulse(beats);

  const { stacked } = useLayout();
  const hasScreenshot = !!data.screenshotPath && data.screenshotPath.length > 0;

  return (
    <AbsoluteFill style={styles.container}>
      <div
        style={{
          display: "flex",
          flexDirection: stacked ? "column" : "row",
          alignItems: "center",
          justifyContent: "center",
          gap: stacked ? 64 : 80,
          padding: stacked ? "100px 72px" : "80px 100px",
          width: "100%",
          height: "100%",
        }}
      >
        {/* Text side */}
        <div
          style={{
            flex: stacked ? "0 0 auto" : hasScreenshot ? "0 0 38%" : "0 0 80%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            textAlign: stacked || !hasScreenshot ? "center" : "left",
          }}
        >
          <div
            style={{
              ...styles.heading,
              ...headlineAnim,
              fontSize: hasScreenshot ? 88 : 120,
              fontWeight: 800,
              letterSpacing: "-0.02em",
              marginBottom: 28,
              transform: `${headlineAnim.transform || ""} scale(${beatPulse})`.trim(),
            }}
          >
            {data.headline}
          </div>
          <div
            style={{
              ...styles.body,
              ...descAnim,
              fontSize: hasScreenshot ? 40 : 52,
              color: theme.textMuted,
              lineHeight: 1.4,
            }}
          >
            {data.description}
          </div>
        </div>

        {/* Screenshot side */}
        {hasScreenshot && (
          <div
            style={{
              flex: stacked ? "0 0 auto" : "0 0 58%",
              width: stacked ? "100%" : undefined,
              ...screenshotAnim,
            }}
          >
            <div
              style={{
                borderRadius: 20,
                overflow: "hidden",
                boxShadow: `0 30px 90px ${theme.primary}30, 0 10px 30px rgba(0,0,0,0.35)`,
                border: `2px solid ${theme.primary}30`,
              }}
            >
              <ScreenshotImg path={data.screenshotPath!} theme={theme} />
            </div>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

/** Renders a screenshot with a colored placeholder fallback on error. */
const ScreenshotImg: React.FC<{ path: string; theme: ThemeSpec }> = ({
  path,
  theme,
}) => {
  const [errored, setErrored] = React.useState(false);

  if (errored) {
    return (
      <div
        style={{
          width: "100%",
          aspectRatio: "16/9",
          backgroundColor: `${theme.primary}15`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: theme.textMuted,
          fontSize: 18,
          fontFamily: theme.fontFamily,
        }}
      >
        Screenshot unavailable
      </div>
    );
  }

  return (
    <Img
      src={staticFile(path)}
      onError={() => setErrored(true)}
      style={{
        width: "100%",
        height: "auto",
        display: "block",
      }}
    />
  );
};
