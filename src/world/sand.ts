import type { Vector3 } from "three";
import { smooth } from "../lib/math";
import { ridge } from "./core";
import { surface } from "./mesh";
import { channel } from "./sea";

// Slightly asymmetric ripples cross the sandy channel. Store phase at
// the vertices so the finer ridges in the shader stay on their crests.
function phase(x: number, s: number) {
  return (
    3.52 * x +
    9.472 * s +
    1.768 * Math.sin(0.631 * x + 0.844 * s) +
    0.446 * Math.sin(2.694 * x + 1.17 * s) +
    0.634 * Math.sin(1.47 * s)
  );
}
function relief(x: number, s: number, gap: number) {
  const reach = (1 - smooth(0.893, 2.52, gap)) * (1 - smooth(15.91, 22, s));
  if (!reach) return 0;
  const p = phase(x, s);
  const h = 0.0251 + 0.0087 * Math.sin(1.363 * x - 0.931 * s);
  return reach * h * (Math.cos(p) + 0.193 * Math.cos(2 * p - 0.761));
}

export function floor(x: number, s: number) {
  const gap = Math.abs(x - channel(s));
  const banks = smooth(1.91, 7.81, gap);
  const reef = 1 - smooth(16, 27, s);
  const slope =
    4.17 + 0.179 * s + 17 * smooth(17, 29, s) + 16 * smooth(25, 44, s);
  const bump = ridge(x * 0.42, s * 0.435) - 0.48;
  const shore =
    reef * banks * (4.32 + 4.49 * bump + 1.68 * Math.cos(s * 0.71 + x * 0.24));
  const outer =
    smooth(8, 18, gap) * (2.68 + 12.99 * ridge(x * 0.16, s * 0.082));
  return Math.min(
    -1.6,
    -slope + shore + outer + 0.872 * bump + relief(x, s, gap),
  );
}

// Bracket a position between two rows of the irregular grid.
function interval(value: number, grid: Float32Array) {
  let a = 0,
    b = grid.length - 1;
  while (b - a > 1) {
    const i = (a + b) >>> 1;
    if (grid[i] > value) b = i;
    else a = i;
  }
  return a;
}

export function sandBed() {
  const columns = 148,
    rows = 205;
  const xs = new Float32Array(columns + 1),
    zs = new Float32Array(rows + 1);
  // About five rows per ripple under the diver. Stretch only the
  // distant drop-off and the bank behind the start of the dive.
  const ground = surface(columns, rows, (u, v) => {
    const across = 2 * u - 1;
    const row = (1 - v) * rows;
    const x = 28.5 * across * (0.162 + 0.838 * across ** 2);
    const s =
      0.132 * (row - 20) -
      5.36 * Math.max(0, 1 - row / 22) ** 3 +
      38.58 * Math.max(0, (row - 161) / 44) ** 3;
    xs[Math.round(u * columns)] = x;
    zs[Math.round(v * rows)] = -s;
    return [x, floor(x, s), -s, phase(x, s), Math.abs(x - channel(s))];
  });
  const pos = ground.getAttribute("position");
  function sample(x: number, s: number, contact: Vector3, normal: Vector3) {
    const i = interval(x, xs),
      j = interval(-s, zs);
    const dx = xs[i + 1] - xs[i],
      dz = zs[j + 1] - zs[j];
    const a = (x - xs[i]) / dx,
      b = (-s - zs[j]) / dz;
    // Follow surface()'s diagonal exactly. A bilinear approximation
    // leaves the smallest fragments hovering or buried in a trough.
    const k = j * (columns + 1) + i;
    const left = pos.getY(k + columns + 1),
      right = pos.getY(k + 1);
    const far = a + b > 1;
    const y = pos.getY(far ? k + columns + 2 : k);
    const slopeX = far ? y - left : right - y;
    const slopeZ = far ? y - right : left - y;
    contact.set(
      x,
      y + slopeX * (far ? a - 1 : a) + slopeZ * (far ? b - 1 : b),
      -s,
    );
    normal.set(-slopeX / dx, 1, -slopeZ / dz).normalize();
  }
  return { ground, sample };
}
