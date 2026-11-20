import { AbsoluteFill, Img, staticFile } from "remotion";
import type { IntroData, ThemeSpec } from "../utils/types";
import { useBeatPulse, useFadeIn, useSpringIn, useTypewriter } from "../utils/animations";
import { getThemeStyles } from "../styles/themes";
import { useLayout } from "../utils/layout";

interface Props {
  data: IntroData;
  theme: ThemeSpec;
  beats?: number[];
}

export const IntroScene: React.FC<Props> = ({ data, theme, beats = [] }) => {
  const styles = getThemeStyles(theme);
  const titleFade = useFadeIn(8, true);
  const taglineFade = useFadeIn(15);
  const logoFade = useFadeIn(0, true);
  const lineFade = useFadeIn(22);
  const beatPulse = useBeatPulse(beats);

  const { portrait } = useLayout();
  const isHacker = theme.name === "hacker";
  // Always call the hook (Rules of Hooks), only use the result conditionally
  const typedName = useTypewriter(data.projectName, 1.5);
  const displayName = isHacker ? typedName : data.projectName;

  // Use staticFile for local paths, fall back to raw URL for external
  const logoSrc = data.logoUrl
    ? data.logoUrl.startsWith("http")
      ? data.logoUrl
      : staticFile(data.logoUrl)
    : null;

  return (
    <AbsoluteFill style={styles.container}>
      {/* Logo */}
      {logoSrc && (
        <div style={{ ...logoFade, marginBottom: 32 }}>
          <Img
            src={logoSrc}
            style={{
              width: 160,
              height: 160,
              borderRadius: 32,
              objectFit: "cover",
            }}
          />
        </div>
      )}

      {/* Project name */}
      <div
        style={{
          ...styles.heading,
          ...titleFade,
          fontSize: portrait ? 120 : 150,
          fontWeight: 800,
          letterSpacing: "-0.03em",
          textAlign: "center",
          maxWidth: "88%",
          transform: `${titleFade.transform || ""} scale(${beatPulse})`.trim(),
        }}
      >
        {displayName}
        {isHacker && (
          <span style={{ color: theme.primary, opacity: 0.8 }}>_</span>
        )}
      </div>

      {/* Tagline */}
      <div
        style={{
          ...styles.body,
          ...taglineFade,
          fontSize: portrait ? 48 : 52,
          color: theme.textMuted,
          marginTop: 32,
          textAlign: "center",
          maxWidth: "80%",
        }}
      >
        {data.tagline}
      </div>

      {/* Decorative line */}
      <div
        style={{
          ...lineFade,
          width: 140,
          height: 6,
          backgroundColor: theme.primary,
          borderRadius: 2,
          marginTop: 48,
        }}
      />
    </AbsoluteFill>
  );
};
