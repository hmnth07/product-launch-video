/** Video spec types — the contract between Python and Remotion. */

export interface VideoSpec {
  meta: MetaSpec;
  theme: ThemeSpec;
  audio: AudioSpec;
  scenes: SceneSpec[];
}

export interface MetaSpec {
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
  format: "landscape" | "vertical" | "square";
  transitionFrames: number;
}

export interface ThemeSpec {
  name: string;
  background: string;
  primary: string;
  secondary: string;
  accent: string;
  text: string;
  textMuted: string;
  fontFamily: string;
  headingFont: string;
  codeFont: string;
}

export interface AudioSpec {
  musicPath: string;
  voiceoverPath: string;
  musicVolume: number;
  voiceoverVolume: number;
  beats: number[];
  drops: number[];
  sfxWhooshPath: string;
  sfxImpactPath: string;
}

export interface SceneSpec {
  type: SceneType;
  startFrame: number;
  durationInFrames: number;
  transition: TransitionType;
  data: Record<string, unknown>;
}

export type SceneType =
  | "intro"
  | "feature"
  | "code"
  | "metrics"
  | "flow"
  | "outro";

export type TransitionType =
  | "fade"
  | "slide-left"
  | "slide-right"
  | "zoom-in"
  | "zoom-out"
  | "glitch"
  | "terminal-boot"
  | "fade-scanlines"
  | "bounce";

// Scene-specific data types

export interface IntroData {
  projectName: string;
  tagline: string;
  logoUrl?: string;
}

export interface FeatureData {
  screenshotPath?: string;
  headline: string;
  description: string;
  voiceoverSegment?: { start: number; end: number };
}

export interface CodeData {
  code: string;
  language: string;
  highlightLines?: number[];
}

export interface MetricsData {
  items: MetricItem[];
}

export interface MetricItem {
  label: string;
  value: number;
  icon: "star" | "download" | "user" | "code";
}

export interface FlowData {
  steps: string[];
}

export interface OutroData {
  url: string;
  cta: string;
  projectName: string;
}
