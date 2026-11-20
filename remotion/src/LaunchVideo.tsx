import { AbsoluteFill, Sequence } from "remotion";
import type { VideoSpec } from "./utils/types";
import { SceneRouter } from "./components/SceneRouter";
import { SceneWrapper } from "./components/TransitionLayer";
import { AudioLayer } from "./components/AudioLayer";
import { SfxLayer } from "./components/SfxLayer";
import { getThemeStyles, getThemeEffects } from "./styles/themes";
import { withFontStacks } from "./styles/fonts";

export const LaunchVideo: React.FC<VideoSpec> = (rawSpec) => {
  const spec = { ...rawSpec, theme: withFontStacks(rawSpec.theme) };
  const styles = getThemeStyles(spec.theme);
  const effects = getThemeEffects(spec.theme.name);
  const lastIdx = spec.scenes.length - 1;
  const transitionFrames = spec.meta.transitionFrames ?? 15;

  return (
    <AbsoluteFill style={styles.container}>
      {/* Scene sequences */}
      {spec.scenes.map((scene, i) => {
        const prev = spec.scenes[i - 1];
        const next = spec.scenes[i + 1];
        const overlapPrev = prev
          ? Math.max(0, prev.startFrame + prev.durationInFrames - scene.startFrame)
          : 0;
        const overlapNext = next
          ? Math.max(0, scene.startFrame + scene.durationInFrames - next.startFrame)
          : 0;
        return (
        <Sequence
          key={i}
          from={scene.startFrame}
          durationInFrames={scene.durationInFrames}
          name={`${scene.type}-${i}`}
        >
          <SceneWrapper
            type={scene.transition}
            theme={spec.theme}
            durationInFrames={scene.durationInFrames}
            transitionFrames={transitionFrames}
            isFirst={i === 0}
            isLast={i === lastIdx}
            overlapPrev={overlapPrev}
            overlapNext={overlapNext}
          >
            <SceneRouter scene={scene} theme={spec.theme} beats={spec.audio.beats} />
          </SceneWrapper>
        </Sequence>
        );
      })}

      {/* Scanlines overlay for hacker theme */}
      {effects.scanlines && (
        <AbsoluteFill
          style={{
            background:
              "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.03) 2px, rgba(0,0,0,0.03) 4px)",
            pointerEvents: "none",
            zIndex: 100,
          }}
        />
      )}

      {/* CRT curvature effect for hacker theme */}
      {effects.crt && (
        <AbsoluteFill
          style={{
            boxShadow: "inset 0 0 120px rgba(0,0,0,0.4)",
            borderRadius: 20,
            pointerEvents: "none",
            zIndex: 101,
          }}
        />
      )}

      {/* Audio layer */}
      <AudioLayer audio={spec.audio} />

      {/* SFX layer — whoosh on transitions, impact on drops */}
      <SfxLayer audio={spec.audio} scenes={spec.scenes} />
    </AbsoluteFill>
  );
};
