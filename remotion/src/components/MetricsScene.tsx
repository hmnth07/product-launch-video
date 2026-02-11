import { AbsoluteFill } from "remotion";
import type { MetricsData, MetricItem, ThemeSpec } from "../utils/types";
import { useBeatPulse, useCounter, useFadeIn, useSpringIn } from "../utils/animations";
import { getThemeStyles } from "../styles/themes";

interface Props {
  data: MetricsData;
  theme: ThemeSpec;
  beats?: number[];
}

export const MetricsScene: React.FC<Props> = ({ data, theme, beats = [] }) => {
  const styles = getThemeStyles(theme);

  return (
    <AbsoluteFill style={styles.container}>
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 60,
          flexWrap: "wrap",
          padding: 80,
        }}
      >
        {data.items.map((item, i) => (
          <MetricCard key={i} item={item} index={i} theme={theme} beats={beats} />
        ))}
      </div>
    </AbsoluteFill>
  );
};

const MetricCard: React.FC<{
  item: MetricItem;
  index: number;
  theme: ThemeSpec;
  beats?: number[];
}> = ({ item, index, theme, beats = [] }) => {
  const styles = getThemeStyles(theme);
  const cardFade = useFadeIn(index * 6 + 3, true);
  const count = useCounter(item.value, 35);
  const beatPulse = useBeatPulse(beats);

  const icon = getIcon(item.icon);

  return (
    <div
      style={{
        ...styles.card,
        ...cardFade,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 16,
        minWidth: 220,
        transform: `${cardFade.transform || ""} scale(${beatPulse})`.trim(),
      }}
    >
      {/* Icon */}
      <div style={{ fontSize: 40 }}>{icon}</div>

      {/* Animated counter */}
      <div
        style={{
          ...styles.heading,
          fontSize: 56,
          color: theme.primary,
        }}
      >
        {formatNumber(count)}
      </div>

      {/* Label */}
      <div
        style={{
          ...styles.body,
          fontSize: 18,
          color: theme.textMuted,
          textAlign: "center",
        }}
      >
        {item.label}
      </div>
    </div>
  );
};

function getIcon(icon: string): string {
  switch (icon) {
    case "star":
      return "\u2B50";
    case "download":
      return "\u2B07\uFE0F";
    case "user":
      return "\uD83D\uDC64";
    case "code":
      return "\uD83D\uDD27";
    default:
      return "\u2728";
  }
}

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}
