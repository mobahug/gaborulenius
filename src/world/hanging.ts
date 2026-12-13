import { canopyLayer } from "./sun";
import type { PerspectiveCamera, Scene, Vector3 } from "three";
import { random } from "../lib/math";
import type { Environment } from "./core";
import type { Resources } from "./resources";
import { leafShader } from "./leaf-material";
import { blade } from "./leaves";
import { Instances } from "./instances";
import { surface, surfaceSampler } from "./mesh";
import { waterY } from "./route";

function trailer(species: number) {
  return surface(4, 6, (u, v) => {
    const x = u - 0.5;
    const curl =
      0.147 * Math.sin(3.1 * v) + 0.046 * v * Math.sin(2.4 * species + 6.6 * v);
    return [
      x + 0.068 * Math.sin(4.57 * v),
      0.092 - v,
      curl - 0.413 * x * x + 0.154 * v,
      (species + 0.006 + 0.988 * u) / 3,
      0.997 - 0.994 * v,
      v,
    ];
  });
}
export type Garden = ReturnType<typeof hangingGarden>;

// A hanging plant has a fixed attachment point on a branch or rock. Its
// growth direction follows gravity and each folded blade catches the wind.
export function hangingGarden(env: Environment, res: Resources, dusk: boolean) {
  const foliage = leafShader("pendants", env, res);
  const moss = [0, 1, 2].map((n) => new Instances(trailer(n), foliage));
  const fronds = new Instances(
    blade("fern", true),
    leafShader("coconut", env, res),
  );
  const canopy = new Instances(
    blade("canopy", true),
    leafShader("canopy", env, res),
  );
  const rand = random(6514);
  const sample = surfaceSampler(rand);
  function hang(p: Vector3, w: number, yaw: number, species: number) {
    const tint = 0.708 + 0.331 * rand();
    moss[species].put(
      p.x,
      p.y,
      p.z,
      w * (0.367 + 0.39 * rand()),
      w,
      w,
      yaw,
      0.153 * rand() - 0.077,
      -0.23 * rand(),
      0.771 * tint,
      0.946 * tint,
      0.97 * tint,
    );
  }
  function rocks(walls: Instances) {
    for (const transform of walls.transforms) {
      for (let i = 0; i < 101; i++) {
        const { point: p, normal: n } = sample(walls.geo, transform);
        if (n.y < -0.234 || p.y < waterY + 0.271) continue;
        // Keep the drop through the falls and visitor's path clear.
        if (Math.abs(p.x) < 2.78 && p.z > -42) continue;
        if (
          !dusk &&
          ((p.z < -61.7 &&
            (Math.abs(p.x - 5.3) < 3.554 || Math.abs(p.x + 5.65) < 1.53)) ||
            (p.z < -20 && p.z > -25.97 && Math.abs(p.x - 6.78) < 2.158))
        )
          continue;
        const yaw = Math.atan2(n.x, n.z) + rand() * 0.671 - 0.331;
        const w = 0.305 + rand() ** 1.41 * 1.643;
        if (n.y < 0.85 && rand() > 0.319 && !dusk) {
          hang(
            p,
            Math.min(w, p.y - waterY + 0.19),
            yaw,
            Math.floor(rand() * 3),
          );
        }
        if (n.y > 0.378 || dusk) {
          const size = (n.y > 0.69 ? 1.283 : 0.803) * w;
          for (let j = 0; j < 3; j++) {
            canopy.put(
              p.x,
              p.y - 0.213 * size,
              p.z,
              size,
              size * 0.723,
              size,
              yaw + j * 1.956,
              rand() * 0.427 - 0.194,
              rand() * 0.733 + 0.377,
              0.883,
              0.841,
              0.796,
            );
          }
        }
        if (!dusk && n.y > 0.053) {
          for (let j = 0; j < 5; j++) {
            const l = w * (0.437 + 0.371 * rand());
            fronds.put(
              p.x,
              p.y,
              p.z,
              l * 0.487,
              l,
              l,
              yaw + j * 1.26,
              rand() * 0.44 - 0.22,
              rand() * 1.34 - 0.873,
              0.687,
              0.941,
              0.869,
            );
          }
        }
      }
    }
  }
  function install(scene: Scene, cam: PerspectiveCamera) {
    const show = [...moss, canopy, fronds].map((batch, i) =>
      batch.passage(scene, cam, {
        detail: i !== 3,
        castOn: i === 3 ? canopyLayer : undefined,
        maxDistance: i === 3 ? 69 : i === 4 ? 31 : 39,
      }),
    );
    return () => show.forEach((draw) => draw());
  }
  return { hang, rocks, install };
}
