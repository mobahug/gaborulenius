import {
  CatmullRomCurve3,
  Vector3,
  type PerspectiveCamera,
  type Group,
} from "three";
import { smooth } from "../lib/math";

function shortest(x: number) {
  return Math.atan2(Math.sin(x), Math.cos(x));
}

// The outbound route clears the flowers and the bridge. On the way
// back, turn in open air above the trail to approach the same side of
// the original branch. No part of the turn happens on planted feet.
function crossing(
  home: Vector3,
  far: Vector3,
  macaw: boolean,
  returning: boolean,
) {
  const at = (u: number, x: number, y: number, z: number) =>
    new Vector3().lerpVectors(home, far, u).add(new Vector3(x, y, z));
  const points = returning
    ? [
        far,
        at(1, -0.517, 0.634, -0.639),
        at(1, -0.232, 1.328, -1.844),
        at(1, 1.191, 1.606, -2.116),
        at(0.852, 1.719, 1.644, -0.651),
        at(0.547, 0.675, 1.418, 0.139),
        ...(macaw
          ? [
              at(0.183, -0.621, 1.609, 0.056),
              at(0, -0.994, 1.528, 0.911),
              at(0, 0.224, 1.263, 1.324),
              at(0, 0.847, 0.618, 0.68),
            ]
          : [
              at(0.397, 2.426, 1.622, -0.315),
              at(0, 1.669, 1.19, -2.131),
              at(0, 1.616, 0.716, -0.959),
              at(0, 0.834, 0.226, -0.339),
            ]),
        home,
      ]
    : macaw
      ? [
          home,
          at(0.093, -0.304, 0.388, 0.152),
          at(0.284, -0.587, 0.825, 0.247),
          at(0.534, -0.389, 0.939, 0.121),
          at(0.789, 0.122, 0.569, -0.027),
          at(0.917, 0.169, 0.217, 0.048),
          far,
        ]
      : [
          home,
          at(0.088, -0.299, 0.386, 0.699),
          at(0.297, -0.666, 0.817, 1.11),
          at(0.558, -0.371, 0.92, 0.748),
          at(0.774, 0.084, 0.625, -0.079),
          at(0.924, 0.149, 0.214, -0.161),
          far,
        ];
  const curve = new CatmullRomCurve3(points);
  curve.arcLengthDivisions = 120;
  return curve;
}

export function flightPath(macaw: boolean, far: Vector3) {
  const start = new Vector3(Infinity, 0, 0);
  const route: CatmullRomCurve3[] = [];
  const a = new Vector3(),
    b = new Vector3(),
    centre = new Vector3();
  const d1 = new Vector3(),
    d2 = new Vector3();
  return (
    pivot: Group,
    home: Vector3,
    returning: boolean,
    startYaw: number,
    endYaw: number,
    u: number,
    air: number,
    camera: PerspectiveCamera,
  ) => {
    if (start.distanceToSquared(home) > 1e-8) {
      start.copy(home);
      route[0] = crossing(start, far, macaw, false);
      route[1] = crossing(start, far, macaw, true);
    }
    const curve = route[Number(returning)];
    // A brisk push from the toes, acceleration to a glide, then a long
    // deceleration before contact. Arc length keeps the speed continuous
    // through the turns independently of control point spacing.
    const s =
      u -
      (returning ? 0.058 : 0.084) * Math.sin(2 * Math.PI * u) +
      0.232 * u * (1 - u);
    const v = returning ? 0.042 : 0.069;
    curve.getPointAt(s, centre);
    curve.getPointAt(Math.max(0, s - v), a);
    curve.getPointAt(Math.min(1, s + v), b);
    d1.subVectors(centre, a).normalize();
    d2.subVectors(b, centre).normalize();
    const turn = Math.atan2(
      d2.x * d1.z - d2.z * d1.x,
      d1.x * d2.x + d1.z * d2.z,
    );
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);
    const align = smooth(0, 0.105, u);
    const stop = smooth(0.786, 1, u);
    const travel = startYaw + align * shortest(yaw - startYaw);
    const bearing = travel + stop * shortest(endYaw - travel);
    const climb = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z));
    const bank =
      -(returning ? 0.674 : 0.491) *
      Math.tanh(turn * (returning ? 1.9 : 3.47)) *
      air;
    pivot.position.copy(centre);
    // Keep the crossing above anyone walking underneath, including
    // when they swipe through a whole section during a single stroke.
    const gap = Math.hypot(
      centre.z - camera.position.z,
      centre.x - camera.position.x,
    );
    const avoid = (1 - smooth(0.83, 2.573, gap)) * air;
    pivot.position.y +=
      avoid * Math.max(0, camera.position.y + 1.236 - centre.y);
    return { bearing, climb, bank };
  };
}
