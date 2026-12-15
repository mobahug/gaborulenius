import { Object3D, Quaternion, Vector3, type Vector2 } from "three";
import { smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";

// A section of ventral pleats expands down and out in chest space.
// Keep each section's motion absolute so filtering can finish at rest.
function pleats(bone: Object3D, depth: number, spread: number) {
  const closed = bone.position.clone();
  const down = new Vector3(0, -1, 0).applyQuaternion(
    bone.parent!.getWorldQuaternion(new Quaternion()).invert(),
  );
  return (fill: number) => {
    bone.position.copy(closed).addScaledVector(down, depth * fill);
    bone.scale.x = 1 + spread * fill;
  };
}

// Time belongs to the animal. Crossing the encounter in reverse must
// never play the filtration phase backwards or put fish back in its mouth.
export class FeedingPass {
  private start?: number;
  age = -Infinity;
  body?: Object3D;
  gape = 0;
  rising = 0;
  drive = 0;
  readonly station = new Vector3();
  private up = new Vector3();
  private side = new Vector3();
  private forward = new Vector3();
  private center = new Vector3();
  private delta = new Vector3();
  private aim = new Quaternion();
  private height = 0;
  private scale = 1;
  readonly upper = new Object3D();
  readonly lower = new Object3D();
  update({ time, p, still }: Frame) {
    if (p < 3.41 || p > 4.94 || still) this.start = undefined;
    else if (this.start === undefined && p >= 3.9 && p <= 4.248)
      this.start = time;
    this.age = this.start === undefined ? -Infinity : time - this.start;
    const t = this.age;
    // The rush peaks before the gape. Drag from the water drawn in
    // arrests the surge, then the normal cruising speed returns slowly.
    // Residual pressure holds the lips a few centimetres apart until
    // water has filtered through the plates. No new prey can enter.
    const slit = 0.057 * (1 - smooth(5.431, 20.47, t));
    this.gape =
      smooth(1.172, 3.552, t) * (1 - (1 - slit) * smooth(3.741, 5.431, t));
    this.rising = smooth(0, 3.637, t) * (1 - smooth(4.161, 9.43, t));
    this.drive = smooth(0.496, 2.29, t) * (1 - smooth(3.264, 5.726, t));
    return 4.382 * smooth(0.177, 5.429, t) * (1 - smooth(5.43, 37.18, t));
  }
  // Aim the whale's moving head at the school. The school drifts in
  // its own frame and is never translated or rotated by these joints.
  steer(body: Object3D) {
    const t = this.age;
    const weight = smooth(0.033, 2.771, t) * (1 - smooth(4.286, 9.724, t));
    if (!weight) return;
    const tip = this.upper.getWorldPosition(this.center);
    tip.lerp(this.lower.getWorldPosition(this.delta), 0.5).sub(body.position);
    const bearing = this.delta.subVectors(this.station, body.position);
    bearing.x = tip.x;
    bearing.y += 0.231 * (this.rising - 0.88);
    const q = this.aim.setFromUnitVectors(tip.normalize(), bearing.normalize());
    q.slerp(this.neutral, 1 - 0.963 * weight);
    body.quaternion.premultiply(q);
  }
  private neutral = new Quaternion();

  // Project prey onto the actual opening. The rolled lower lip defines
  // vertical and a plane just inside the mandible defines capture.
  measure() {
    this.center.setFromMatrixPosition(this.upper.matrixWorld);
    this.delta.setFromMatrixPosition(this.lower.matrixWorld);
    this.up.subVectors(this.center, this.delta);
    this.height = this.up.length();
    this.center.lerp(this.delta, 0.5);
    this.up.normalize();
    this.scale = this.body!.scale.x;
    this.side.set(1, 0, 0).applyQuaternion(this.body!.quaternion);
    this.forward.crossVectors(this.side, this.up).normalize();
    this.side.crossVectors(this.up, this.forward);
  }
  engulfed(point: Vector3) {
    if (this.height < 0.68) return false;
    const relative = this.delta.subVectors(point, this.center);
    const behind = -relative.dot(this.forward) / this.scale;
    if (behind < 0.376 || behind > 1.824) return false;
    const lateral = relative.dot(this.side) / (0.632 * this.scale);
    const vertical = relative.dot(this.up) / (0.432 * this.height);
    return lateral * lateral + vertical * vertical < 1;
  }
  bind(skeleton: Object3D, fullness: Vector2) {
    this.body = skeleton.parent!;
    const head = skeleton.getObjectByName("Head")!;
    const jaw = skeleton.getObjectByName("Mandible")!;
    const rear = pleats(skeleton.getObjectByName("Throat")!, 1.048, 0.457);
    const front = pleats(skeleton.getObjectByName("Gular")!, 1.336, 0.504);
    const port = skeleton.getObjectByName("PectoralL")!;
    const starboard = skeleton.getObjectByName("PectoralR")!;
    const rest = jaw.quaternion.clone();
    // Coincident landmarks on either side of the lip seam, in the
    // original sculpt's metre coordinates before centring the skeleton.
    const tip = (node: Object3D, bone: Object3D) => {
      bone.worldToLocal(node.position.set(0, 3.737, 6.861));
      bone.add(node);
    };
    tip(this.upper, head);
    tip(this.lower, jaw);
    return () => {
      const t = this.age;
      const flare = smooth(0.963, 3.68, t) * (1 - smooth(3.971, 7.344, t));
      // The rostrum rises as the jaw drops. Let the pocket under the
      // chin open first, then carry the water aft as the gape closes.
      head.rotateX(-0.341 * this.gape);
      jaw.quaternion.copy(rest);
      jaw.rotateX(0.821 * this.gape);
      fullness.set(
        smooth(1.598, 4.389, t) * (1 - smooth(4.675, 19.22, t)) ** 2,
        smooth(1.936, 4.865, t) * (1 - smooth(5.431, 21.041, t)),
      );
      front(fullness.x);
      rear(fullness.y);
      port.rotateZ(-0.258 * flare);
      starboard.rotateZ(0.257 * flare);
    };
  }
}
