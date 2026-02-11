import { AbsoluteFill } from "remotion";
import type { OutroData, ThemeSpec } from "../utils/types";
import { useFadeIn, useSpringIn } from "../utils/animations";
import { getThemeStyles } from "../styles/themes";

interface Props {
  data: OutroData;
  theme: ThemeSpec;
}

export const OutroScene: React.FC<Props> = ({ data, theme }) => {
  const styles = getThemeStyles(theme);
  const ctaFade = useFadeIn(6, true);
  const urlFade = useFadeIn(12);
  const nameFade = useFadeIn(3);

  return (
    <AbsoluteFill style={styles.container}>
      {/* Project name */}
      <div
        style={{
          ...styles.heading,
          ...nameFade,
          fontSize: 56,
          marginBottom: 24,
        }}
      >
        {data.projectName}
      </div>

      {/* CTA button */}
      <div
        style={{
          ...ctaFade,
          backgroundColor: theme.primary,
          color: theme.background,
          padding: "18px 48px",
          borderRadius: 12,
          fontSize: 28,
          fontWeight: 700,
          fontFamily: theme.headingFont,
          marginBottom: 32,
        }}
      >
        {data.cta}
      </div>

      {/* URL */}
      <div
        style={{
          ...styles.body,
          ...urlFade,
          fontSize: 22,
          color: theme.textMuted,
          fontFamily: theme.codeFont,
        }}
      >
        {data.url}
      </div>

      {/* Decorative gradient line */}
      <div
        style={{
          ...useFadeIn(18),
          position: "absolute",
          bottom: 80,
          width: 200,
          height: 4,
          background: `linear-gradient(90deg, transparent, ${theme.primary}, transparent)`,
          borderRadius: 2,
        }}
      />
    </AbsoluteFill>
  );
};
