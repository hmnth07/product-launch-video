import { useVideoConfig } from "remotion";

/**
 * Layout info for the current format.
 * `stacked` is true for vertical and square videos, where side-by-side
 * layouts don't fit and content should stack top-to-bottom instead.
 */
export function useLayout() {
  const { width, height } = useVideoConfig();
  const aspect = width / height;
  return {
    width,
    height,
    stacked: aspect < 1.3,
    portrait: aspect < 0.9,
  };
}
