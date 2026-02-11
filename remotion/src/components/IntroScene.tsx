import { AbsoluteFill, Img, staticFile } from "remotion";
import type { IntroData, ThemeSpec } from "../utils/types";
import { useBeatPulse, useFadeIn, useSpringIn, useTypewriter } from "../utils/animations";
import { getThemeStyles } from "../styles/themes";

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
              width: 96,
              height: 96,
              borderRadius: 20,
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
          fontSize: 72,
          textAlign: "center",
          maxWidth: "80%",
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
          fontSize: 28,
          color: theme.textMuted,
          marginTop: 20,
          textAlign: "center",
          maxWidth: "70%",
        }}
      >
        {data.tagline}
      </div>

      {/* Decorative line */}
      <div
        style={{
          ...lineFade,
          width: 80,
          height: 4,
          backgroundColor: theme.primary,
          borderRadius: 2,
          marginTop: 32,
        }}
      />
    </AbsoluteFill>
  );
};
