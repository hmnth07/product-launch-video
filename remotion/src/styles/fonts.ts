/** Loads the theme fonts (Google Fonts) so renders don't fall back to Times. */

import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";
import type { ThemeSpec } from "../utils/types";

// Module-level: Remotion delays rendering until these resolve.
loadInter("normal", { weights: ["400", "600", "800"], subsets: ["latin"] });
loadJetBrainsMono("normal", { weights: ["400", "700"], subsets: ["latin"] });

const SANS_FALLBACK = "system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif";
const MONO_FALLBACK = "'SF Mono', Menlo, Consolas, monospace";

function stack(font: string, fallback: string): string {
  if (!font) return fallback;
  // Quote multi-word family names, then append fallbacks.
  const name = font.includes(" ") && !font.includes("'") ? `'${font}'` : font;
  return `${name}, ${fallback}`;
}

/** Returns a copy of the theme with full CSS font stacks instead of bare names. */
export function withFontStacks(theme: ThemeSpec): ThemeSpec {
  const isMono = (f: string) => /mono|code|courier/i.test(f);
  return {
    ...theme,
    fontFamily: stack(theme.fontFamily, isMono(theme.fontFamily) ? MONO_FALLBACK : SANS_FALLBACK),
    headingFont: stack(theme.headingFont, isMono(theme.headingFont) ? MONO_FALLBACK : SANS_FALLBACK),
    codeFont: stack(theme.codeFont, MONO_FALLBACK),
  };
}
