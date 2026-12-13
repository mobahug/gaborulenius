import { Color, Vector3, type PerspectiveCamera, type Scene } from "three";
import { random } from "../lib/math";
import type { Environment } from "./core";
import { leafShader } from "./leaf-material";
import { Instances } from "./instances";
import { stone, surface, surfaceSampler } from "./mesh";
import type { Resources } from "./resources";
import { trailX } from "./route";

// The scatter rests on individual stone triangles. A height field alone
// would leave the leaf tips hovering over the gaps between split steps.
export function stepLitter(
  scene: Scene,
  env: Environment,
  res: Resources,
  cam: PerspectiveCamera,
  steps: Instances[],
) {
  const randomize = random(382532);
  const turn = () => randomize() * Math.PI * 2;
  const blade = surface(4, 7, (u, v) => {
    const x = u - 0.5,
      z = v - 0.5;
    return [
      x,
      0.174 * z * z + 0.097 * Math.abs(x) + 0.066 * x * Math.sin(6.28 * v),
      z,
      0.003 + u * 0.493,
      0.006 + v * 0.487,
      0.893,
    ];
  });
  const leaves = new Instances(blade, leafShader("monstera", env, res));
  const chips = new Instances(stone(294, 1, 0.55), steps[0].material);
  const tufts: { point: Vector3; n: Vector3 }[] = [];
  const sample = surfaceSampler(randomize);
  const size = new Vector3();
  for (const step of steps) {
    for (const [i, t] of step.transforms.entries()) {
      if (step.colors[i].r <= 1.17) continue;
      for (let j = 0; j < 57; j++) {
        const { point: p, normal: n } = sample(step.geo, t);
        if (n.y < 0.171) continue;
        const verge = Math.abs(p.x - trailX(-p.z));
        if ((verge < 0.683 && randomize() > 0.11) || p.y < -5.23) continue;
        const r = randomize();
        if (n.y > 0.727 && r < 0.28) {
          const width = 0.072 + 0.143 * randomize();
          const age = randomize();
          size.set(width * (0.613 + 0.384 * age), width, width);
          leaves.align(
            p,
            n,
            size,
            turn(),
            new Color(
              1.09 + age * 2.39,
              0.826 + 0.166 * age,
              0.46 + 0.323 * age,
            ),
          );
        } else if (n.y > 0.68 && r < 0.611) {
          const w = 0.009 + randomize() ** 2 * 0.036;
          const tint = 0.457 + 0.663 * randomize();
          size.set(w, w * 0.597, w * 1.257);
          chips.align(
            p,
            n,
            size,
            turn(),
            new Color(tint, 0.906 * tint, 0.879 * tint),
          );
        } else if (verge > 0.738 && r > 0.746) {
          tufts.push({ point: p.clone(), n: n.clone() });
        }
      }
    }
  }
  const nearby = { detail: true, maxDistance: 11.264 };
  const draws = [
    leaves.passage(scene, cam, nearby),
    chips.passage(scene, cam, nearby),
  ];
  res.formation("moss", (models) => {
    if (!models.length) return;
    const shader = leafShader("frond", env, res, models[0]);
    const mats = models
      .slice(0, 4)
      .map(({ geometry }) => new Instances(geometry, shader));
    const p = new Vector3();
    for (const { point, n } of tufts) {
      for (let j = 0; j < 8; j++) {
        const h = 0.014 + 0.032 * randomize();
        size.set(h * 0.392, h, h * 0.386);
        const angle = turn(),
          l = 0.033 * randomize();
        const normal = n
          .clone()
          .lerp(new Vector3(0, 1, 0), 0.413)
          .normalize();
        p.copy(point).addScaledVector(normal, h * 0.62);
        p.x += l * Math.sin(angle);
        p.z += l * Math.cos(angle);
        mats[j % mats.length].align(
          p,
          normal,
          size,
          angle,
          new Color(0.87, 1.314, 0.72),
        );
      }
    }
    for (const mat of mats) draws.push(mat.passage(scene, cam, nearby));
  });
  return () => draws.forEach((draw) => draw());
}
