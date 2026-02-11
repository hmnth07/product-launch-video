import { useCurrentFrame, useVideoConfig, interpolate, spring } from "remotion";
import type { ThemeSpec } from "../utils/types";

interface Props {
  text: string;
  theme: ThemeSpec;
  fontSize?: number;
  delay?: number;
  style?: "word-by-word" | "char-by-char" | "fade-up";
}

export const KineticText: React.FC<Props> = ({
  text,
  theme,
  fontSize = 36,
  delay = 0,
  style = "word-by-word",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (style === "char-by-char") {
    return (
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center" }}>
        {text.split("").map((char, i) => {
          const charDelay = delay + i * 1.5;
          const progress = spring({
            frame: frame - charDelay,
            fps,
            config: { damping: 12, mass: 0.4, stiffness: 120 },
          });

          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                fontFamily: theme.headingFont,
                fontSize,
                fontWeight: 700,
                color: theme.text,
                opacity: progress,
                transform: `translateY(${interpolate(progress, [0, 1], [20, 0])}px)`,
              }}
            >
              {char === " " ? "\u00A0" : char}
            </span>
          );
        })}
      </div>
    );
  }

  if (style === "fade-up") {
    const progress = spring({
      frame: frame - delay,
      fps,
      config: { damping: 15, mass: 0.5, stiffness: 80 },
    });

    return (
      <div
        style={{
          fontFamily: theme.headingFont,
          fontSize,
          fontWeight: 700,
          color: theme.text,
          opacity: progress,
          transform: `translateY(${interpolate(progress, [0, 1], [40, 0])}px)`,
        }}
      >
        {text}
      </div>
    );
  }

  // word-by-word (default)
  const words = text.split(" ");
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: "0 12px",
      }}
    >
      {words.map((word, i) => {
        const wordDelay = delay + i * 4;
        const progress = spring({
          frame: frame - wordDelay,
          fps,
          config: { damping: 12, mass: 0.5, stiffness: 100 },
        });

        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              fontFamily: theme.headingFont,
              fontSize,
              fontWeight: 700,
              color: theme.text,
              opacity: progress,
              transform: `scale(${interpolate(progress, [0, 1], [0.8, 1])})`,
            }}
          >
            {word}
          </span>
        );
      })}
    </div>
  );
};
