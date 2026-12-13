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
export function arms() {
  const rand = random(7191);
  const tentacles = new Branches();
  for (let j = 0; j < 54; j++) {
    const a = j * 2.3999,
      s = Math.sqrt((j + 0.25) / 54),
      h = 0.39 + 0.327 * rand() + 0.249 * (1 - s);
    const points = [];
    for (let i = 0; i < 6; i++) {
      const t = i / 5,
        offset = s * (0.484 + 0.53 * t);
      points.push(
        new Vector3(
          Math.sin(a) * offset + 0.023 * Math.sin(t * 7 + a),
          h * t,
          Math.cos(a) * offset + 0.087 * Math.sin(t * 4.4 + a * 1.5),
        ),
      );
    }
    tentacles.tube(
      points,
      [0.037, 0.031, 0.034, 0.045, 0.063, 0.029],
      4,
      new Color(1, 1, 1),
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
