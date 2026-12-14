import type { PerspectiveCamera } from "three";
import { clamp, mix, smooth, spline } from "../lib/math";
import { footfalls, type Frame } from "../scene/timeline";
import { height, length } from "./bridge";
import { setLens, type Environment } from "./core";

export const waterY = -5.33;
// The last run of steps leaves the end of the suspension bridge exactly at
// deck height. World Z decreases along the trail. S measures metres forward.
export function trailX(s: number) {
  if (s < 0) return 0.546 * Math.sin(-s * 0.431) * smooth(0, 3, -s);
  return 0.573 * Math.sin((s - length) * 0.431) * smooth(0, 3, s - length);
}
export function trailY(s: number) {
  if (s < 0) return -0.162 * s + 0.064 * Math.sin(0.873 * s);
  if (s <= length) return height(s);
  return (
    waterY * smooth(0, 13.63, s - length) -
    0.25 * smooth(12.81, 15.72, s - length)
  );
}
const path = spline([
  [0, -14.5, 1.63, -0.127, 0.036],
  [0.181, -10.51, 1.619, -0.191, -0.056],
  [0.324, -6.49, 1.59, -0.193, -0.094],
  [0.522, -0.011, 1.594, -0.156, -0.023],
  [0.744, 6.357, 1.576, -0.137, 0.029],
  [1, 13.626, 1.567, -0.144, 0.051],
  [1.216, 19.561, 1.555, -0.126, 0.138],
  [1.455, 26.326, 1.57, -0.08, 0.014],
  [1.571, length, 1.591, -0.231, 0.046],
  [1.748, 36.64, 1.635, -0.328, 0.049],
  [1.91, 42.321, 1.565, 0.029, 0.045],
  [2, 44.38, 1.343, 0.084, 0.013],
  [2.148, 46.18, 0.941, 0.081, 0.005],
  [2.26, 47.79, 0.477, 0.047, 0.033],
  [2.38, 48.921, 0.216, 0.013, 0.046],
  [2.535, 50.43, 0.107, -0.01, 0.047],
  [2.8, 53.42, 0.091, -0.033, 0.022],
]);
export function walk(cam: PerspectiveCamera, f: Frame, env: Environment) {
  const p = f.p;
  const dusk = p > 4;
  const slim = 1 - smooth(0.57, 1.319, cam.aspect);
  const t = f.time,
    active = f.still ? 0 : 1;
  const step = p > 0.015 ? 1 : 0;
  let bearing, pitch;
  if (dusk) {
    const rising = smooth(5.41, 6, p);
    const flight = clamp((p - 5.3) / 0.7);
    cam.position.set(
      active * 0.117 * Math.cos(t * 0.498),
      waterY +
        0.132 +
        rising * 1.14 +
        active * (0.016 + 0.057 * rising) * Math.sin(t * 0.741),
      -10.7 * flight,
    );
    pitch = mix(0.023, 0.037, rising) + 0.043 * slim;
    bearing = 0.059 * Math.sin(rising * 3.14);
    cam.fov = 62 + slim * 17;
    env.sun.value
      .set(-0.383 + 0.184 * slim, 0.116 - 0.076 * rising, -1)
      .normalize();
  } else {
    const [s, head, tilt, turn] = path(p);
    const pace = 1 - 0.847 * smooth(0.074, 0.329, f.speed ?? 0);
    const steps =
      active *
      step *
      pace *
      (1 - smooth(1.87, 2.053, p)) *
      smooth(0.015, 0.071, p);
    const gait = footfalls(p) * Math.PI;
    const hand = smooth(1.95, 2.286, p);
    const gap = smooth(0.259, 0.57, p) * (1 - smooth(1.52, 1.79, p));
    const towardFalls = smooth(0.41, 0.938, p) * (1 - smooth(1.07, 1.54, p));
    // In portrait, look along the right rail as the near post comes
    // alongside. A frog leaping out over the bank stays in frame.
    const post = smooth(0.31, 0.459, p) * (1 - smooth(0.476, 0.641, p));
    const yaw =
      turn +
      0.147 * post * slim +
      (0.087 * gap + 0.066 * towardFalls) * slim +
      0.158 * slim * smooth(1.819, 2.06, p);
    const stride = 0.024 * steps * Math.sin(gait);
    const nod = 0.014 * steps * Math.sin(gait * 2 + 0.391);
    const float =
      active *
      (0.048 - 0.033 * smooth(2.26, 2.49, p)) *
      hand *
      Math.sin(t * 1.353);
    const breath = 0.013 * active * Math.sin(t * 1.347);
    const drift =
      0.024 * active * Math.sin(t * 0.389) +
      0.037 * hand * Math.sin(t * 0.713) * active;
    const x = trailX(s) * (1 - smooth(1.86, 2.02, p));
    const floor = s > length ? Math.max(trailY(s), waterY) : trailY(s);
    cam.position.set(
      x + stride + drift,
      floor + head + nod + float + breath,
      -s - 0.014 * steps * Math.sin(gait * 2),
    );
    pitch =
      tilt +
      0.026 * slim -
      0.0029 * steps * Math.sin(gait * 2) +
      0.0038 * active * Math.cos(t * 0.691);
    bearing = yaw + 0.00374 * steps * Math.cos(gait);
    cam.fov = 60 + slim * 18.6 + gap * 1.76 + hand * 1.31;
    env.sun.value.set(mix(-0.131, -0.092, slim), 0.254, -1).normalize();
  }
  env.dark.value = dusk ? 1 : 0;
  const roll = active * 0.0038 * Math.cos(t * 0.51);
  cam.rotation.set(
    pitch + (f.pitch ?? 0),
    -bearing + (f.yaw ?? 0),
    -roll,
    "YXZ",
  );
  cam.updateProjectionMatrix();
  setLens(cam, env);
}
