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

// The return pass rises from deeper water into the sun. The shallow
// pass crosses the end of the coral shelf, then turns away from the reef.
export function podRoute(returning: boolean) {
  const waypoints = returning
    ? [
        [0.3, -2.65, -62.4],
        [-5.19, -1.62, -62.19],
        [-8.23, -2.63, -66.14],
        [-6.48, -3.87, -71.38],
        [-1.85, -6.41, -72.6],
        [4.62, -6.31, -71.89],
        [8.36, -5.7, -67.27],
        [5.49, -4.68, -62.71],
      ]
    : [
        [-0.46, -6.947, -23.28],
        [-4.71, -5.341, -23.59],
        [-8.35, -3.82, -26.84],
        [-6.15, -3.18, -31.44],
        [-1.09, -3.83, -32.58],
        [4.67, -4.74, -32.41],
        [8.04, -3.04, -28.79],
        [6.83, -3.98, -24.29],
        [3.32, -5.29, -22.94],
      ];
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
      // The centre of mass follows the curve. Use the chord through the
      // shoulders and lumbar spine to measure the local bend in radians.
      at(distance, position);
      at(distance - 0.879, behind);
      at(distance + 0.879, ahead);
      tangent.subVectors(ahead, behind).normalize();
      behind.subVectors(position, behind).normalize();
      ahead.sub(position).normalize();
      return Math.asin(behind.z * ahead.x - behind.x * ahead.z);
    },
  };
}
