import { Audio, useCurrentFrame, useVideoConfig, interpolate, staticFile } from "remotion";
import type { AudioSpec } from "../utils/types";

interface Props {
  audio: AudioSpec;
}

/** Resolve audio source: use staticFile() for relative paths, pass through absolute/URL paths. */
function resolveAudioSrc(path: string): string {
  if (!path) return "";
  if (path.startsWith("/") || path.startsWith("http")) return path;
  return staticFile(path);
}

/** Renders music and voiceover tracks with volume control. */
export const AudioLayer: React.FC<Props> = ({ audio }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Fade music in/out over 1 second
  const fadeFrames = fps;
  const musicVolume = interpolate(
    frame,
    [0, fadeFrames, durationInFrames - fadeFrames, durationInFrames],
    [0, audio.musicVolume, audio.musicVolume, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const musicSrc = resolveAudioSrc(audio.musicPath);
  const voiceoverSrc = resolveAudioSrc(audio.voiceoverPath);

  return (
    <>
      {/* Music track */}
      {musicSrc && (
        <Audio src={musicSrc} volume={musicVolume} />
      )}

      {/* Voiceover track */}
      {voiceoverSrc && (
        <Audio src={voiceoverSrc} volume={audio.voiceoverVolume} />
      )}
    </>
  );
};
