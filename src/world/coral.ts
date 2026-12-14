import { Color, Vector3 } from "three";
import { random } from "../lib/math";
import { Branches, surface } from "./mesh";

export function grass() {
  return surface(2, 6, (u, v) => [
    (u - 0.5) * (1 - v * v) + 0.17 * Math.sin(v * 4),
    v,
    v * v * 0.345,
    u,
    v,
  ]);
}

export function tube(segments: number) {
  return surface(segments, 11, (u, v) => {
    const step = v * 11;
    const a = 6.283185307 * u;
    const depth = step <= 6 ? step / 6 : 1 - 0.135 * (step - 6);
    let r =
      step <= 5
        ? 0.58 + 0.36 * depth + 0.18 * Math.sin(v * 8.6)
        : step < 7
          ? 0.903
          : 0.637;
    r *= 1 + 0.037 * Math.sin(a * 6) + 0.05 * Math.sin(5.1 * a + depth);
    return [
      Math.sin(a) * r + 0.38 * depth * depth,
      depth + 0.046 * depth * Math.cos(3 * a),
      Math.cos(a) * r,
      u,
      v,
    ];
  });
}
export function arms(small = false) {
  const rand = random(7191);
  const tentacles = new Branches();
  const rings = small
    ? [0, 0.54, 0.87, 1]
    : [0, 0.21, 0.426, 0.584, 0.694, 0.776, 0.863, 0.941, 0.982, 1];
  const radii = small
    ? [0.031, 0.028, 0.052, 0]
    : [0.043, 0.037, 0.03, 0.024, 0.027, 0.039, 0.051, 0.041, 0.028, 0];
  for (let j = 0; j < 81; j++) {
    const a = j * 2.3999,
      s = Math.sqrt((j + 0.25) / 81),
      h = 0.411 + 0.289 * rand() + 0.283 * (1 - s);
    const coil = rand() * 6.28,
      spread = 0.367 + 0.086 * rand();
    const points = rings.map((t) => {
      const offset = s * (spread + 0.581 * t);
      return new Vector3(
        Math.sin(a) * offset +
          0.059 * Math.sin(t * 7.68 + coil) -
          0.063 * Math.cos(t * 2.15 + a),
        h * t,
        Math.cos(a) * offset + 0.086 * Math.sin(t * 5.4 + a * 1.5 + coil),
      );
    });
    const scale = 0.75 + 0.377 * rand();
    tentacles.tube(
      points,
      radii.map((r) => r * scale),
      small ? 4 : 7,
      new Color(
        0.921 + 0.245 * rand(),
        0.874 + 0.221 * rand(),
        0.74 + 0.217 * rand(),
      ),
    );
  }
  return tentacles.geometry();
}

export function branching(small = false) {
  const tree = new Branches(),
    rand = random(93);
  function stem(
    p: Vector3,
    angle: number,
    depth: number,
    dist: number,
    r: number,
    lean: number,
  ) {
    const points = [p];
    const radii = [r];
    const height = dist;
    const turn = (rand() - 0.5) * 0.51;
    const n = depth ? 4 : 3;
    for (let i = 1; i <= n; i++) {
      angle += turn / n + (rand() - 0.5) * 0.238;
      const next = p
        .clone()
        .add(
          new Vector3(Math.sin(angle), Math.cos(angle), lean)
            .normalize()
            .multiplyScalar(height / n),
        );
      p = next;
      points.push(p);
      radii.push(i === n && !depth ? 0.00045 : r * (1 - (0.37 * i) / n));
    }
    const l = 1 - 0.107 * depth + rand() * 0.106;
    if (small) {
      const ids = depth > 2 ? [0, 2, n] : [0, n];
      tree.tube(
        ids.map((i) => points[i]),
        ids.map((i) => radii[i]),
        3,
        new Color(l, l, l),
      );
    } else tree.tube(points, radii, depth > 2 ? 5 : 3, new Color(l, l, l));
    if (!depth) return;
    const skew = 0.244;
    const spread = 0.32;
    for (const dir of [-1, 1]) {
      const variation = rand() * 0.418;
      const newAngle = angle * 0.966 + dir * (spread + variation);
      stem(
        p,
        newAngle,
        depth - 1,
        dist * (0.68 + rand() * 0.22),
        r * 0.728,
        skew * (rand() - 0.5),
      );
    }
  }
  for (const a of [-1, 0, 1])
    stem(
      new Vector3(0, 0, 0),
      a * 0.82,
      5,
      0.314,
      0.031,
      (rand() - 0.5) * 0.226,
    );
  return tree.geometry();
}
