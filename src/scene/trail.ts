import { smooth, spline } from "../lib/math";

// The eye, step sounds and mesh share the same distance along the trail.
// Zero metres is the first plank of the suspension bridge.
export const plankCount = 108;
export const plankPitch = 0.276;
export const deckLength = plankCount * plankPitch;
export const waterY = -5.33;

export function trailX(s: number) {
  if (s < 0) return 0.546 * Math.sin(-s * 0.431) * smooth(0, 3, -s);
  return (
    0.573 * Math.sin((s - deckLength) * 0.431) * smooth(0, 3, s - deckLength)
  );
}
export const walkerX = (s: number, p: number) =>
  trailX(s) * (1 - smooth(1.86, 2.02, p));

export const trailPath = spline([
  [0, -14.5, 1.63, -0.127, 0.036],
  [0.181, -10.51, 1.619, -0.191, -0.056],
  [0.324, -6.49, 1.59, -0.193, -0.094],
  [0.522, -0.011, 1.594, -0.156, -0.023],
  [0.744, 6.357, 1.576, -0.137, 0.029],
  [1, 13.626, 1.567, -0.144, 0.051],
  [1.216, 19.561, 1.555, -0.126, 0.138],
  [1.455, 26.326, 1.57, -0.08, 0.014],
  [1.571, deckLength, 1.591, -0.231, 0.046],
  [1.748, 36.64, 1.635, -0.328, 0.049],
  [1.91, 42.321, 1.565, 0.029, 0.045],
  [2, 44.38, 1.343, 0.084, 0.013],
  [2.148, 46.18, 0.941, 0.081, 0.005],
  [2.26, 47.79, 0.477, 0.047, 0.033],
  [2.38, 48.921, 0.216, 0.013, 0.046],
  [2.535, 50.43, 0.107, -0.01, 0.047],
  [2.8, 53.42, 0.091, -0.033, 0.022],
]);

const strides = 25.617;
const offset = 0.22;
export const footfalls = (p: number) => strides * p + offset;

export function crossingStep(from: number, to: number) {
  // A far link or fast scrub isn't a series of footfalls.
  if (from < 0 || to < 0.025 || to > 1.83 || Math.abs(to - from) > 0.11) return;
  const previous = Math.floor(footfalls(from));
  const next = Math.floor(footfalls(to));
  if (previous !== next) return Math.max(previous, next);
}

export function plankAtStep(index: number) {
  const [metres] = trailPath((index - offset) / strides);
  return metres >= 0 && metres < deckLength
    ? Math.floor(metres / plankPitch)
    : undefined;
}
