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
          width: "80%",
          maxWidth: 900,
        }}
      >
        {/* Window chrome */}
        <div
          style={{
            backgroundColor: isHacker ? "#161b22" : "#e8eaed",
            borderTopLeftRadius: 12,
            borderTopRightRadius: 12,
            padding: "12px 16px",
            display: "flex",
            gap: 8,
          }}
        >
          <div
            style={{
              width: 12,
              height: 12,
              borderRadius: "50%",
              backgroundColor: "#ff5f57",
            }}
          />
          <div
            style={{
              width: 12,
              height: 12,
              borderRadius: "50%",
              backgroundColor: "#febc2e",
            }}
          />
          <div
            style={{
              width: 12,
              height: 12,
              borderRadius: "50%",
              backgroundColor: "#28c840",
            }}
          />
          <span
            style={{
              marginLeft: 12,
              fontSize: 13,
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
            borderBottomLeftRadius: 12,
            borderBottomRightRadius: 12,
            overflow: "hidden",
            boxShadow: `0 20px 60px rgba(0,0,0,0.3)`,
          }}
        >
          <Highlight theme={customTheme} code={displayCode} language={data.language}>
            {({ style, tokens, getLineProps, getTokenProps }) => (
              <pre
                style={{
                  ...style,
                  padding: 24,
                  margin: 0,
                  fontSize: 18,
                  lineHeight: 1.7,
                  fontFamily: theme.codeFont,
                  minHeight: 200,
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
                          width: 40,
                          color: theme.textMuted,
                          opacity: 0.5,
                          userSelect: "none",
                          textAlign: "right",
                          marginRight: 16,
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
              bottom: 40,
              right: 100,
              width: 10,
              height: 22,
              backgroundColor: theme.primary,
              opacity: frame % 30 < 15 ? 1 : 0,
            }}
          />
        )}
      </div>
    </AbsoluteFill>
  );
};
