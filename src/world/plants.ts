import { Color, Vector3 } from "three";
import { mix } from "../lib/math";
import type { Garden } from "./hanging";
import type { Branches } from "./mesh";
import type { leaves } from "./leaves";
import { trailX } from "./route";

const tau = 2 * Math.PI;
const bark = new Color(0.771, 0.736, 0.628),
  ochre = new Color(1.071, 0.86, 0.585);
const liana = new Color(0.521, 0.924, 0.366);

// Both the rainforest and the coast use the same plant shapes. The
// landscape supplies heights and its seeded stream of variations.
export function vegetation(
  set: ReturnType<typeof leaves>,
  branches: Branches,
  terrain: (x: number, s: number) => number,
  rand: () => number,
  garden: Garden,
) {
  const wild = () => rand() * 2 - 1;
  const canopy = set.locate("canopy"),
    coconut = set.locate("coconut");

  function crown(pos: Vector3, w: number, num: number) {
    for (let i = 0; i < num; i++) {
      const a = i * 2.399 + rand() * 0.63,
        q = 0.59 + rand() * 0.57;
      const scale = w * q;
      const pitch = (i % 2 ? 0.726 : 0.271) + rand() * 0.61;
      const b = 0.572 + rand() * 0.483;
      canopy.put(
        pos.x,
        pos.y - 0.28 * scale,
        pos.z,
        scale,
        scale * 0.76,
        scale,
        a,
        wild() * 0.28,
        pitch,
        b * 0.881,
        b,
        1.08 * b,
      );
    }
  }
  function palm(
    x: number,
    y: number,
    s: number,
    h: number,
    dx: number,
    dz: number,
    width = 1,
  ) {
    const pts = [],
      rad = [];
    const r = (0.073 + h * 0.0156) * width;
    for (let i = 0; i <= 14; i++) {
      const u = i / 14,
        e = u * (1 + 0.179 * Math.cos(u * 2.44));
      pts.push(
        new Vector3(
          x + dx * e + 0.076 * Math.sin(u * 6),
          y + h * u,
          -s + dz * e,
        ),
      );
      rad.push(
        r * (1.15 - 0.442 * u + 0.705 * Math.exp(-13 * u) + 0.369 * u ** 15),
      );
    }
    branches.tube(pts, rad, h > 5 ? 9 : 7, ochre, 1.664, 1);
    const p = pts[14];
    const count = 15 + Math.floor(rand() * 5);
    for (let i = 0; i < count; i++) {
      const k = i / (count - 1),
        a = i * 2.39996 + 0.477 * rand();
      const incline = 0.821 - 1.947 * k + 0.246 * wild();
      const size = (1.03 + 0.266 * h) * (0.77 + 0.346 * rand()) * width;
      const intensity = 0.479 + 0.362 * k + rand() * 0.185;
      const green = i === 0 ? 0.524 : 0.936;
      coconut.put(
        p.x,
        p.y - 0.146 + 0.279 * k,
        p.z,
        size * (0.244 + 0.118 * rand()),
        size * (1 + 0.32 * rand()),
        size,
        a,
        wild() * 0.265,
        incline,
        0.796 * intensity,
        green * intensity,
        1.26 * intensity,
      );
    }
  }
  function sapling(x: number, y: number, s: number, h: number, spread: number) {
    const bend = wild() * h * 0.155;
    const here = new Vector3(x, y - 0.22, -s),
      fork = new Vector3(x + 0.342 * bend, y + h * 0.68, -s + wild() * 0.359);
    const apex = new Vector3(x + bend, y + h, -s + wild() * 0.413);
    const r = 0.024 * h;
    branches.tube(
      [here, fork, apex],
      [1.41 * r, r * 0.754, 0.338 * r],
      6,
      bark,
      0.532,
    );
    crown(apex, spread, 4);
    for (let k = 0; k < 4; k++) {
      const a = k * 2.399 + 0.273 * rand(),
        w = spread * (0.304 + 0.41 * rand());
      const shoot = fork
        .clone()
        .add(
          new Vector3(
            Math.cos(a) * w,
            h * (0.12 + rand() * 0.215),
            Math.sin(a) * w,
          ),
        );
      const root = here.clone().lerp(fork, 0.571 + rand() * 0.429);
      branches.tube([root, shoot], [r * 0.543, r * 0.147], 4, bark, 0.672);
      crown(shoot, spread * (0.482 + rand() * 0.387), 2);
    }
  }
  function vine(
    start: Vector3,
    end: Vector3,
    h: number,
    r: number,
    num: number,
    leafy = false,
  ) {
    const points = [],
      radius = [];
    const noise = rand() * 6.28;
    for (let i = 0; i <= num; i++) {
      const u = i / num;
      const p = start.clone().lerp(end, u);
      const sag = Math.sin(Math.PI * u);
      p.y -= h * sag;
      p.x += sag * (0.091 * Math.sin(u * 6.28 + noise) + 0.043 * Math.cos(i));
      p.z += sag * 0.137 * Math.cos(u * 6.91 + noise);
      points.push(p);
      radius.push(r * (1.076 - 0.264 * u));
      if (leafy && num > 35 && (i === 6 || i === num - 6)) {
        garden.hang(
          p,
          0.684 + 0.285 * Math.cos(noise),
          noise * 0.14,
          Math.floor(noise * 4.77) % 3,
        );
      }
      if (leafy && rand() > 0.393) {
        const scale = 0.104 + 0.112 * rand();
        const a = i * 2.41;
        set
          .locate("elephant")
          .put(
            p.x,
            p.y,
            p.z,
            scale * 0.66,
            scale,
            scale,
            a,
            wild() * 0.276,
            1.16 + rand() * 0.876,
            0.68,
            0.872,
            1.07,
          );
      }
    }
    branches.tube(points, radius, 5, liana, 1.414, 2);
  }
  function fig(x: number, s: number, h: number, r: number, lean: number) {
    const y = terrain(x, s) - 0.36;
    const trunk = [],
      radiuses = [];
    for (let i = 0; i <= 15; i++) {
      const u = i / 15;
      const widen = 1 - u * 0.74 + 0.331 * Math.exp(-u * 12);
      trunk.push(
        new Vector3(
          x + lean * u + 0.212 * Math.sin(u * 6),
          y + u * h,
          -s + 0.53 * Math.cos(u * 3.1),
        ),
      );
      radiuses.push(r * widen * (1 + 0.085 * wild()));
    }
    branches.tube(trunk, radiuses, 16, bark, 0.337);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.399;
      const h0 = h * (0.107 + 0.153 * rand()),
        offset = r * (1.691 + rand() * 2.773);
      const roots = [],
        rad = [];
      for (let j = 0; j <= 9; j++) {
        const u = j / 9;
        const d = r * 0.574 + offset * u;
        let px = x + d * Math.sin(a + u * 0.36);
        const ps = s + d * Math.cos(a + u * 0.279);
        const side = Math.sign(x);
        const corridor = trailX(ps) + side * 1.212;
        px = side > 0 ? Math.max(px, corridor) : Math.min(px, corridor);
        roots.push(
          new Vector3(
            px,
            mix(y + h0, terrain(px, ps) - 0.14, 1 - (1 - u) ** 2.6) +
              0.081 * wild(),
            -ps,
          ),
        );
        rad.push(r * (0.423 - 0.316 * u));
      }
      branches.tube(roots, rad, 7, bark, 0.962);
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + rand() * 0.28;
      const index = 4 + Math.floor(rand() * 9);
      const root = trunk[index],
        span = r * (2.63 + 3.4 * rand());
      const arm = new Vector3(
        Math.sin(a),
        0.16 + rand() * 0.35,
        Math.cos(a),
      ).multiplyScalar(span);
      const tip = root.clone().add(arm),
        elbow = root.clone().lerp(tip, 0.53);
      if (tip.y < 5.55 && Math.abs(tip.x) < 1.9) tip.y = 6.131;
      elbow.y = mix(root.y, tip.y, 0.46) + 0.41 * wild();
      branches.limb(
        [root, elbow, tip],
        [r * 0.526, r * 0.321, r * 0.061],
        9,
        bark,
        0.571,
      );
      if (Math.abs(elbow.x) > 1.364 && i % 3 !== 1) {
        garden.hang(
          elbow,
          0.62 + 0.836 * Math.abs(Math.sin(a)),
          a * 0.282,
          i % 3,
        );
      }
      crown(tip, span * 0.722, 6);
      if (i % 2 === 0) vine(root, tip, 0.573 + 0.938 * rand(), 0.023, 26, true);
      if (i % 3 === 0)
        vine(
          elbow,
          elbow.clone().add(new Vector3(0.067, -(1.27 + rand() * 2.55), -0.29)),
          0.14,
          0.017,
          24,
          true,
        );
    }
    for (let i = 0; i < 8; i++) {
      const pts = [],
        rad = [];
      for (let j = 0; j < 21; j++) {
        const u = j / 20;
        const idx = Math.floor(12 * u);
        const a =
          i * 2.399 +
          u * (1.88 + 1.23 * Math.sin(i)) +
          0.091 * Math.sin(u * 17);
        const p = trunk[idx].clone().lerp(trunk[idx + 1], 12 * u - idx);
        p.x += Math.cos(a) * radiuses[idx];
        p.z += Math.sin(a) * radiuses[idx];
        pts.push(p);
        rad.push(0.024 + 0.037 * (1 - u));
      }
      branches.tube(pts, rad, 5, liana, 1.234, 2);
    }
    return trunk;
  }

  function plant(
    x: number,
    y: number,
    s: number,
    w: number,
    kind: number,
    count: number,
  ) {
    const species = (
      ["fern", "banana", "monstera", "heliconia", "elephant"] as const
    )[kind];
    const blades = set.locate(species);
    const direction = rand() * tau;
    for (let i = 0; i < count; i++) {
      const u = i / count,
        a = direction + i * 2.39996 + rand() * 0.414;
      const len = w * (0.62 + rand() * 0.487) * (0.863 + 0.24 * u);
      const k = 0.443 + 0.458 * u + rand() * 0.174;
      const angle = 0.329 - 1.394 * u + wild() * 0.23;
      const width =
        [0.511, 0.432, 0.792, 0.831, 0.641][kind] * (0.842 + rand() * 0.292);
      blades.put(
        x,
        y,
        s * -1,
        len * width,
        len,
        len,
        a,
        wild() * 0.291,
        angle,
        k * 0.87,
        k,
        k * 1.132,
      );
    }
  }
  function heliconia(x: number, y: number, s: number, height: number) {
    const flower = set.locate("blossom");
    const dir = rand() * 0.361 + 0.105;
    const stalk = [],
      r = [];
    for (let k = 0; k <= 7; k++) {
      const u = k / 7;
      const p = new Vector3(
        x + dir * u * u * height,
        y + height * u,
        -s + 0.111 * u,
      );
      stalk.push(p);
      r.push(0.021 * (1 - u * 0.56));
      if (k < 3) continue;
      const span = height * (0.384 - 0.026 * k);
      const yaw =
        (k % 2 ? 1 : -1) * 1.311 +
        0.294 * Math.sin(6.11 * x + 11.87 * s + k * 0.41);
      flower.put(
        p.x,
        p.y,
        p.z,
        span,
        span * 0.72,
        span,
        yaw,
        0.153 * Math.cos(k),
        0.096 - 0.137 * (k - 3),
        1.03,
        1,
        0.826,
      );
      // A tiny second flower sits in the cupped red bract.
      flower.put(
        p.x,
        p.y + 0.025,
        p.z,
        span * 0.219,
        span * 0.696,
        span * 0.252,
        yaw + 0.713,
        0.22,
        -0.187 - 0.076 * (k - 3),
        1.17,
        1.29,
        0.964,
      );
    }
    branches.tube(stalk, r, 5, liana, 1.821, 2);
  }

  return { crown, palm, sapling, vine, fig, plant, heliconia };
}
