import { type PerspectiveCamera, type Scene, Vector3 } from "three";
import { clamp, smooth } from "../lib/math";
import type { Environment, Update } from "./core";
import type { Resources } from "./resources";
import type { Swimmers } from "./avoidance";
import { interest, approach } from "./observe";
import { riggedAnimals, type Responses } from "./rig";
import { podRoute } from "./pod-route";

export function dolphins(
  scene: Scene,
  res: Pick<Resources, "rig">,
  env: Environment,
  eye: PerspectiveCamera,
  others: Swimmers,
  responses: Responses,
): Update {
  const routes = [podRoute(false), podRoute(true)];
  const members: Update[] = [];
  const heading = new Vector3(),
    toEye = new Vector3();
  const calls = [-12, -12],
    speaker = [-1, -1];
  // Let the last responding pod member finish its return to the route
  // before accepting another turn. Resetting mid-curve jumps the tail.
  const replyLag = 0.653,
    returnTime = 4.23;

  riggedAnimals(
    scene,
    res,
    env,
    "dolphin",
    5,
    ({ animal, skeleton, swim, outlet }, index) => {
      const pod = index < 3 ? 0 : 1,
        local = pod ? index - 3 : index;
      const curve = routes[pod];
      const calf = local === 1,
        scout = local === 2;
      const length = calf ? 1.755 : scout ? 2.387 : 2.72;
      const period = pod ? 15.94 : 17.498;
      const speed = curve.length / period;
      const delay = calf ? 1.72 : scout ? -8.97 : 0;
      const lift = calf ? 0.861 : scout ? -0.363 : 0;
      const phase = 1.84 * index + 0.128;
      const joints = ["Lumbar", "TailA", "TailB", "TailC", "Peduncle"].map(
        (name) => skeleton.getObjectByName(name)!,
      );
      let watch = 0,
        last = 0,
        previousBend = 0;
      animal.scale.setScalar(length);
      others.add(animal, 1, 0.119);
      responses.set(animal, (f) => {
        if (f.time - calls[pod] < returnTime + replyLag) return;
        calls[pod] = f.time;
        speaker[pod] = index;
        f.sound?.("dolphin", f.hitX ?? 0);
        return outlet;
      });

      members.push((f) => {
        // Two independent families keep swimming while the visitor stops,
        // reverses direction, or looks to the side. Scrolling moves the eye.
        animal.visible = pod ? f.p > 4.73 && f.p < 5.74 : f.p < 4.488;
        if (!animal.visible) return;
        const dt = f.time - last;
        last = f.time;
        const t = f.time;
        const age =
          t -
          calls[pod] -
          (speaker[pod] === index ? 0 : calf ? 0.368 : replyLag);
        const listen = smooth(0, 0.69, age) * (1 - smooth(0.79, 2.52, age));
        const catchUp =
          smooth(0.74, 1.836, age) * (1 - smooth(1.84, returnTime, age));
        // Small variations in speed let the calf tuck in beside the adult.
        // A call is followed by a bank, then a short acceleration to rejoin.
        const distance =
          t * speed -
          delay +
          0.318 * Math.sin(t * 0.853 + phase) +
          0.167 * Math.sin(t * 1.637 + phase) -
          0.62 * listen +
          0.432 * catchUp;
        const bend = curve.sample(distance, animal.position, heading);
        const bob = 0.174 * Math.sin(0.911 * t + phase);
        const side = calf ? -0.97 : scout ? -0.37 : 0;
        animal.position.x += heading.z * side;
        animal.position.z -= heading.x * side;
        animal.position.y += lift + bob;
        watch = approach(
          watch,
          interest(eye, f, animal.position, 0.226),
          dt,
          3.54,
        );
        toEye.subVectors(eye.position, animal.position).normalize();
        const direction = Math.tanh(
          3 * (heading.z * toEye.x - heading.x * toEye.z),
        );
        const react = watch * 0.51 + listen;
        animal.position.addScaledVector(toEye, 0.383 * react);
        animal.position.y += 0.264 * listen;
        heading.y += 0.0571 * Math.cos(0.911 * t + phase);
        heading.addScaledVector(toEye, 0.238 * react).normalize();
        const roll =
          -clamp(bend * 1.72, -0.666, 0.666) +
          0.117 * Math.sin(0.743 * t + phase) +
          direction * (0.217 * watch + 0.753 * listen - 0.33 * catchUp);
        animal.rotation.set(
          -Math.asin(heading.y),
          Math.atan2(heading.x, heading.z),
          roll,
          "YXZ",
        );
        // The baked clip supplies vertical strokes. Flex the same articulated
        // tail laterally into the turn immediately after sampling the clip.
        for (const joint of joints) joint.rotateZ(0.243 * previousBend);
        swim(distance * (calf ? 0.408 : 0.325) + phase + 0.162 * catchUp);
        for (const joint of joints) joint.rotateZ(-0.243 * bend);
        previousBend = bend;
      });
    },
  );
  return (f) => members.forEach((move) => move(f));
}
