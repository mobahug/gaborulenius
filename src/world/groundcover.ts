import type { PerspectiveCamera, Scene } from "three";
import { random } from "../lib/math";
import type { Resources } from "./resources";
import type { Environment } from "./core";
import { Instances, passages, type Visibility } from "./instances";
import { earth } from "./earth";
import { leafShader } from "./leaf-material";
import { trailX } from "./route";
import { bank } from "./terrain";
import { length } from "./bridge";

export function groundcover(
  scene: Scene,
  env: Environment,
  res: Resources,
  cam: PerspectiveCamera,
) {
  const draws: Visibility[] = [];
  res.formation("roots", ([root]) => {
    if (!root) return;
    const batch = new Instances(root.geometry, earth(env, res, "roots", root));
    for (const [side, s, w] of [
      [-1, -11.176, 1.43],
      [1, -10.387, 1.61],
      [1, -7.12, 0.93],
      [-1, -5.76, 1.634],
      [1, -3.14, 1.29],
      [-1, -1.217, 0.98],
      [1, 31.42, 1.62],
      [-1, 33.78, 1.711],
      [1, 35.224, 0.94],
      [-1, 37.22, 1.02],
      [1, 39.16, 1.12],
      [-1, 41.2, 0.98],
    ]) {
      const x = trailX(s) + side * (1.1 + 0.498 * w);
      const y = bank(x, s);
      // Keep the irregular edges below grade. The leading root runs
      // parallel to the slope at the margin of the walking surface.
      const slope = (bank(x, s + 0.41) - bank(x, s - 0.41)) / 0.82;
      batch.put(
        x,
        y + 0.087,
        -s,
        w,
        w * 0.327,
        w * 0.556,
        -side * 1.54,
        -side * Math.atan(slope),
        -0.106,
        0.92,
        0.903,
        0.873,
      );
    }
    draws.push(batch.passage(scene, cam, { detail: true }));
  });
  res.formation("bracken", (models) => {
    if (!models.length) return;
    const material = leafShader("frond", env, res, models[0]);
    const ferns = models.map((m) => new Instances(m.geometry, material));
    const rand = random(7597);
    function clump(x: number, y: number, s: number, r: number, side: number) {
      const size = r * (0.694 + 0.537 * rand()),
        h = size * (0.35 + 0.187 * rand());
      const tint = 0.816 + 0.477 * rand();
      ferns[Math.floor(rand() * ferns.length)].put(
        x,
        y + h * 0.78,
        -s,
        size,
        h,
        size * 0.97,
        rand() * 6.28,
        side * 0.312 * (rand() - 0.287),
        0.527 * (rand() - 0.513),
        tint * 0.856,
        tint * 1.122,
        tint * 0.977,
      );
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 96; i++) {
        const s = i < 48 ? -14.6 + rand() * 14.7 : length + rand() * 12.81;
        const d = 1.062 + rand() ** 1.62 * 1.811;
        const x = trailX(s) + side * d;
        const r = Math.min(d - 0.661, 0.151 + 0.536 * rand());
        clump(x, bank(x, s) + 0.056, s, r, side);
      }
      for (const [x, s, top, w] of [
        [6.78, 24.273, 6.53, 3.83],
        [5.3, 65, 6.12, 6.36],
        [-5.65, 66.94, 3.91, 2.31],
      ]) {
        for (let i = 0; i < 23; i++) {
          const px = x + side * (w * 0.53 + 0.33 + rand() * 0.969);
          clump(
            px,
            -4.731 + rand() * (top + 4.81),
            s - 0.042 + rand() * 0.359,
            0.44 + rand() * 0.483,
            side,
          );
        }
      }
    }
    for (const batch of ferns)
      draws.push(
        batch.passage(scene, cam, { maxDistance: 23.4, detail: true }),
      );
  });
  return passages(draws);
}
