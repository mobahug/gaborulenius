import { type PerspectiveCamera, type Scene, Vector3 } from "three";
import { clamp, mix, smooth } from "../lib/math";
import type { Environment, Update } from "./core";
import type { Resources } from "./resources";
import type { Swimmers } from "./avoidance";
import { interest, approach } from "./observe";
import { articulated, riggedAnimals, type Responses } from "./rig";
import { podRoute } from "./pod-route";

function surge(t: number, phase: number) {
  return (
    0.318 * Math.sin(t * 0.853 + phase) + 0.167 * Math.sin(t * 1.637 + phase)
  );
}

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
    others,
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
      const adultPhase = phase - 1.84;
      const stroke = articulated(skeleton, swim, [
        "Lumbar",
        "TailA",
        "TailB",
        "TailC",
        "Peduncle",
        "Flukes",
      ]);
      let watch = 0,
        last = 0;
      animal.scale.setScalar(length);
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
        // The calf catches up in a few strokes, then holds the adult's
        // flank. In this position it shares the adult's surges and can
        // glide for longer without losing ground.
        const tuck = calf
          ? smooth(-0.543, 0.726, Math.cos(0.421 * t + 3.031 + pod * 0.421))
          : 0;
        const trail = mix(delay, 0.539, tuck);
        const drive = mix(surge(t, phase), surge(t, adultPhase), tuck);
        const distance =
          t * speed - trail + drive - 0.62 * listen + 0.432 * catchUp;
        const bend = curve.sample(distance, animal.position, heading);
        const pitch = 0.911 * t + phase;
        const bob = 0.174 * mix(Math.sin(pitch), Math.sin(pitch - 1.84), tuck);
        const side = calf
          ? -0.97 + 0.144 * tuck + 0.052 * Math.sin(pitch)
          : scout
            ? -0.37
            : 0;
        animal.position.x += heading.z * side;
        animal.position.z -= heading.x * side;
        animal.position.y += lift + bob - (pod ? 0.248 : 0.056) * tuck;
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
        heading.y +=
          0.0571 * mix(Math.cos(pitch), Math.cos(pitch - 1.84), tuck);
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
        // Release the flukes into a glide while the spine continues to
        // bend through turns. A call prompts a new catch-up stroke.
        // An adult rests its flukes while the surge in its speed dies away.
        const glide = calf
          ? tuck * smooth(-0.51, 0.569, Math.cos(1.812 * t + phase))
          : 0.84 * smooth(0.22, 0.81, Math.sin(t * 0.853 + phase));
        // The next stroke starts as soon as it notices a call.
        const alert = smooth(0, 0.28, age) * (1 - smooth(0.79, 2.52, age));
        const coast = glide * (1 - Math.max(alert, catchUp));
        const joints = stroke(
          distance * (calf ? 0.408 : 0.325) + phase + 0.162 * catchUp,
        );
        for (const { bone, bind } of joints) {
          if (coast > 0) bone.quaternion.slerp(bind, 0.896 * coast);
          if (bone.name !== "Flukes") bone.rotateZ(-0.243 * bend);
        }
      });
    },
  );
  return (f) => members.forEach((move) => move(f));
}
