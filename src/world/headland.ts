import { Vector3, type Material } from "three";
import { random, smooth } from "../lib/math";
import { ridge } from "./core";
import type { Garden } from "./hanging";
import type { vegetation } from "./plants";
import { Instances } from "./instances";
import { surface, surfaceSampler } from "./mesh";
import { lagoon, waterY } from "./route";

const sill = { x: -0.124, s: 54.32 };

// A continuous section, from one buried foot over the lintel to the other.
// The tube follows a steep, asymmetric vault. Keep a low breach over the
// middle so the falls can still be seen from the lagoon.
function vault() {
  return surface(78, 28, (u, v) => {
    const a = (u - 0.5) * Math.PI;
    const c = Math.cos(a),
      s = Math.sin(a);
    const b = v * 2 * Math.PI;
    const x = 4.12 * s;
    const y = -6.31 + 5.86 * c + 0.129 * Math.sin(x * 1.713);
    const z = 0.088 * x + 0.122 * Math.sin(1.71 * x);
    const h = Math.cos(b),
      front = Math.sin(b);
    const width = 0.656 + 0.951 * s * s + 0.294 * smooth(0.7, 2.4, -x);
    const fractured =
      ridge(5.18 * x + 1.79 * h, 2.33 * front + y * 1.42) - 0.46;
    const shelf =
      ridge(1.39 * x - 4.1 * h + 3.53 * y, 1.71 * front + 1.54 * x) - 0.51;
    const r = width * (1 + 0.497 * shelf + 0.479 * fractured);
    const radial = h * r + 0.067 * Math.sin(5.92 * x + 3.51 * front);
    const depth = 1.15 + 0.36 * s * s + 0.13 * Math.cos(3.43 * x);
    return [
      x + s * radial + 0.117 * shelf,
      y + c * radial + 0.119 * fractured,
      z + front * (depth + 0.55 * shelf + 0.414 * fractured),
      u,
      v,
    ];
  });
}

let arch: ReturnType<typeof vault> | undefined;
export function tidalArch(material: Material, submerged: boolean) {
  const opening = new Instances((arch ??= vault()), material);
  opening.put(
    sill.x + (submerged ? lagoon.x : 0),
    submerged ? 0 : waterY,
    -sill.s + (submerged ? lagoon.z : 0),
    1,
    1,
    1,
    0,
    0,
    0,
    0.87,
    0.932,
    0.79,
  );
  return opening;
}

// Water eats into the bottom of each stack. Above the notch, vertical
// flutes run across the beds of lighter limestone.
function stack() {
  return surface(51, 26, (u, v) => {
    const a = 2 * Math.PI * u;
    const c = Math.cos(a),
      s = Math.sin(a);
    const lift = smooth(0.064, 0.27, v);
    const cap = smooth(0.735, 1, v);
    const layers = ridge(3.43 * v + 1.79 * c, 12.19 * v + 0.673 * s) - 0.467;
    const flute = ridge(4.57 * c + 0.84 * v, 5.25 * s + 1.931 * v) - 0.451;
    const width =
      1.18 -
      0.543 * v -
      0.237 * Math.sin(lift * Math.PI) +
      0.109 * Math.sin(v * 13.53);
    const r = (width + flute * 0.721 + layers * 0.54) * (1 - 0.957 * cap);
    const x = c * r + 0.355 * v + 0.219 * Math.sin(v * 4.931);
    const y =
      v +
      (0.068 * layers + 0.031 * flute - 0.059 * c) *
        Math.min(1, 2.1 * v) *
        (1 - cap);
    return [x, y, s * r + 0.171 * v, u, v];
  });
}
let limestone: ReturnType<typeof stack> | undefined;
export function lookout(dusk: boolean) {
  return dusk
    ? { x: 4.052, s: 25.743, side: -1, yaw: Math.PI }
    : { x: -1.106, s: 55.083, side: 1, yaw: 0 };
}

// The visitor sees the same cleft and wind-bent crown from the opposite
// side on the way home. Both placements use the same metre scale.
export function headland(boulders: Instances[], garden: Garden, dusk: boolean) {
  const { x, s, side, yaw } = lookout(dusk);
  const stacks = new Instances((limestone ??= stack()), boulders[0].material);
  const rand = random(63018);
  const sample = surfaceSampler(rand);
  for (const [dx, dz, w, h, d, turn, roll] of [
    [-0.686, 0, 0.834, 3.073, 0.817, 0.167, 0.067],
    [0.749, -0.113, 0.45, 2.482, 0.549, 1.306, -0.156],
    [-1.238, -0.156, 0.623, 1.732, 0.642, 0.716, 0.137],
    [0.035, 0.448, 0.519, 1.153, 0.48, 1.811, 0.112],
    [-0.287, -0.64, 0.547, 1.386, 0.759, 0.188, -0.046],
  ]) {
    const m = stacks.put(
      x + side * dx,
      waterY - 0.359,
      -s + side * dz,
      w,
      h,
      d,
      yaw + turn,
      roll,
      0.063,
      1.092,
      1.168,
      1.105,
    );
    for (let n = 0; n < 57; n++) {
      const { point, normal } = sample(stacks.geo, m);
      if (point.y < waterY + 0.273 || normal.y < 0.064) continue;
      garden.hang(
        point,
        0.207 + 0.459 * rand(),
        Math.atan2(normal.x, normal.z),
        n % 3,
      );
    }
  }
  boulders[2].put(
    x,
    waterY - 0.421,
    -s,
    1.691,
    0.749,
    1.056,
    yaw + 0.18,
    -0.086,
    -0.063,
  );
  for (let n = 0; n < 36; n++) {
    const a = 2.396 * n,
      w = 0.139 + 0.451 * rand();
    const h = w * (0.437 + 0.77 * rand());
    boulders[n % 4].put(
      x + side * 1.382 * Math.cos(a),
      waterY - 0.082,
      -s + 0.881 * side * Math.sin(a),
      w,
      h,
      1.032 * w,
      yaw + 0.47 * rand(),
      -0.169,
      0.13,
      0.962,
      1.016,
      0.972,
    );
  }
  for (const sign of [-1, 1]) {
    const a = dusk ? x + sign * 1.28 : sign * 4.386;
    const distance = dusk ? s : sill.s - sign * 0.614;
    for (let n = 0; n < 25; n++) {
      const q = n * 2.39;
      const r = 0.118 + 1.161 * Math.pow(rand(), 1.873);
      const xx = a + 1.59 * Math.cos(q);
      const l = distance + Math.sin(q) * 1.148;
      boulders[n % 4].put(
        xx,
        waterY - 0.245,
        -l,
        r,
        r * (0.42 + 0.59 * rand()),
        0.81 * r,
        rand() * 3.14,
        0.167,
        -0.121,
      );
    }
  }
  return stacks;
}

export function headlandGarden(
  { palm, crown, plant }: ReturnType<typeof vegetation>,
  dusk: boolean,
) {
  const { x, s, side } = lookout(dusk);
  palm(
    x - side * 0.643,
    waterY + 1.87,
    s,
    1.847,
    side * 1.692,
    side * 0.319,
    0.693,
  );
  for (const [dx, y, dz, r] of [
    [-0.627, 2.533, 0.09, 0.813],
    [-0.836, 2.346, 0.082, 0.716],
    [-1.27, 1.162, -0.066, 0.75],
    [0.921, 1.924, -0.376, 0.48],
    [0.082, 0.591, 0.428, 0.792],
    [-0.267, 0.869, -0.726, 0.816],
    [-0.995, 0.721, 0.416, 0.54],
    [0.745, 0.741, 0.169, 0.613],
    [-0.847, 1.843, 0.433, 0.741],
    [-0.497, 0.541, 0.829, 0.964],
    [0.626, 0.31, 0.674, 0.673],
    [-1.416, 0.453, 0.541, 0.73],
    [0.962, 0.374, -0.561, 0.667],
  ]) {
    const xx = x + side * dx,
      dist = s - side * dz;
    crown(new Vector3(xx, waterY + y, -dist), r, 5);
    plant(xx, waterY + y - 0.135, dist, r * 0.807, 0, 7);
  }
}
