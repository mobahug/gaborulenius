import { type PerspectiveCamera, type Scene } from "three";
import { smooth, spline } from "../lib/math";
import type { Frame } from "../scene/timeline";
import type { Swimmers } from "./avoidance";
import type { Environment, Update } from "./core";
import { approach, interest } from "./observe";
import type { Resources } from "./resources";
import { riggedAnimals, type Responses, type SwimmingRig } from "./rig";

// Centre of the adult in metres. Leave room overhead for the smaller
// whale and the high upstroke of its flukes, including during a reply.
const whalePath = spline([
  [3.15, 32, -7.479, -48, -1.23],
  [3.55, 18, -7.327, -46.6, -1.248],
  [3.9, 8.94, -7.573, -42.33, -1.141],
  [4.1, 5.63, -7.508, -41.43, -1.329],
  [4.39, -2.61, -7.395, -39.43, -1.78],
  [4.8, -19, -7.912, -44, -2.36],
  [5.36, -28, -10.21, -63, -2.59],
]);
export function humpbacks(
  scene: Scene,
  res: Pick<Resources, "rig">,
  env: Environment,
  eye: PerspectiveCamera,
  others: Swimmers,
  responses: Responses,
): Update {
  const answered = [-10, -10];
  const pod: SwimmingRig[] = [];
  riggedAnimals(scene, res, env, others, "humpback", 2, (rig, i) => {
    const { animal, skeleton } = rig;
    skeleton.position.y = -2.08;
    pod.push(rig);
    responses.set(animal, (f) => {
      if (f.time - answered[i] < 4.7) return;
      answered[i] = f.time;
      f.sound?.(i ? "calf" : "whale", f.hitX ?? 0);
      return rig.outlet;
    });
  });
  let last = 0;
  const attention = [0, 0];
  return (f: Frame) => {
    if (!pod.length) return;
    const { p, time } = f;
    const dt = time - last;
    last = time;
    const [x, y, z, heading] = whalePath(p);
    const a = env.screen.value.x / env.screen.value.y;
    const slim = 1 - smooth(0.53, 1.34, a);
    const offset = slim * smooth(3.43, 3.98, p) * (1 - smooth(4.09, 4.51, p));
    for (let i = 0; i < 2; i++) {
      const { animal: m, swim } = pod[i];
      // Both bodies are beyond the visibility of the water until the
      // end of the coral shelf. Avoid skinning them during the crossing.
      m.visible = p > 3.04 && p < 5.77;
      if (!m.visible) continue;
      const t = time * 0.178 + 4.871 + i * 2.987;
      // Two strokes per six-second clip. Slow on recovery without ever
      // unwinding the animation as the diver swims back to the reef.
      const clock =
        time * (i ? 0.682 : 0.514) +
        (i ? 0.761 : 4.15) +
        0.152 * Math.sin(time * 0.687 + i * 1.92);
      const stroke = clock * ((2 * Math.PI) / 3) + 0.35;
      const viewpoint = x - (i ? 3.71 : 0) - offset * (i ? 4.92 : 6.065);
      const reach = z - i * 0.61 - offset * 3.59;
      m.position.set(
        viewpoint + Math.sin(t) * (1.193 - 0.533 * offset),
        y +
          Math.sin(t * 0.86 + i) * 0.391 +
          i * 4.427 -
          0.14 * Math.cos(stroke) +
          offset * 0.181,
        reach + Math.cos(t) * 0.91,
      );
      attention[i] = approach(
        attention[i],
        interest(eye, f, m.position, i ? 0.249 : 0.348),
        dt,
        1.91,
      );
      const since = time - answered[i];
      const roll = smooth(0, 1.15, since) * (1 - smooth(1.15, 4.7, since));
      // A call from one whale leads the other to bank in, a little later.
      const replyTime = time - answered[1 - i] - (i ? 0.692 : 1.381);
      const answer =
        smooth(0, 1.623, replyTime) * (1 - smooth(1.624, 5.421, replyTime));
      const turn = attention[i] + 0.67 * roll + answer * 0.382;
      m.position.y += turn * 0.371 - (i ? 0.58 : -0.17) * answer;
      m.position.x += (i ? 0.882 : -0.252) * answer;
      m.scale.setScalar(((i ? 6.79 : 13.74) * (1 - 0.163 * offset)) / 14);
      m.rotation.set(
        -0.002 + 0.062 * Math.cos(stroke * 0.83) - 0.052 * turn,
        heading + 0.215 * Math.cos(t) + 0.116 * i + 0.238 * turn,
        0.197 * Math.sin(t * 0.74) +
          0.06 * Math.sin(stroke * 0.6) -
          0.16 * turn -
          0.157 * roll +
          0.16 * answer,
        "YXZ",
      );
      // Only rotation keys are baked into the GLB. The two whales follow
      // independent world paths, with the calf taking quicker strokes.
      swim(clock);
    }
  };
}
