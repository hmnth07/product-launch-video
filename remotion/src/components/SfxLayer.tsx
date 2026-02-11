import { Audio, Sequence, useVideoConfig } from "remotion";
import { staticFile } from "remotion";
import type { AudioSpec, SceneSpec } from "../utils/types";

interface Props {
  audio: AudioSpec;
  scenes: SceneSpec[];
}

/** Resolve SFX source path using staticFile for relative paths. */
function resolveSrc(path: string): string {
  if (!path) return "";
  if (path.startsWith("/") || path.startsWith("http")) return path;
  return staticFile(path);
}

/**
 * Plays transition SFX (whoosh) on scene boundaries
 * and impact SFX on drop points.
 */
export const SfxLayer: React.FC<Props> = ({ audio, scenes }) => {
  const { fps } = useVideoConfig();

  const whooshSrc = resolveSrc(audio.sfxWhooshPath);
  const impactSrc = resolveSrc(audio.sfxImpactPath);

  if (!whooshSrc && !impactSrc) return null;

  // Collect scene boundary frames (skip first scene start)
  const transitionFrames: number[] = [];
  for (let i = 1; i < scenes.length; i++) {
    transitionFrames.push(scenes[i].startFrame);
  }

  // Convert drop times to frames
  const dropFrames: number[] = audio.drops.map((t) => Math.round(t * fps));

  return (
    <>
      {/* Whoosh on scene transitions */}
      {whooshSrc &&
        transitionFrames.map((frame, i) => (
          <Sequence key={`whoosh-${i}`} from={Math.max(0, frame - 5)} durationInFrames={30}>
            <Audio src={whooshSrc} volume={0.4} />
          </Sequence>
        ))}

      {/* Impact on drops */}
      {impactSrc &&
        dropFrames.map((frame, i) => (
          <Sequence key={`impact-${i}`} from={frame} durationInFrames={20}>
            <Audio src={impactSrc} volume={0.5} />
          </Sequence>
        ))}
    </>
  );
};
