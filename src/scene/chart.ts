import { trailPath, walkerX } from "./trail";

// Ink and relief use the same metre grid. The bridge runs diagonally
// across the narrow screen, with the trailhead to the south-west.
export const chart = {
  width: 398,
  height: 843,
  x: 151,
  y: 573,
  scale: 10.47,
  angle: 18,
};
export function trek(p: number) {
  const [s] = trailPath(p);
  return [walkerX(s, p), -s] as const;
}
