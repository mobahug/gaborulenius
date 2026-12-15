import { Color, Euler, Vector3 } from "three";
import { random } from "../lib/math";

import type { leaves } from "./leaves";
import type { Branches } from "./mesh";

// A broad landing lip slopes away from the throat and faces the clearing.
// The centreline of the petal is level at a pitch of 1.48 radians.
export const lipSlope = 0.506;
export const lipHeading = (x: number) => -Math.sign(x) * 0.225;

export function epiphytes(
  set: ReturnType<typeof leaves>,
  branches: Branches,
  seed: number,
) {
  const rand = random(seed),
    stalk = new Color(0.471, 0.882, 0.361);
  const blade = set.locate("spear"),
    petals = set.locate("petal");
  const point = (x: number, y: number, z: number) => new Vector3(x, y, z);

  function rosette(p: Vector3, w: number, bloom = false) {
    for (let i = 0; i < 20; i++) {
      const depth = i / 19;
      const len = w * (1.12 - 0.624 * depth) * (0.76 + 0.383 * rand());
      const a = i * 2.3999 + rand() * 0.176;
      const lift = 0.923 - 1.355 * depth;
      const r = bloom && depth > 0.56 ? 1.194 : 0.336 + 0.123 * rand();
      const g =
        bloom && depth > 0.56 ? 0.063 + 0.288 * depth : 0.69 + 0.32 * rand();
      blade.put(
        p.x,
        p.y,
        p.z,
        len * 0.226,
        len,
        len * 0.681,
        a,
        0.11 * Math.cos(a * 2.4),
        lift,
        r,
        g,
        0.271,
      );
    }
    if (!bloom) return;
    for (let i = 0; i < 7; i++) {
      const a = i * 2.399,
        dist = w * (0.061 + 0.071 * rand());
      petals.put(
        p.x + dist * Math.cos(a),
        p.y + w * 0.34,
        p.z + dist * Math.sin(a),
        w * 0.072,
        w * 0.23,
        w * 0.153,
        a,
        0.287 * Math.cos(a),
        0.247,
        1,
        0.839,
        0.144,
      );
    }
  }

  function orchid(
    p: Vector3,
    size: number,
    angle: number,
    hue: number,
    landing: boolean,
  ) {
    const sway = 0.276 * Math.sin(13.71 * p.x);
    const back = 1 + rand() * 0.13;
    const lip = point(
      0.32 * size * Math.sin(angle),
      0,
      0.021 + 0.014 * Math.cos(angle),
    );
    for (let i = 0; i < 5; i++) {
      const large = i === 1 || i === 4;
      const len =
        (large ? 1.028 : 0.917) * size * (1 + 0.103 * Math.sin(i + angle));
      const a = i * Math.PI * 0.4 + sway;
      const v = large ? 1.253 : 0.727;
      petals.put(
        p.x,
        p.y,
        p.z,
        v * len,
        len,
        len,
        angle,
        a,
        0.2 + (large ? 0.102 : -0.382),
        1.164,
        hue * (large ? 1.06 : 0.746),
        back * (large ? 0.746 : 0.559),
      );
    }
    // A spotted lip folds toward the light, with a bright orange throat.
    petals.put(
      p.x + lip.x * 0.46,
      p.y,
      p.z + lip.z * 0.46,
      size * 0.74,
      size * 0.674,
      size * 0.844,
      angle,
      sway + Math.PI,
      0.957,
      1.173,
      0.177,
      0.418,
    );
    // A broad orchid lip supports the butterfly’s stance. Match the tilt
    // to the curve of the petal where the feet touch, near 40% of its length.
    const width = landing ? Math.max(0.052, size * 0.62) : size * 0.429;
    const length = landing ? Math.max(0.046, size * 0.54) : size * 0.4;
    const cup = size * (landing ? 0.24 : 0.597);
    const tilt = landing ? 1.48 + lipSlope : 1.238;
    const roll = landing ? sway * 0.15 : sway;
    if (landing) lip.z += 0.009;

    petals.put(
      p.x + lip.x,
      p.y,
      p.z + lip.z,
      width,
      length,
      cup,
      angle,
      roll,
      tilt,
      1.23,
      0.741,
      0.142,
    );
    // The nectar lies part way along the folded yellow lip. Use the same
    // local frame and dimensions as its instanced petal.
    return new Vector3(0, 0.4 * length, 0.19 * cup)
      .applyEuler(new Euler(tilt, angle, roll, "YXZ"))
      .add(p)
      .add(lip);
  }

  function spray(
    start: Vector3,
    w: number,
    side: number,
    count = 6,
    hue = 0.768,
    rise = 0,
    extension = 0,
  ) {
    const centers: Vector3[] = [];
    rosette(start, w * 0.79);
    const points = [start],
      radii = [w * 0.033];
    const tilt = side * (0.526 + 0.354 * rand() + extension);
    const size = w * 0.138;
    const [opening, spread] = rise
      ? [0.842, 0.114]
      : extension
        ? [0.918, 0.193]
        : [-0.658, 0.364];
    for (let j = 1; j <= count + 3; j++) {
      const k = j / (count + 3);
      const p = point(
        start.x + tilt * w * k * k,
        start.y + w * (1.95 * k - 1.114 * k * k) + rise * Math.min(1, k * 1.98),
        // Alternate the feeding stations in depth, leaving a clear
        // approach to each open lip past the next pair of petals.
        start.z +
          w *
            (k * 0.319 +
              0.067 * Math.sin(k * 5) +
              (rise ? 0.71 * (1 - k) * Math.min(1, 2 * k) : 0)),
      );
      points.push(p);
      radii.push(w * (0.019 - 0.011 * k));
      if (j < 4) continue;
      const facing = (j % 2 ? 1 : -1) * (rise ? side : 1);
      // Leave space for open wings above the landing lip. The end bud
      // sits one flower depth forward of the adjacent pair of petals.
      const perch = !rise && j === count + (extension ? 3 : 2);
      const bud = p
        .clone()
        .add(
          point(
            facing * size * 0.548,
            facing * size * 0.61,
            size * (0.21 + rand() * 0.566 + (perch ? 0.512 : 0)),
          ),
        );
      branches.tube([p, bud], [0.01 * w, 0.008 * w], 4, stalk, 1.692, 2);
      centers.push(
        orchid(
          bud,
          size * (0.86 + 0.234 * rand()),
          perch ? lipHeading(bud.x) : opening * side + spread * facing,
          hue,
          !rise,
        ),
      );
    }
    branches.tube(points, radii, 5, stalk, 1.29, 2);
    return centers;
  }
  return { rosette, spray };
}
