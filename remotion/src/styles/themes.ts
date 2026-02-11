/** Theme system — maps template JSON configs to component styles. */

import type { ThemeSpec } from "../utils/types";

export interface ThemeStyles {
  container: React.CSSProperties;
  heading: React.CSSProperties;
  body: React.CSSProperties;
  code: React.CSSProperties;
  accent: React.CSSProperties;
  muted: React.CSSProperties;
  card: React.CSSProperties;
  overlay: React.CSSProperties;
}

export function getThemeStyles(theme: ThemeSpec): ThemeStyles {
  return {
    container: {
      backgroundColor: theme.background,
      color: theme.text,
      fontFamily: theme.fontFamily,
      width: "100%",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      position: "relative",
    },
    heading: {
      fontFamily: theme.headingFont,
      color: theme.text,
      fontWeight: 700,
      lineHeight: 1.1,
    },
    body: {
      fontFamily: theme.fontFamily,
      color: theme.text,
      fontWeight: 400,
      lineHeight: 1.5,
    },
    code: {
      fontFamily: theme.codeFont,
      color: theme.primary,
      fontSize: 18,
      lineHeight: 1.6,
    },
    accent: {
      color: theme.accent,
    },
    muted: {
      color: theme.textMuted,
    },
    card: {
      backgroundColor: `${theme.primary}15`,
      borderRadius: 16,
      border: `1px solid ${theme.primary}30`,
      padding: 32,
    },
    overlay: {
      position: "absolute" as const,
      top: 0,
      left: 0,
      width: "100%",
      height: "100%",
      pointerEvents: "none" as const,
    },
  };
}

/** Special effects based on theme name. */
export function getThemeEffects(themeName: string) {
  switch (themeName) {
    case "hacker":
      return {
        scanlines: true,
        crt: true,
        particles: "matrix" as const,
        glowColor: "#00ff41",
      };
    case "indie":
      return {
        scanlines: false,
        crt: false,
        particles: "confetti" as const,
        glowColor: "#f59e0b",
      };
    case "enterprise":
      return {
        scanlines: false,
        crt: false,
        particles: "none" as const,
        glowColor: "#3b82f6",
      };
    default:
      return {
        scanlines: false,
        crt: false,
        particles: "none" as const,
        glowColor: "#2563eb",
      };
  }
}
