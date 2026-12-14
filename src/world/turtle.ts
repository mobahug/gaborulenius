import { Vector3, type PerspectiveCamera, type Scene } from "three";
import { mod, smooth } from "../lib/math";
import type { Environment, Update } from "./core";
import type { Resources } from "./resources";
import type { Swimmers } from "./avoidance";
import { approach, interest } from "./observe";
import {
  articulated,
  riggedAnimals,
  type Responses,
  type SwimmingRig,
} from "./rig";
import { swimRoute } from "./swim-route";

// Match the two downstrokes of the Blender action. Each pull adds a
// little distance, then the turtle coasts until its next catch.
function propel(t: number) {
  const phase = mod(t, 8);
  const pulls =
    0.947 * smooth(1.33, 2.95, phase) + 0.81 * smooth(3.88, 5.51, phase);
  return t + pulls - (1.757 * phase) / 8;
}

export function turtle(
  scene: Scene,
  res: Pick<Resources, "rig">,
  env: Environment,
  eye: PerspectiveCamera,
  others: Swimmers,
  responses: Responses,
): Update {
  const route = swimRoute(
    [
      [-1.363, -3.951, -13.29],
      [0.293, -4.107, -13.614],
      [1.357, -3.774, -15.08],
      [1.183, -3.328, -17.173],
      [-0.295, -2.974, -18.151],
      [-2.119, -3.168, -17.721],
      [-2.763, -3.491, -15.882],
      [-2.594, -3.51, -14.142],
    ],
    0.39,
  );
  const forward = new Vector3(),
    toEye = new Vector3();
  let swimmer:
      | {
          animal: SwimmingRig["animal"];
          stroke: ReturnType<typeof articulated>;
        }
      | undefined,
    last = 0,
    attention = 0,
    answered = -10;
  riggedAnimals(scene, res, env, others, "turtle", 1, (rig) => {
    const stroke = articulated(rig.skeleton, rig.swim, [
      "Neck",
      "Head",
      "RudderL",
      "RudderR",
    ]);
    swimmer = { animal: rig.animal, stroke };
    rig.animal.scale.setScalar(1.512);
    responses.set(rig.animal, (f) => {
      if (f.time - answered < 4.2) return;
      answered = f.time;
      f.sound?.("bubbles", f.hitX ?? 0);
      return rig.outlet;
    });
  });
  return (f) => {
    if (!swimmer) return;
    const { animal, stroke } = swimmer;
    animal.visible = f.p < 3.96;
    if (!animal.visible) return;
    const t = f.time;
    const age = t - answered;
    const turn = smooth(0, 1.15, age) * (1 - smooth(1.39, 4.2, age));
    const clock =
      t - 1.26 + 0.198 * Math.sin(t * 0.743) - 0.119 * Math.sin(t * 0.419);
    const bend = route.sample(
      ((propel(clock) + 1.26) * route.length) / 22.714,
      animal.position,
      forward,
    );
    const portrait = 1 - smooth(0.53, 1.171, eye.aspect);
    animal.position.x += 0.918 * portrait;
    animal.position.y += 0.679 * portrait;
    animal.position.z -= 0.634 * portrait;
    attention = approach(
      attention,
      interest(eye, f, animal.position, 0.209),
      t - last,
      3.43,
    );
    last = t;
    toEye.subVectors(eye.position, animal.position).normalize();
    const side = Math.tanh(3.41 * (forward.z * toEye.x - forward.x * toEye.z));
    const inspect = 0.199 * attention + 0.328 * turn;
    animal.position.addScaledVector(toEye, 0.469 * inspect);
    animal.position.y += 0.16 * turn;
    forward.addScaledVector(toEye, inspect).normalize();
    animal.rotation.set(
      -Math.asin(forward.y) + 0.066 + 0.038 * Math.cos(Math.PI * 0.5 * clock),
      Math.atan2(forward.x, forward.z),
      -1.3 * bend +
        0.051 * Math.sin(0.851 * t) -
        side * (0.357 * turn + 0.144 * attention),
      "YXZ",
    );
    // The head inspects the diver first. The rear flippers then steer
    // through the bank without twisting the shell or stopping the pulls.
    const look = smooth(0, 0.381, age) * (1 - smooth(0.821, 2.978, age));
    const gaze = side * (0.258 * look + 0.148 * attention);
    const steer =
      Math.tanh(2.42 * bend) + side * (0.746 * turn + 0.298 * attention);
    const [neck, head, left, right] = stroke(clock);
    neck.bone.rotateZ(-0.407 * gaze - 0.039 * steer);
    head.bone.rotateZ(-0.704 * gaze);
    head.bone.rotateX(-0.201 * toEye.y * (look + 0.382 * attention));
    left.bone.rotateZ(-0.165 * steer).rotateY(0.134 * steer);
    right.bone.rotateZ(-0.165 * steer).rotateY(-0.134 * steer);
  };
}
