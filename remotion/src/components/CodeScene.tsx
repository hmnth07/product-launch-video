import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Highlight, themes } from "prism-react-renderer";
import type { CodeData, ThemeSpec } from "../utils/types";
import { useFadeIn, useTypewriter } from "../utils/animations";
import { getThemeStyles } from "../styles/themes";

interface Props {
  data: CodeData;
  theme: ThemeSpec;
}

export const CodeScene: React.FC<Props> = ({ data, theme }) => {
  const frame = useCurrentFrame();
  const styles = getThemeStyles(theme);
  const containerFade = useFadeIn(5, true);

  // Typewriter effect for code
  const displayCode = useTypewriter(data.code, 1.5);

  const isHacker = theme.name === "hacker";
  const prismTheme = isHacker ? themes.nightOwl : themes.vsLight;

  // Override prism theme background to match our theme
  const customTheme = {
    ...prismTheme,
    plain: {
      ...prismTheme.plain,
      backgroundColor: isHacker ? "#0d1117" : "#f6f8fa",
      color: isHacker ? "#e6edf3" : "#24292f",
    },
  };

  return (
    <AbsoluteFill style={styles.container}>
      <div
        style={{
          ...containerFade,
          width: "86%",
          maxWidth: 1500,
          position: "relative",
        }}
      >
        {/* Window chrome */}
        <div
          style={{
            backgroundColor: isHacker ? "#161b22" : "#e8eaed",
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            padding: "20px 28px",
            display: "flex",
            alignItems: "center",
            gap: 14,
          }}
        >
          <div
            style={{
              width: 20,
              height: 20,
              borderRadius: "50%",
              backgroundColor: "#ff5f57",
            }}
          />
          <div
            style={{
              width: 20,
              height: 20,
              borderRadius: "50%",
              backgroundColor: "#febc2e",
            }}
          />
          <div
            style={{
              width: 20,
              height: 20,
              borderRadius: "50%",
              backgroundColor: "#28c840",
            }}
          />
          <span
            style={{
              marginLeft: 16,
              fontSize: 24,
              color: theme.textMuted,
              fontFamily: theme.codeFont,
            }}
          >
            {data.language}
          </span>
        </div>

        {/* Code block */}
        <div
          style={{
            borderBottomLeftRadius: 20,
            borderBottomRightRadius: 20,
            overflow: "hidden",
            boxShadow: `0 20px 60px rgba(0,0,0,0.3)`,
          }}
        >
          <Highlight theme={customTheme} code={displayCode} language={data.language}>
            {({ style, tokens, getLineProps, getTokenProps }) => (
              <pre
                style={{
                  ...style,
                  padding: "36px 32px",
                  margin: 0,
                  fontSize: 38,
                  lineHeight: 1.6,
                  whiteSpace: "pre-wrap",
                  fontFamily: theme.codeFont,
                  minHeight: 360,
                }}
              >
                {tokens.map((line, i) => {
                  const lineNum = i + 1;
                  const isHighlighted =
                    data.highlightLines?.includes(lineNum) ?? false;

                  return (
                    <div
                      key={i}
                      {...getLineProps({ line })}
                      style={{
                        ...getLineProps({ line }).style,
                        backgroundColor: isHighlighted
                          ? `${theme.primary}20`
                          : "transparent",
                        padding: "0 8px",
                        borderLeft: isHighlighted
                          ? `3px solid ${theme.primary}`
                          : "3px solid transparent",
                      }}
                    >
                      <span
                        style={{
                          display: "inline-block",
                          width: 56,
                          color: theme.textMuted,
                          opacity: 0.5,
                          userSelect: "none",
                          textAlign: "right",
                          marginRight: 28,
                        }}
                      >
                        {lineNum}
                      </span>
                      {line.map((token, key) => (
                        <span key={key} {...getTokenProps({ token })} />
                      ))}
                    </div>
                  );
                })}
              </pre>
            )}
          </Highlight>
        </div>

        {/* Blinking cursor */}
        {isHacker && displayCode.length < data.code.length && (
          <div
            style={{
              position: "absolute",
              bottom: 36,
              right: 40,
              width: 20,
              height: 42,
              backgroundColor: theme.primary,
              opacity: frame % 30 < 15 ? 1 : 0,
            }}
          />
        )}
      </div>
    </AbsoluteFill>
  );
};
