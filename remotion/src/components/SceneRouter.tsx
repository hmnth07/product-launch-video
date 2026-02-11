import React from "react";
import type { SceneSpec, ThemeSpec } from "../utils/types";
import { IntroScene } from "./IntroScene";
import { FeatureScene } from "./FeatureScene";
import { CodeScene } from "./CodeScene";
import { MetricsScene } from "./MetricsScene";
import { FlowScene } from "./FlowScene";
import { OutroScene } from "./OutroScene";

interface Props {
  scene: SceneSpec;
  theme: ThemeSpec;
  beats?: number[];
}

/** Routes a scene spec to the correct scene component. */
export const SceneRouter: React.FC<Props> = ({ scene, theme, beats = [] }) => {
  const data = scene.data as any;

  switch (scene.type) {
    case "intro":
      return (
        <IntroScene
          data={{
            projectName: data.projectName ?? "",
            tagline: data.tagline ?? "",
            logoUrl: data.logoUrl,
          }}
          theme={theme}
          beats={beats}
        />
      );

    case "feature":
      return (
        <FeatureScene
          data={{
            headline: data.headline ?? "",
            description: data.description ?? "",
            screenshotPath: data.screenshotPath,
            voiceoverSegment: data.voiceoverSegment,
          }}
          theme={theme}
          beats={beats}
        />
      );

    case "code":
      return (
        <CodeScene
          data={{
            code: data.code ?? "",
            language: data.language ?? "javascript",
            highlightLines: data.highlightLines,
          }}
          theme={theme}
        />
      );

    case "metrics":
      return (
        <MetricsScene
          data={{
            items: data.items ?? [],
          }}
          theme={theme}
          beats={beats}
        />
      );

    case "flow":
      return (
        <FlowScene
          data={{
            steps: data.steps ?? [],
          }}
          theme={theme}
        />
      );

    case "outro":
      return (
        <OutroScene
          data={{
            url: data.url ?? "",
            cta: data.cta ?? "Try it now",
            projectName: data.projectName ?? "",
          }}
          theme={theme}
        />
      );

    default:
      return null;
  }
};
