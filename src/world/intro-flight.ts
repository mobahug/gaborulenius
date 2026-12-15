import {
  Matrix4,
  Quaternion,
  Vector3,
  type Color,
  type PerspectiveCamera,
} from "three";
import { mix, smooth } from "../lib/math";
import type { Guide } from "../scene/timeline";
import { lipHeading, lipSlope } from "./flowers";

export const approachTime = 2.152;

// Continue the insect on the letter in the existing instanced wing batch.
// Start in the title's coordinate system and end in the flower's, so the
// walker is free to move the moment the loading screen clears.
export function introFlight(camera: PerspectiveCamera) {
  const origin = new Vector3(),
    target = new Vector3(),
    position = new Vector3();
  const right = new Vector3(),
    up = new Vector3(),
    front = new Vector3();
  const from = new Quaternion(),
    to = new Quaternion(),
    attitude = new Quaternion();
  const turn = new Quaternion(),
    size = new Vector3();
  const wing = new Vector3(0, 1, 0),
    dorsal = new Vector3(0, 0, 1);
  return (
    age: number,
    guide: Guide,
    flower: Vector3,
    width: number,
    pose: Matrix4,
    stroke: Color,
  ) => {
    const u = age / approachTime;
    const beat = age * 30.47 + 1.153 * Math.sin(age * 3.719);
    const effort =
      smooth(0, 0.139, age) *
      (1 - smooth(approachTime - 0.36, approachTime, age));
    const air = Math.sin(Math.PI * u);
    const settle = smooth(0.163, 1, u);
    const handoff = smooth(0.038, 0.739, u);
    const focal = camera.projectionMatrix.elements[5];
    const depth = 2.11;
    const initialWidth = (guide.span * depth) / focal;
    const aspect = camera.aspect;
    // Lift off clear of the line of text, bank into the clearing, then
    // turn into the orchid and brake with the wings above the body.
    const x = guide.x - 0.11 * Math.sin(6.28 * u) * air;
    const y = guide.y + 0.24 * Math.sin(4.52 * u) * air;
    origin.set((x * depth * aspect) / focal, (y * depth) / focal, -depth);
    target.copy(flower).applyMatrix4(camera.matrixWorldInverse);
    const visibleDepth = Math.max(1.23, -target.z);
    // If a fast scroll overtakes the bloom, peel out towards its bank.
    // Keep the wings in front of the lens until they have cleared the view.
    const passed = 1 - smooth(1.157, 1.81, -target.z);
    const screen = (visibleDepth * aspect) / focal;
    const bound = mix(1.71, 1.44, passed);
    target.x = mix(Math.min(target.x, screen * bound), screen * bound, passed);
    target.y = mix(target.y, 0.164 + u * 0.631, passed);
    target.z = -visibleDepth;
    position.lerpVectors(origin, target, settle);
    position.y +=
      air * (0.217 + 0.091 * Math.sin(age * 5.439)) -
      0.015 * effort * Math.cos(beat);
    position.x += Math.min(0.287, 0.69 * aspect) * air * Math.sin(age * 3.72);
    position.z += air * (0.265 + 0.093 * Math.sin(age * 5.62));
    position.applyMatrix4(camera.matrixWorld);
    const heading = lipHeading(flower.x);
    front.set(-Math.sin(heading), 0, -Math.cos(heading));
    up.copy(front).multiplyScalar(-Math.sin(lipSlope)).setY(Math.cos(lipSlope));
    right.crossVectors(front, up).normalize();
    front.crossVectors(up, right);
    position.addScaledVector(up, 0.069 * width * smooth(0.774, 1, u));
    to.setFromRotationMatrix(pose.makeBasis(right, front, up));
    from
      .copy(camera.quaternion)
      .multiply(turn.setFromAxisAngle(dorsal, guide.roll));
    attitude
      .slerpQuaternions(from, to, handoff)
      .multiply(
        turn.setFromAxisAngle(
          wing,
          air * (0.857 * Math.sin(4.11 * age) + 0.248),
        ),
      )
      .multiply(
        turn.setFromAxisAngle(
          dorsal,
          air * (0.583 * Math.cos(5.065 * age) - 0.314),
        ),
      );
    pose.compose(
      position,
      attitude,
      size.setScalar(mix(initialWidth, width, smooth(0, 0.742, u))),
    );
    const fold = mix(guide.fold, 1.143, smooth(0.806, 1, u));
    stroke.setRGB(
      mix(
        fold,
        0.391 + 0.916 * Math.sin(beat) - 0.071 * Math.cos(2 * beat),
        effort,
      ),
      effort * Math.cos(beat),
      0,
    );
  };
}
