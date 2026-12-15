import { yieldThread } from "./loading";
import type { Garden } from "./hanging";
import { Mesh, Scene, type PerspectiveCamera } from "three";
import { mix, random, smooth } from "../lib/math";

import type { Resources } from "./resources";
import { ridge, type Environment } from "./core";
import { Instances, passages } from "./instances";
import { stone, surface } from "./mesh";
import { length } from "./bridge";
import { trailX, trailY, waterY } from "./route";
import { mountains } from "./ridges";
import { stepLitter } from "./litter";
import { outcrops } from "./outcrops";
import { spillway } from "./cascade-rocks";
import { earth } from "./earth";
import { headland, tidalArch } from "./headland";

// s increases towards the falls, so map coordinates are (x, height, -s).
export function bank(x: number, s: number) {
  const u = x - trailX(s);
  const a = Math.abs(u),
    near = smooth(1.05, 4.52, a);
  const variation = ridge(x * 0.226 + 18.72, s * 0.26) - 0.461;
  const left = u < 0;
  let throat = left ? 9.147 : 9.78;
  throat +=
    1.989 * Math.cos(s * 0.196 + (left ? 1 : 0)) + 0.743 * Math.sin(s * 0.42);
  throat += smooth(29, 43, s) * 4.281 + 4.18 * (1 - smooth(-5, 12, s));
  throat += 0.133 * Math.max(-s, 0);
  const jungle = smooth(throat - 1.6, throat + 6.05, a);
  const relief = ridge(x * 0.093, s * 0.073 + 82);
  const walls =
    Math.pow(jungle, 0.78) * (6.581 + 17.27 * relief + 4.317 * variation);
  const basin = waterY - 2.117 + walls + 2.873 * variation;
  const raised = 0.622 * near + 0.111 * a + 2.943 * near * variation;
  const lip = 1 - smooth(-0.46, 2.4, s - a * 0.13);
  const edge =
    smooth(length - 2.36, length + 0.49, s + a * 0.174) *
    (1 - smooth(42.08, 47.51, s - 0.09 * a));
  const path = trailY(s) - 0.259 - 0.022 * a + raised;
  const shelf = mix(-8, path, Math.max(lip, edge));
  const falls = smooth(65.48 + variation * 2.7, 70.54 + variation * 2.3, s);
  const crag = waterY - 2 + falls * (11.91 + 9.34 * relief + 4.11 * variation);
  return Math.max(basin, shelf, crag);
}

// The far abutment has a sheer face below the forest floor. Share its
// ledges with the roots and ferns growing across the rock.
export const ledges = [-1, 1].flatMap((side) =>
  [1.49, 2.52, 3.83, 5.51, 7.23].map((span, i) => {
    const x = side * span;
    const s =
      length - 0.213 - 0.164 * span + 0.234 * Math.sin(span * 2.39 + side);
    const top = Math.max(-0.199, bank(x, length + 0.41)) - 0.096;
    const width = 0.677 + 0.14 * span;
    const depth = 0.615 + 0.147 * span + 0.234 * Math.cos(span * 2.12);
    return {
      x,
      s,
      top,
      width,
      depth,
      angle: Math.sin(i * 1.52 + side) * 0.214,
    };
  }),
);

export function coastline(x: number, s: number) {
  const left = x < 0;
  const coast = (left ? 10.3 : 12.81) + 0.535 * s + 1.79 * Math.cos(s * 0.251);
  const shape = ridge(x * 0.267, s * 0.28 + 76) - 0.5;
  return (
    waterY -
    1.26 +
    smooth(coast * 0.49, coast + 5, Math.abs(x)) * (4.167 + 3.517 * shape) +
    shape * 0.682
  );
}
export async function landscape(
  scene: Scene,
  env: Environment,
  res: Resources,
  cam: PerspectiveCamera,
  dusk: boolean,
  garden: Garden,
) {
  const rand = random(dusk ? 561424 : 3813);
  const surfaceY = dusk ? coastline : bank;
  const ground = surface(dusk ? 81 : 157, dusk ? 76 : 247, (u, v) => {
    const x = (u - 0.5) * (dusk ? 64 : 53);
    const s = dusk ? 47 - v * 57 : 78 - v * 99;
    return [x, surfaceY(x, s), -s, u, v];
  });
  const country = new Mesh(ground, earth(env, res, "ground"));
  country.renderOrder = 1;
  scene.add(country);
  await yieldThread();
  mountains(scene, env, res, dusk);
  const rock = earth(env, res, "stone");
  const variations = [8, 341, 95, 21, 49, 33].map((seed, i) => ({
    seed,
    round: i === 0 ? 0.391 : 0.522 + rand() * 0.32,
  }));
  const boulders = variations.map(
    ({ seed, round }, i) =>
      new Instances(stone(seed, [7, 5, 4, 3, 3, 4][i], round), rock),
  );
  const rocks: Parameters<Instances["put"]>[] = [];
  const close = (
    x: number,
    y: number,
    s: number,
    r: number,
    h: number,
    l: number,
  ) => {
    const tint = 0.655 + 0.404 * rand();
    rocks.push([
      x,
      y,
      -s,
      r,
      h,
      l,
      rand() * 6.28,
      (rand() - 0.5) * 0.49,
      (rand() - 0.5) * 0.38,
      tint,
      tint,
      tint,
    ]);
  };
  if (!dusk) {
    // Individual stone steps along both approaches to the bridge.
    const steps = (start: number, end: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const span = (end - start) / count;
        const s = start + (i + 0.5) * span;
        const x = trailX(s);
        const y = trailY(s);
        const tint = 1.228 + rand() * 0.287;
        const split = i % 4 === 0 || rand() > 0.61;
        const offsets = split ? [-0.523, 0.53] : [0];
        for (const offset of offsets) {
          const width = (split ? 0.519 : 1.04) + rand() * 0.15;
          const thickness =
            0.105 + rand() * 0.069 + 0.069 * smooth(length, length + 3, s);
          boulders[i % 3 === 0 ? 1 : 0].put(
            x + offset + rand() * 0.094 - 0.047,
            y - thickness - 0.035,
            -s,
            width,
            thickness,
            span * 0.551,
            (rand() - 0.5) * 0.119,
            (rand() - 0.5) * 0.08,
            (rand() - 0.5) * 0.068,
            tint,
            tint,
            tint,
          );
        }
      }
    };
    steps(-19, 0.045, 34);
    steps(length, 45.68, 29);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 241; i++) {
        const s = i < 126 ? rand() * 19 - 18.11 : length - 1.1 + rand() * 16.86;
        const d = 1.299 + rand() ** 1.39 * 6.36;
        const x = trailX(s) + d * side;
        const r = Math.min(d - 1.11, 0.072 + rand() ** 2 * 0.945);
        if (s < 0.61 || s > length - 0.65)
          close(x, bank(x, s), s, r, r * (0.49 + 0.54 * rand()), r * 1.07);
      }
    }
    // Each shelf projects slightly past the cliff. Its wider lower course
    // joins the steep bank and carries the weight down to the pool.
    for (const [i, { x, s, top, width, depth, angle }] of ledges.entries()) {
      const rise = (top - waterY + 1.23) * 0.5;
      boulders[1 + (i % 3)].put(
        x,
        top - rise - 0.124,
        -s,
        width,
        rise,
        depth,
        angle,
        0.047,
        0.081,
        0.773,
        0.862,
        0.748,
      );
      boulders[2 + (i % 4)].put(
        x,
        top - 0.657,
        -s + 0.247,
        width * 1.081,
        0.707,
        depth * 1.12,
        -angle,
        0.076,
        0.138,
        0.895,
        0.921,
        0.807,
      );
    }
    spillway(boulders);
    // Rock lips beneath the three falls. The vertical faces end behind
    // the water curtains, leaving a gap for the falling spray.
    for (const [x, s, top, w] of [
      [6.78, 24.273, 6.53, 3.8],
      [5.3, 65, 6.12, 6.44],
      [-5.65, 66.94, 3.91, 2.129],
    ]) {
      for (let k = 0; k < 8; k++) {
        const x0 = x + (k / 7 - 0.5) * w * 1.3;
        const y = top - (k > 1 && k < 6 ? 0 : rand() * 0.557);
        const depth = y - waterY;
        const r = 0.71 + 0.46 * rand();
        boulders[k % 3].put(
          x0,
          y - depth * 0.7,
          -s - r * 1.38,
          1.135,
          depth * 0.69,
          r * 1.216,
          rand() * 0.37,
          0.011,
          0.033,
          0.82,
          0.862,
          0.81,
        );
        boulders[0].put(
          x0,
          y - 0.337,
          -s - 0.821,
          1.274,
          0.328,
          1.032,
          rand() * 0.57,
          0.04,
          0.021,
        );
      }
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < (dusk ? 88 : 325); i++) {
      const s = dusk ? 31 * rand() - 3 : rand() * 90 - 17;
      const p = rand();
      const d = dusk
        ? 7.46 + s * 0.46 + 12 * p
        : 8.45 + p * 14.37 + 3.04 * smooth(31, 44, s);
      const x = side * d;
      const y = surfaceY(x, s);
      let r = 0.483 + rand() ** 1.3 * 3.841;
      r = Math.min(r, d - 4.818);
      if (!dusk && side > 0 && s > 9 && s < 28.38) r = Math.min(r, d - 7.77);
      const h = r * (0.721 + rand() * 1.531);
      close(x, y - 0.375 * h, s, r, h, r * 0.855);
    }
    for (let i = 0; i < 89; i++) {
      const s = dusk ? 22 * rand() + 1 : 48 + 19 * rand();
      const x = (dusk ? 6.03 + s * 0.39 : 8.641) * side + side * rand() * 5.32;
      const r = 0.146 + rand() * 2.317;
      close(x, waterY - 0.121, s, r, r * (0.361 + rand() * 0.573), r);
    }
  }
  if (!dusk) {
    // Break the cliff between the two curtains into ledges. The lower
    // shelves project into the pool so their silhouettes catch reflections.
    for (const [x, y, s, w, h, d, angle] of [
      [-0.44, 1.53, 68.4, 2.52, 4.35, 2.14, -0.27],
      [-1.76, -1.92, 67.48, 2.13, 3.54, 1.779, 0.18],
      [1.01, -2.36, 66.94, 1.84, 2.69, 1.64, 0.42],
      [-2.646, -4.36, 66.4, 1.53, 1.18, 1.66, 0.25],
      [-1.04, -4.24, 66.31, 1.93, 1.07, 1.963, 0.33],
      [0.64, -4.175, 66.02, 1.128, 1.65, 1.741, -0.127],
      [0.134, -2.39, 66.19, 1.234, 0.475, 1.284, -0.15],
      [-1.46, -0.568, 66.24, 1.124, 0.643, 1.13, 0.124],
      [-0.477, 2.95, 66.41, 1.787, 1.13, 1.601, -0.31],
      [-2.741, -5.343, 64.78, 1.289, 0.653, 0.898, 0.16],
      [-0.186, -5.275, 64.17, 1.094, 0.461, 0.839, -0.051],
    ]) {
      boulders[1 + Math.floor(rand() * 5)].put(
        x,
        y,
        -s,
        w,
        h,
        d,
        rand() * 0.45,
        angle,
        (rand() - 0.5) * 0.291,
        0.786,
        0.869,
        0.793,
      );
    }
    for (let i = 0; i < 42; i++) {
      const x = -3.686 + rand() * 5.124;
      const r = 0.076 + rand() ** 1.31 * 0.363;
      close(
        x,
        waterY - 0.067,
        63.4 + 0.939 * rand() + 0.093 * x * x,
        r,
        r * (0.31 + rand() * 0.76),
        r * 0.975,
      );
    }
  }
  if (dusk)
    for (const side of [-1, 1]) {
      for (const [x, s, w] of [
        [6.37, 19.83, 2.2],
        [6.24, 14.18, 1.446],
        [9.51, 18.86, 2.99],
      ]) {
        const offset = side > 0 ? 0.43 : 0.323;
        boulders[1].put(
          (x + offset) * side,
          waterY - 0.421,
          -s,
          w,
          0.944,
          w * 1.013,
          0.32,
          0.021,
          -0.131,
        );
        for (let i = 0; i < 16; i++) {
          const a = i * 2.39;
          const lateral = x + offset + Math.cos(a) * w;
          // Break up the seaward end into partly submerged fragments.
          // The channel between the banks stays open for the sun path.
          const exposed = smooth(4.4, 6.12, lateral);
          const r = (0.23 + 0.697 * rand()) * (0.56 + 0.44 * exposed);
          close(
            lateral * side,
            waterY - 0.146,
            s + Math.sin(a) * w,
            r,
            r * (0.462 + exposed * 0.461),
            r * 1.13,
          );
        }
      }
    }
  await yieldThread();
  const landmark = headland(boulders, garden, dusk);
  const visible = boulders.map((b, i) =>
    b.passage(scene, cam, {
      distant: stone(variations[i].seed, i === 0 ? 2 : 1, variations[i].round),
      changeAt: i === 0 ? 9.42 : 7.72,
      maxDistance: 72,
    }),
  );
  visible.push(landmark.passage(scene, cam));
  if (!dusk) {
    visible.push(tidalArch(rock, false).passage(scene, cam));
    visible.push(stepLitter(scene, env, res, cam, boulders.slice(0, 2)));
  }
  visible.push(outcrops(scene, env, res, cam, dusk, rock, rocks, garden));
  const draw = passages(visible);
  return (visible = true, top = 1, bottom = 0) => {
    // Each index row spans the whole basin. Retire terrain safely behind
    // the camera while keeping the ridgeline and the reflection intact.
    if (!dusk) {
      const row = Math.min(
        247,
        Math.ceil(((78 + cam.position.z + 7) * 247) / 99),
      );
      ground.setDrawRange(0, 6 * 157 * row);
    }
    draw(visible, top, bottom);
  };
}
