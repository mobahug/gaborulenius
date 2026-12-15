import { type PerspectiveCamera, type Scene } from "three";
import { FeedingPass } from "./feeding";
import { smooth, spline } from "../lib/math";
import type { Frame } from "../scene/timeline";
import type { Swimmers } from "./avoidance";
import type { Environment, Update } from "./core";
import { approach, interest } from "./observe";
import type { Resources } from "./resources";
import {
  articulated,
  riggedAnimals,
  type Responses,
  type SwimmingRig,
} from "./rig";

// The first sound precedes the turn. Use a longer response for the
// adult, and let the delayed bend travel from its head towards the stock.
const responseTime = [8.63, 6.472];
function bank(age: number, calf: number) {
  const peak = calf ? 2.287 : 3.162;
  return smooth(0.117, peak, age) * (1 - smooth(peak, responseTime[calf], age));
}

// Centre of the adult in metres. Leave room overhead for the smaller
// whale and the high upstroke of its flukes, including during a reply.
// In front of Experience, hold the pair to the right as the camera
// draws alongside. Begin crossing once the text has faded.
const whalePath = spline([
  [3.15, 32, -7.479, -48, -1.23],
  [3.55, 18, -7.327, -46.6, -1.248],
  [3.9, 10.316, -7.41, -38.42, -1.244],
  [4, 8.895, -7.409, -37.612, -1.309],
  [4.097, 8.76, -7.774, -37.545, -1.379],
  [4.179, 8.549, -8.188, -37.68, -1.445],
  [4.39, -1.42, -8.347, -39.43, -1.78],
  [4.8, -19, -8.454, -44, -2.36],
  [5.36, -28, -10.21, -63, -2.59],
]);
export function humpbacks(
  scene: Scene,
  res: Pick<Resources, "rig">,
  env: Environment,
  eye: PerspectiveCamera,
  others: Swimmers,
  responses: Responses,
  feeding = new FeedingPass(),
): Update {
  const answered = [-Infinity, -Infinity];
  let filter: () => void;
  const pod: (SwimmingRig & { pose: ReturnType<typeof articulated> })[] = [];
  riggedAnimals(scene, res, env, others, "humpback", 2, (rig, i) => {
    const { animal, skeleton } = rig;
    if (!i)
      filter = feeding.bind(skeleton, rig.material.uniforms.fullness.value);
    skeleton.position.y = -2.08;
    const pose = articulated(skeleton, rig.swim, [
      "Head",
      "Lumbar",
      "TailA",
      "TailB",
      "Peduncle",
      "PectoralL",
      "PectoralR",
    ]);
    pod.push({ ...rig, pose });
    responses.set(animal, (f) => {
      if (f.time - answered[i] < responseTime[i]) return;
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
    const surge = feeding.update(f);
    const [x, y, z, heading] = whalePath(p);
    const a = env.screen.value.x / env.screen.value.y;
    const slim = 1 - smooth(0.53, 1.34, a);
    const offset = slim * smooth(3.43, 3.98, p) * (1 - smooth(4.09, 4.51, p));
    const focus = smooth(3.488, 3.913, p) * (1 - smooth(4.119, 4.427, p));
    const stride = 1 - 0.23 * offset;
    // The calf travels on the far side of the school. Once the adult
    // starts filtering, it cuts diagonally back to the shoulder. Keep
    // the approach continuous on either side of the encounter.
    const trailing = f.still
      ? 0
      : smooth(3.41, 3.891, p) *
        (1 - smooth(4.49, 4.94, p)) *
        (1 - smooth(4.36, 16.85, feeding.age));
    // The camera is following the pair. Share its change of framing
    // with the water column, independently of their swimming motion.
    feeding.station.set(
      x - 6.144 - 3.943 * offset - 2.99 * (1 - focus) * stride,
      y + 2.214 - 0.17 * offset,
      z + 1.489 - 3.617 * offset + 1.812 * focus * stride,
    );
    for (let i = 0; i < 2; i++) {
      const { animal: m, pose } = pod[i];
      // Both bodies are beyond the visibility of the water until the
      // end of the coral shelf. Avoid skinning them during the crossing.
      m.visible = p > 3.04 && p < 5.77;
      if (!m.visible) continue;
      const t = i ? time * 0.247 + 1.732 : time * 0.178 + 4.871;
      // Two strokes per six-second clip. Slow on recovery without ever
      // unwinding the animation as the diver swims back to the reef.
      const since = time - answered[i];
      const roll = bank(since, i);
      const clock =
        time * (i ? 0.782 : 0.514) +
        (i ? 0.761 : 4.15) +
        (i
          ? 0.179 * Math.sin(time * 0.984 + 1.92)
          : 0.152 * Math.sin(time * 0.687)) -
        (i ? 0.127 : 0.213) * roll;
      const stroke = clock * ((2 * Math.PI) / 3) + 0.35;
      const coast = i
        ? smooth(
            0.465,
            0.873,
            Math.sin(0.481 * time + 1.404) + 0.193 * Math.sin(0.82 * time),
          ) *
          (1 - roll)
        : 0;
      const dip = i ? smooth(-0.233, 0.97, Math.cos(0.376 * time + 0.522)) : 0;
      const seek = i ? 0 : feeding.drive;
      const viewpoint =
        x - (i ? 2.965 - 7.203 * trailing : 0) - offset * (i ? 5.072 : 4.964);
      const reach = z - i * (1.512 + 7.315 * trailing) - offset * 3.316;
      m.position.set(
        viewpoint +
          Math.sin(t) *
            ((i ? 0.928 : 0.957) - 0.533 * offset) *
            (1 - 0.68 * seek),
        y +
          Math.sin(t * 0.86 + i) * 0.391 +
          i * (4.21 + 0.14 * trailing) -
          0.728 * dip -
          0.14 * Math.cos(stroke) +
          offset * 0.181,
        reach + Math.cos(t) * (i ? 1.26 : 0.637) - 0.518 * coast,
      );
      attention[i] = approach(
        attention[i],
        interest(eye, f, m.position, i ? 0.249 : 0.348),
        dt,
        i ? 1.286 : 0.816,
      );
      // The other whale banks towards the call after hearing it.
      const replyTime = time - answered[1 - i] - (i ? 0.914 : 1.591);
      const answer = bank(replyTime, i);
      const turn = 0.569 * attention[i] + 0.591 * roll + answer * 0.381;
      m.position.y += turn * 0.371 - (i ? 0.58 : -0.17) * answer;
      m.position.x += (i ? 0.882 : -0.252) * answer;
      m.scale.setScalar(((i ? 6.79 : 13.74) * (1 - 0.163 * offset)) / 14);
      m.rotation.set(
        -0.002 +
          (i ? 0.116 : 0.062) * Math.cos(stroke * 0.83) * (1 - 0.72 * coast) -
          0.052 * turn -
          0.079 * i * Math.sin(0.376 * time + 0.522),
        heading +
          (i ? 0.287 : 0.183) * Math.cos(t) +
          (0.091 - 0.123 * trailing) * i +
          (i ? 0.283 : 0.192) * turn,
        (i ? 0.316 : 0.197) * Math.sin(t * 0.74) +
          0.242 * dip +
          0.06 * Math.sin(stroke * 0.6) -
          0.16 * turn -
          0.114 * roll +
          0.16 * answer +
          0.107 * seek,
        "YXZ",
      );
      // Only rotation keys are baked into the GLB. The two whales follow
      // independent world paths, with the calf taking quicker strokes.
      if (!i) {
        // A diagonal run through the school lets the diver see both lips.
        m.position.x +=
          (2.99 * focus - 0.917 * surge - 0.856 * feeding.rising) * stride;
        m.position.y += 0.873 * feeding.rising - 0.532 * focus;
        m.position.z += (0.294 * surge - 0.69 * focus) * stride;
      }
      const joints = pose(clock);
      if (!i) filter();
      if (coast > 0)
        for (let k = 1; k <= 4; k++)
          joints[k].bone.quaternion.slerp(joints[k].bind, 0.913 * coast);
      if (i) {
        joints[5].bone.rotateZ(-0.244 * dip);
        joints[6].bone.rotateZ(0.161 * coast);
      }
      const lead = bank(since + (i ? 0.173 : 0.272), i);
      joints[0].bone.rotateZ(-0.067 * lead);
      for (let j = 1; j <= 4; j++) {
        const lag = bank(since - j * (i ? 0.163 : 0.294), i);
        const sweep = (roll - lag) * 0.051;
        joints[j].bone.rotateZ(sweep);
        if (!i)
          joints[j].bone.rotateX(0.061 * seek * Math.sin(stroke - 0.481 * j));
      }
      if (!i) feeding.steer(m);
    }
  };
}
