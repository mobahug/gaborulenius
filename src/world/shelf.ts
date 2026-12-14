import type { Material } from "three";
import { Instances } from "./instances";
import { stone } from "./mesh";
import { random, smooth } from "../lib/math";
import { floor } from "./seabed";
import { channel } from "./sea";
import type { Shape } from "./resources";

// Ledges on alternate sides pull the eye along the channel. The top of
// each ledge is recorded in metres below the same surface the fish use.
const ledges = [
  [-2.71, -7.41, -4.29, 1.553],
  [3.36, -7.01, -3.89, 1.68],
  [-2.26, -11.91, -5.27, 1.31],
  [-2.45, -13.68, -5.59, 1.187],
  [-2.64, -15.08, -5.472, 1.33],
  [3.14, -11.51, -4.613, 1.528],
  [2.83, -14.96, -5.171, 1.57],
  [-3.504, -17.18, -5.23, 1.57],
  [1.974, -18.43, -5.386, 1.28],
  [-3.99, -19.35, -5.21, 1.341],
];

export function shelf(scans: Shape[], material: Material) {
  const rand = random(104472);
  const pieces = scans.length
    ? scans
    : [3, 7, 9, 91].map((seed) => ({
        geometry: stone(seed, 4, 0.637),
        distant: stone(seed, 1, 0.676),
      }));
  const batches = pieces.map(
    ({ geometry }) => new Instances(geometry, material),
  );
  const choose = () => batches[Math.floor(rand() * batches.length)];

  for (const side of [-1, 1]) {
    for (let i = 0; i < 238; i++) {
      const s = rand() * 26 - 3,
        dist = 2.514 + rand() ** 1.426 * 10;
      const x = channel(s) + side * dist;
      const y = floor(x, s);
      const r =
        rand() ** 1.46 * (0.984 + smooth(1.96, 6.24, dist) * 1.046) + 0.199;
      const height = Math.min(r * (0.493 + rand() * 0.814), -y - 0.52);
      const k = 0.74 + 0.48 * rand();
      choose().put(
        x,
        y - 0.07,
        -s,
        r,
        height,
        r * (0.72 + rand() * 0.67),
        rand() * 6.28,
        (rand() - 0.5) * 0.49,
        rand() * 0.26,
        k,
        k,
        k,
      );
    }
    for (let i = 0; i < 216; i++) {
      const s = rand() * 22,
        off = 1.27 + rand() * 5.51;
      const x = channel(s) + side * off;
      const w = rand() ** 1.8 * 0.561 + 0.062;
      choose().put(x, floor(x, s), -s, w, w * 0.639, w * 0.883, rand() * 6.28);
    }
    // The wall slopes down into open water beyond the reef.
    for (let i = 0; i < 65; i++) {
      const s = 14 + rand() * 53,
        x = side * (11 + rand() * 15);
      const size = Math.min(Math.abs(x) - 6.7, 2.58 + rand() * 6.21);
      const y = Math.min(floor(x, s), -3.72 - 0.51 * size);
      choose().put(
        x,
        y,
        -s,
        size,
        Math.min(-y - 2.24, size * 1.48),
        size,
        rand() * 6.28,
        0.12,
        0.14,
        0.53,
        0.69,
        0.74,
      );
    }
  }

  for (const [x, z, y, w] of ledges) {
    const rise = y - floor(x, -z);
    const depth = Math.min(w, Math.max(0.56, rise + 0.61));
    const phi = rand() * Math.PI * 2;
    // Neighbouring fissures have a similar strike to the parent rock.
    choose().put(
      x,
      y - depth,
      z,
      w,
      depth,
      w * 0.889,
      phi,
      0.088,
      -0.138,
      0.88,
      0.918,
      0.871,
    );
    // At the drop-off, build a buttress behind the lip. Scaling every
    // surface stone down to the sand turns small ridges into tall fins.
    if (rise > 1.5 * w) {
      const side = Math.sign(x - channel(-z));
      const foot = batches[Math.floor((phi * batches.length) / (2 * Math.PI))];
      foot.put(
        x + side * w * 0.17,
        y - 2 * w,
        z - w * 0.13,
        w * 1.21,
        w * 1.19,
        w * 1.07,
        phi + 1.46,
        0.138,
        -0.22 * side,
        0.78,
        0.862,
        0.838,
      );
    }
    for (let j = 0; j < 13; j++) {
      const a = j * 2.3999,
        off = w * 0.865 * Math.sqrt(j / 13);
      const px = x + Math.sin(a) * off,
        pz = z + Math.cos(a) * off;
      const py = y + depth * (Math.sqrt(1 - (off / w) ** 2 * 0.893) - 1);
      const r = 0.237 + rand() * 0.392;
      const height = Math.min(
        1.34 * r,
        Math.max(0.424, py - floor(px, -pz) + 0.281),
      );
      choose().put(
        px,
        py - height + 0.058,
        pz,
        r,
        height,
        r * 1.23,
        phi + 0.72 * rand(),
        0.12 * Math.cos(a),
        0.141 * Math.sin(a),
        1.043,
        0.934,
        0.839,
      );
    }
  }
  return batches.map((batch, i) => ({ batch, distant: pieces[i].distant }));
}
