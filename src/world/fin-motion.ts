import { type Object3D, Quaternion, Vector3 } from "three";
import { smooth } from "../lib/math";

// Effective swept radius in rig coordinates, seconds of inertia,
// distance travelled by the water in one second of a cruising stroke.
const strokes = {
  humpback: { reach: 0.926, decay: 0.673, cruise: 0.746 },
  dolphin: { reach: 0.111, decay: 0.183, cruise: 3.26 },
  manta: { reach: 0.241, decay: 0.456, cruise: 0.858 },
  turtle: { reach: 0.152, decay: 0.249, cruise: 0.438 },
};
export type Fin = keyof typeof strokes;

export class FinMotion {
  readonly body: Object3D;
  readonly point: Vector3;
  readonly trail = new Vector3();
  readonly push = new Vector3();
  private local = new Vector3();
  private prior = new Vector3();
  private rotation = new Quaternion();
  private delta = new Vector3();
  private valid = false;
  private shape: (typeof strokes)[Fin];
  energy = 0;
  radius = 0;
  accumulator = 0;
  constructor(body: Object3D, point: Vector3, kind: Fin) {
    this.body = body;
    this.point = point;
    this.shape = strokes[kind];
  }
  sample(dt: number) {
    const { body, point, shape, local, prior, delta } = this;
    const scale = body.scale.x;
    this.radius = shape.reach * scale;
    local
      .subVectors(point, body.position)
      .applyQuaternion(this.rotation.copy(body.quaternion).invert())
      .divideScalar(scale);
    const continuous = this.valid && dt > 0 && dt <= 0.144;
    this.valid = body.visible;
    if (continuous && this.valid) {
      // Isolate motion of the joint from travel of the root. The camera
      // follows the whales even when the visitor scrolls in reverse.
      delta
        .subVectors(local, prior)
        .multiplyScalar(scale / dt)
        .applyQuaternion(body.quaternion);
      const power = smooth(0.018, 0.956 + 0.664 * this.radius, delta.length());
      const ease =
        1 - Math.exp(-dt / (power > this.energy ? 0.113 : shape.decay));
      this.energy += ease * (power - this.energy);
      this.push.lerp(delta.clampLength(0, 2.38), ease);
      this.trail.set(0, 0, -shape.cruise).applyQuaternion(body.quaternion);
    } else {
      this.energy = 0;
      this.accumulator = 0;
      this.push.setScalar(0);
    }
    prior.copy(local);
    return this.energy;
  }
}
