import { AbsoluteFill, Img, staticFile } from "remotion";
import React from "react";
import type { FeatureData, ThemeSpec } from "../utils/types";
import { useBeatPulse, useFadeIn, useSlideIn } from "../utils/animations";
import { getThemeStyles } from "../styles/themes";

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

  const hasScreenshot = !!data.screenshotPath && data.screenshotPath.length > 0;

  return (
    <AbsoluteFill style={styles.container}>
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 60,
          padding: 80,
          width: "100%",
          height: "100%",
        }}
      >
        {/* Text side */}
        <div
          style={{
            flex: hasScreenshot ? "0 0 45%" : "0 0 70%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              ...styles.heading,
              ...headlineAnim,
              fontSize: 48,
              marginBottom: 20,
              transform: `${headlineAnim.transform || ""} scale(${beatPulse})`.trim(),
            }}
          >
            {data.headline}
          </div>
          <div
            style={{
              ...styles.body,
              ...descAnim,
              fontSize: 24,
              color: theme.textMuted,
              lineHeight: 1.6,
            }}
          >
            {data.description}
          </div>
        </div>

        {/* Screenshot side */}
        {hasScreenshot && (
          <div
            style={{
              flex: "0 0 50%",
              ...screenshotAnim,
            }}
          >
            <div
              style={{
                borderRadius: 12,
                overflow: "hidden",
                boxShadow: `0 20px 60px ${theme.primary}25`,
                border: `1px solid ${theme.primary}20`,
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
