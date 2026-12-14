import { Curve, Vector3 } from "three";
import { mod } from "../lib/math";

// A periodic cubic B-spline keeps both heading and acceleration continuous
// across the last point. Arc length lets animals share a route in metres.
class SwimLoop extends Curve<Vector3> {
  constructor(private controls: Vector3[]) {
    super();
    this.arcLengthDivisions = 384;
  }
  getPoint(t: number, point = new Vector3()) {
    const points = this.controls,
      n = points.length;
    const k = mod(t) * n,
      i = Math.floor(k),
      u = k - i;
    const a = 1 - u;
    return point
      .copy(points[(i + n - 1) % n])
      .multiplyScalar((a * a * a) / 6)
      .addScaledVector(points[i], (4 - 6 * u * u + 3 * u * u * u) / 6)
      .addScaledVector(points[(i + 1) % n], (4 - 6 * a * a + 3 * a * a * a) / 6)
      .addScaledVector(points[(i + 2) % n], (u * u * u) / 6);
  }
}

// Measure bending over the animal's spine, in metres. Callers advance
// in world distance so changing the stroke cadence never skips a turn.
export function swimRoute(waypoints: number[][], halfSpan: number) {
  const curve = new SwimLoop(
    waypoints.map(([x, y, z]) => new Vector3(x, y, z)),
  );
  const length = curve.getLength(),
    behind = new Vector3(),
    ahead = new Vector3();
  const at = (s: number, v: Vector3) => curve.getPointAt(mod(s / length), v);
  return {
    length,
    sample(distance: number, position: Vector3, tangent: Vector3) {
      at(distance, position);
      at(distance - halfSpan, behind);
      at(distance + halfSpan, ahead);
      tangent.subVectors(ahead, behind).normalize();
      behind.subVectors(position, behind).normalize();
      ahead.sub(position).normalize();
      return Math.asin(behind.z * ahead.x - behind.x * ahead.z);
    },
  };
}
