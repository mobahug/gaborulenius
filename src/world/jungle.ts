import type { Garden } from "./hanging";
import { Mesh, type Scene, Vector3, type PerspectiveCamera } from "three";
import { random, smooth } from "../lib/math";

import type { Resources } from "./resources";
import { type Environment } from "./core";
import { Branches } from "./mesh";
import type { Frame } from "../scene/timeline";
import { fallingLeaves } from "./leaf-fall";
import { groundcover } from "./groundcover";
import { wood } from "./wood";
import { leaves } from "./leaves";
import { vegetation } from "./plants";
import { baskingLeaves, type Roost } from "./roosts";
import { epiphytes } from "./flowers";
import { bank, coastline, ledges } from "./terrain";
import { landingBranch } from "./perch";
import { trailX, waterY } from "./route";
import { length } from "./bridge";

export interface JungleSites {
  nectar: Vector3[][];
  perches: Vector3[];
  roosts: Roost[];
  macaw: Vector3;
  toucan: Vector3;
}

export function forest(
  scene: Scene,
  env: Environment,
  res: Resources,
  camera: PerspectiveCamera,
  dusk: boolean,
  garden: Garden,
) {
  const rand = random(dusk ? 563 : 6352),
    wild = () => rand() * 2 - 1;
  const set = leaves(env, res);
  const branches = new Branches();
  const terrain = dusk ? coastline : bank;
  const { crown, palm, sapling, vine, fig, plant, heliconia } = vegetation(
    set,
    branches,
    terrain,
    rand,
    garden,
  );

  let sites: JungleSites | undefined;
  if (!dusk) {
    fig(-3.886, -10.539, 12.2, 1.028, 1.86);
    const trailFig = fig(3.836, -10.711, 11.02, 0.746, -1.13);
    fig(4.202, -3.93, 11.445, 0.59, -1.323);
    const canopyFig = fig(-4.438, -0.71, 12.731, 0.602, 0.623);
    fig(-4.64, 33.65, 10.02, 0.871, 0.791);
    fig(3.88, 34.388, 10.621, 0.72, -0.671);
    // Entwined lianas across the near arch, with occasional drops.
    for (let i = 0; i < 6; i++) {
      const h = 7.39 + 0.74 * rand(),
        z = 8.973 - i * 1.453;
      vine(
        new Vector3(-3.42, h, z),
        new Vector3(3.81, h + 0.329, z - 0.691),
        1.041 + rand() * 1.25,
        0.017 + rand() * 0.048,
        41,
        true,
      );
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 164; i++) {
        const s = i < 89 ? rand() * 17 - 15.435 : length + rand() * 15.81;
        const d = 1.293 + rand() ** 1.399 * 5.829;
        const x = trailX(s) + d * side;
        if (side > 0 && s < -9.93 && d < 2.6 && s > -13.1) continue;
        const y = bank(x, s);
        const scale = Math.min(d * 0.719, 0.581 + 1.78 * rand());
        const kind = Math.floor(rand() ** 1.45 * 4.99);
        plant(x, y - 0.035, s, scale, kind, kind === 0 ? 10 : 7);
        if (d > 1.764 && i % 7 === 0) heliconia(x, y, s, scale * 0.917);
      }
      for (let i = 0; i < 97; i++) {
        const s = rand() * 86 - 14;
        const d = 5.508 + rand() * 12.78 + smooth(31, 44, s) * 4.46;
        const x = side * d;
        const y = bank(x, s);
        if ((s > 16 && s < 27.4 && d < 9.21 && side > 0) || y < waterY - 0.061)
          continue;
        const h = 2.153 + rand() * 6.832;
        if (i % 3 === 0)
          palm(
            x,
            y - 0.215,
            s,
            h,
            -side * (0.4 + rand() * 1.771),
            wild() * 1.458,
          );
        else sapling(x, y, s, h, h * 0.671);
      }
      for (let i = 0; i < 279; i++) {
        const s = rand() * 86 - 14;
        const x = side * (4.718 + rand() * 10.166 + smooth(31, 44, s) * 4.723);
        const y = bank(x, s);
        if (y < waterY - 0.31) continue;
        if (i % 4 === 0) plant(x, y, s, 0.634 + rand() * 2.1, 0, 9);
        else crown(new Vector3(x, y + 0.153, -s), 1.31 + rand() * 3.24, 3);
      }
      for (let i = 0; i < 13; i++) {
        const s = rand() * 7 - 6.68;
        const x = (3.486 + rand() * 3.161) * side;
        const y = bank(x, s);
        if (y > waterY)
          palm(
            x,
            y - 0.251,
            s,
            2.9 + rand() * 4.337,
            side * wild() * 1.494,
            wild() * 1.883,
          );
      }
      for (let i = 0; i < 19; i++) {
        const s = 31.211 + 12.264 * rand();
        const x = side * (3.52 + rand() * 4.471);
        palm(
          x,
          bank(x, s) - 0.243,
          s,
          3.8 + rand() * 5.759,
          -side * (0.425 + 1.751 * rand()),
          wild() * 1.839,
        );
      }
    }
    // Bright bracts at the entrance and across the final steps.
    for (const [x, s, h] of [
      [-1.78, -12.117, 1.13],
      [-2.331, -11.241, 1.407],
      [-1.872, -9.641, 1.083],
      [1.626, -5.542, 1.164],
      [1.84, 38.09, 1.391],
    ]) {
      const y = bank(x, s);
      plant(x, y, s, h * 1.041, 3, 8);
      heliconia(x, y, s, h * 1.218);
    }
    for (const [x, s, h, w] of [
      [6.78, 24.273, 6.53, 3.83],
      [5.3, 65, 6.12, 6.36],
      [-5.65, 66.94, 3.91, 2.31],
    ]) {
      for (let i = 0; i < 10; i++) {
        const px = x + w * wild() * 0.619;
        const z = s + 1.381 + rand() * 1.137;
        crown(new Vector3(px, h - 0.067, -z), 1.71 + rand() * 2.31, 4);
        if (i % 3 === 0) sapling(px, h - 0.511, z, 2.45 + rand() * 3.18, 2.321);
      }
      for (const side of [-1, 1]) {
        for (let i = 0; i < 21; i++) {
          const px = x + side * (w * 0.563 + 0.48 + rand() * 0.58);
          const height = waterY + rand() * (h - waterY);
          const origin = new Vector3(px, height, -s - 0.384);
          crown(origin, 1.13 + rand() * 0.97, 3);
          plant(px, height, s + 0.46, 1.158, 0, 8);
          if (i % 4 === 0)
            vine(
              origin,
              origin
                .clone()
                .add(new Vector3(0.061, -(1.1 + rand() * 2.26), 0.391)),
              0.13,
              0.027,
              25,
              true,
            );
        }
      }
    }
    const { rosette, spray } = epiphytes(set, branches, 447);
    const nectar: Vector3[][] = [],
      perches: Vector3[] = [];
    // Lift feeding stems over the ferns. The opening spray extends into
    // the clearing so the butterfly on the outer flower is visible in portrait.
    for (const [x, s, w, dir, rise, extension] of [
      [1.746, -12.014, 0.791, -1, 0, 0.596],
      [-1.568, -10.845, 0.836, 1, 0.367],
      [1.67, -6.43, 0.663, -1, 0.31],
      [-1.687, -3.872, 0.814, 1, 0.359],
      [1.381, -2.16, 0.71, 1],
      [1.687, 31.29, 0.814, -1, 0.371],
      [-2.618, 33.94, 0.671, 1],
      [-1.636, 35.88, 0.85, 1, 0.468],
      [1.464, 40.233, 0.727, -1],
      [-1.97, 42.33, 0.51, 1],
    ]) {
      const base = new Vector3(x, bank(x, s) + 0.168, -s);
      const blooms = spray(
        base,
        w,
        dir,
        6,
        0.42 + 0.441 * Math.abs(Math.sin(s)),
        rise,
        extension,
      );
      if (rise) nectar.push([blooms[5], blooms[3], blooms[1]]);
      else perches.push(blooms[extension ? 5 : 4]);
      rosette(
        base.clone().add(new Vector3(0.164 * dir, -0.021, 0.239)),
        w * 0.643,
        true,
      );
    }
    for (const side of [-1, 1]) {
      const seed = random(733 + side);
      for (let i = 0; i < 53; i++) {
        const s = i > 24 ? 29.65 + seed() * 13.461 : seed() * 15.438 - 15.09;
        const x = trailX(s) + side * (1.04 + seed() ** 1.72 * 2.74);
        rosette(
          new Vector3(x, bank(x, s) + 0.084, -s),
          0.23 + seed() * 0.429,
          i % 4 === 0,
        );
      }
    }
    for (let i = 0; i < 86; i++) {
      const x = wild() * 20;
      const s = 68.43 + rand() * 6.41;
      const h = bank(x, s);
      const width = 2.52 + rand() * 4.24;
      // Let the treetops frame the two lips without crossing the falling water.
      const distance = s - (x < 0 ? 66.94 : 65);
      crown(new Vector3(x, h, -s), Math.min(width, distance * 0.837), 5);
    }
    // Ferns root along the wet ledges between the lagoon falls.
    for (const [x, y, s, w] of [
      [-2.64, -3.69, 64.97, 1.19],
      [-0.61, -4.11, 64.43, 0.95],
      [0.614, -2.99, 64.62, 1.39],
      [-0.276, -2.269, 65.017, 1.212],
      [-1.792, -0.328, 65.287, 1.175],
      [-0.87, -0.404, 65.49, 0.97],
      [0.58, 3.047, 65.271, 1.175],
      [-0.628, 3.11, 64.93, 1.258],
    ]) {
      crown(new Vector3(x, y, -s), w * 1.613, 3);
      plant(x, y, s, w, 0, 9);
      plant(x + 0.33, y - 0.047, s + 0.112, w * 0.57, 2, 6);
      if (y > -3)
        vine(
          new Vector3(x, y, -s),
          new Vector3(x + 0.26, y - w * 2.39, -s + 0.69),
          0.23,
          0.019,
          21,
          true,
        );
    }
    // Ferns follow the top of the cliff and fine roots hang past the lip.
    for (const { x, s, top, width, depth } of ledges) {
      const size = Math.min(0.91, width * 0.791);
      const ledge = s - depth * 0.63;
      plant(x, top - 0.082, ledge, size, 0, 9);
      plant(x + 0.172, top - 0.136, ledge + 0.21, size * 0.726, 2, 7);
      for (let j = 0; j < 3; j++) {
        const start = new Vector3(
          x + wild() * width * 0.42,
          top - 0.103,
          -ledge,
        );
        const end = start
          .clone()
          .add(
            new Vector3(
              0.29 * wild(),
              -size * (1.68 + 2.55 * rand()),
              depth * (0.685 + 0.187 * rand()),
            ),
          );
        if (Math.abs(x) > 1.642) {
          garden.hang(
            new Vector3(start.x, top - 0.25, -s + depth * 1.14),
            size * (1.277 + 0.417 * j + 0.603 * Math.sin(2.4 * x + j)),
            j * 0.39 - 0.57,
            (j + Math.floor(Math.abs(x) * 2.1)) % 3,
          );
        }
        vine(start, end, 0.135, 0.009 + 0.019 * rand(), 19 + j, true);
      }
    }
    // Both branches start inside the real trunks, above their buttress roots.
    const gorgeFig = fig(9.77, 18.96, 12.41, 0.84, -1.676);
    crown(gorgeFig[15], 3.62, 9);
    crown(gorgeFig[14], 2.96, 7);
    const roosts = baskingLeaves(set, branches, perches);
    const bankFig = fig(-11.476, 23.849, 13.135, 0.892, 1.162);
    const high = landingBranch(branches, canopyFig[3], "macaw");
    const low = landingBranch(branches, bankFig[7], "toucan");
    rosette(high, 0.394);
    rosette(low, 0.568);
    garden.hang(low, 2.146, 0.421, 0);
    sites = {
      nectar,
      perches,
      roosts,
      macaw: trailFig[3],
      toucan: gorgeFig[7],
    };
  } else {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 49; i++) {
        const s = 7.685 + rand() * 22.88;
        const x = side * (7.842 + rand() * 6.523 + 0.46 * s);
        const y = Math.max(waterY - 0.25, coastline(x, s) - 0.043);
        if (i % 2 === 0)
          palm(
            x,
            y,
            s,
            4.466 + rand() * 6.67,
            -side * (1.77 + rand() * 3.41),
            wild() * 1.99,
          );
        crown(new Vector3(x, y, -s), 3.931 + rand() * 2.98, 5);
      }
      const far = side > 0 ? 1 : 0;
      palm(
        side * (6.37 + 0.53 * far),
        waterY - 0.203,
        19.83 + 0.421 * far,
        6.52 + 0.861 * far,
        -side * (3.23 + 0.82 * far),
        1.736,
        1.146 + 0.088 * far,
      );
      for (let i = 0; i < 5; i++) {
        const px = side * (6.41 + 0.5 * far + rand() * 2.9);
        const ps = 19.83 + rand() * 2.37;
        crown(new Vector3(px, waterY + 0.248, -ps), 1.3 + rand() * 1.14, 4);
        plant(px, waterY + 0.216, ps, 1.3, 0, 9);
      }
      palm(side * 9.51, waterY - 0.86, 18.86, 6.827, -side * 3.61, 1.51, 1.328);
      palm(
        side * 6.24,
        waterY - 1.44,
        14.18,
        6.58,
        -side * 2.446,
        1.576,
        1.109,
      );
    }
  }
  const material = wood(env, res);
  const trunks = new Mesh(branches.geometry(), material);
  scene.add(trunks);
  const shade = dusk ? undefined : groundcover(scene, env, res, camera);
  const sway = set.install(scene, camera);
  const fall = dusk ? undefined : fallingLeaves(scene, set.locate("heliconia"));
  return {
    sites,
    draw(frame: Frame, bottom = 0) {
      sway(true, 1, bottom);
      shade?.(true, 1, bottom);
      fall?.(frame);
    },
  };
}
