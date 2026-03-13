import { Composition } from "remotion";
import { LaunchVideo } from "./LaunchVideo";
import type { VideoSpec } from "./utils/types";

// Default spec for preview when no props file is provided
const DEFAULT_SPEC: VideoSpec = {
  meta: {
    fps: 30,
    width: 1920,
    height: 1080,
    durationInFrames: 1350,
    format: "landscape",
    transitionFrames: 15,
  },
  theme: {
    name: "saas",
    background: "#ffffff",
    primary: "#2563eb",
    secondary: "#1e40af",
    accent: "#3b82f6",
    text: "#111827",
    textMuted: "#6b7280",
    fontFamily: "Inter",
    headingFont: "Inter",
    codeFont: "JetBrains Mono",
  },
  audio: {
    musicPath: "",
    voiceoverPath: "",
    musicVolume: 0.3,
    voiceoverVolume: 1.0,
    beats: [],
    drops: [],
    sfxWhooshPath: "",
    sfxImpactPath: "",
  },
  scenes: [
    {
      type: "intro",
      startFrame: 0,
      durationInFrames: 120,
      transition: "fade",
      data: {
        projectName: "LaunchVid",
        tagline: "Product launch videos, generated automatically",
      },
    },
    {
      type: "feature",
      startFrame: 120,
      durationInFrames: 180,
      transition: "slide-left",
      data: {
        headline: "AI-Powered Scripts",
        description:
          "Claude analyzes your project and writes a compelling launch script in seconds.",
      },
    },
    {
      type: "code",
      startFrame: 300,
      durationInFrames: 150,
      transition: "slide-left",
      data: {
        code: 'launchvid https://github.com/user/repo\n  --style hacker\n  --duration 45',
        language: "bash",
        highlightLines: [1],
      },
    },
    {
      type: "metrics",
      startFrame: 450,
      durationInFrames: 120,
      transition: "zoom-in",
      data: {
        items: [
          { label: "Scenes Generated", value: 6, icon: "star" },
          { label: "Time Saved", value: 120, icon: "download" },
        ],
      },
    },
    {
      type: "outro",
      startFrame: 570,
      durationInFrames: 150,
      transition: "fade",
      data: {
        projectName: "LaunchVid",
        url: "github.com/you/launchvid",
        cta: "Try it now",
      },
    },
  ],
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="LaunchVideo"
        component={LaunchVideo}
        durationInFrames={DEFAULT_SPEC.meta.durationInFrames}
        fps={DEFAULT_SPEC.meta.fps}
        width={DEFAULT_SPEC.meta.width}
        height={DEFAULT_SPEC.meta.height}
        defaultProps={DEFAULT_SPEC}
        calculateMetadata={({ props }) => ({
          durationInFrames: props.meta.durationInFrames,
          fps: props.meta.fps,
          width: props.meta.width,
          height: props.meta.height,
        })}
      />
    </>
  );
};
