import { sliceWork } from "./loading";
import { Color, Vector3 } from "three";
import { Instances } from "./instances";
import { surfaceSampler } from "./mesh";
import { random } from "../lib/math";
import { floor } from "./sand";
import type { hostAnemones } from "./anemones";
import { channel } from "./sea";
import type { Shape, Specimen } from "./resources";
import type { Environment } from "./core";
import { animalMaterial } from "./animal-material";
import { coralMaterial } from "./coral-material";
import { arms, branching, grass, tube } from "./coral";

const palette = [
  [1.052, 0.574, 0.271],
  [1.022, 0.817, 0.536],
  [0.959, 0.442, 0.361],
  [0.66, 0.517, 0.836],
  [0.735, 0.62, 0.417],
  [0.492, 0.629, 0.564],
  [0.714, 0.782, 0.435],
  [0.592, 0.398, 0.58],
  [0.946, 0.417, 0.235],
].map(([r, g, b]) => new Color(r, g, b));

// Half height relative to radius, depth and how much of the base to bury.
// The ratios follow the measured proportions of each of the nine scans.
const forms = [
  [0.76, 0.851, 0.49],
  [0.551, 0.859, 0.36],
  [0.727, 0.813, 0.737],
  [0.749, 0.742, 0.33],
  [0.613, 0.856, 0.574],
  [0.791, 0.939, 0.549],
  [0.597, 0.767, 0.688],
  [0.56, 1.127, 0.708],
  [0.724, 0.731, 0.471],
];

export async function colonies(
  stones: Instances[],
  shapes: Shape[],
  brain: Specimen | undefined,
  env: Environment,
  homes: ReturnType<typeof hostAnemones>,
) {
  const rand = random(328906);
  const sample = surfaceSampler(rand);
  const hard = coralMaterial(env, "colony");
  const branches = shapes.map(({ geometry }) => new Instances(geometry, hard));
  const dome =
    brain && new Instances(brain.geometry, animalMaterial(brain, "brain", env));
  const flags = new Instances(branching(), coralMaterial(env, "fan"));
  const sponge = new Instances(tube(13), coralMaterial(env, "sponge"));
  const polyps = new Instances(arms(), coralMaterial(env, "anemone"));
  const weeds = new Instances(grass(), coralMaterial(env, "grass"));
  const base = new Vector3(),
    axis = new Vector3(),
    size = new Vector3();
  const up = new Vector3(0, 1, 0),
    tint = new Color(),
    wet = new Color();
  function plant(p: Vector3, n: Vector3, r: number, id: number, color: Color) {
    const a = rand() * 6.283;
    const choice = rand();
    axis.copy(n).lerp(up, 0.273).normalize();
    tint.copy(color).multiplyScalar(0.837 + rand() * 0.366);
    if (choice < 0.042 && r > 0.196) {
      base.copy(p).addScaledVector(axis, -r * 0.19);
      flags.align(
        base,
        axis,
        size.set(r * 1.41, r * 1.787, r * 1.113),
        a,
        tint.clone(),
      );
    } else if (choice < 0.096 && r > 0.13) {
      const count = 3 + Math.floor(rand() * 5);
      const orange = rand() > 0.42;
      for (let i = 0; i < count; i++) {
        const angle = a + i * 2.39;
        const w = r * (0.114 + 0.13 * rand()),
          h = r * (0.739 + 1.153 * rand());
        const spread = i === 0 ? 0 : r * (0.14 + 0.291 * rand());
        base.copy(p).addScaledVector(axis, -0.266 * r);
        base.x += spread * Math.sin(angle);
        base.z += spread * Math.cos(angle);
        const lean = axis.clone();
        lean.x += 0.365 * Math.sin(angle);
        lean.z += 0.365 * Math.cos(angle);
        wet
          .setRGB(1.106, orange ? 0.431 : 0.31, orange ? 0.163 : 0.294)
          .multiplyScalar(0.784 + rand() * 0.386);
        sponge.align(
          base,
          lean.normalize(),
          size.set(w, h, w),
          angle,
          wet.clone(),
        );
      }
    } else if (choice < 0.136 && r > 0.159 && r < 0.434) {
      base.copy(p).addScaledVector(axis, -r * 0.123);
      polyps.align(base, axis, size.set(r, r * 1.017, r), a, tint.clone());
    } else if (choice < 0.168 && dome && r > 0.159) {
      base.copy(p).addScaledVector(axis, r * 0.241);
      dome.align(
        base,
        axis,
        size.set(r * 1.935, r * 1.176, r * 2.135),
        a,
        tint.clone(),
      );
    } else if (branches.length) {
      const [rise, depth, sink] = forms[id];
      const h = rise * r * (0.761 + 0.481 * rand());
      base.copy(p).addScaledVector(axis, h * (1 - sink));
      branches[id].align(
        base,
        axis,
        size.set(r, h, depth * r),
        a,
        tint.clone(),
      );
    }
  }
  // Corals settle on exposed upper and side faces. A patch tends to be
  // dominated by a single species and pigment, with occasional neighbours.
  const pause = sliceWork();
  for (const stone of stones) {
    await pause();
    for (const transform of stone.transforms) {
      const c = base.setFromMatrixPosition(transform);
      const distance = Math.abs(c.x - channel(-c.z));
      if (c.z > -5.57 || c.z < -21.46 || distance > 7.934) continue;
      const radius = size.setFromMatrixScale(transform).x;
      if (radius < 0.15) continue;
      const attempts = Math.ceil(
        Math.min(32, 3.8 + radius * 9.462) * (0.561 + rand() * 0.71),
      );
      const primary = Math.floor(rand() * branches.length);
      const region = Math.floor(rand() * palette.length);
      for (let j = 0; j < attempts; j++) {
        const { point: p, normal: n } = sample(stone.geo, transform);
        if (n.y < -0.148 || p.y < floor(p.x, -p.z) - 0.046 || p.y > -0.655)
          continue;
        const lateral = Math.abs(p.x - channel(-p.z));
        // The sheltered side of the arch is sand and rooted grasses.
        // Colonies first catch on the two seaward shoulders.
        if (
          lateral < 1.163 ||
          lateral > 6.858 ||
          -p.z < 7.32 + 0.596 * Math.sin(2.93 * p.x) - 0.739 * n.y
        )
          continue;
        const r =
          (0.118 + Math.min(1.041, radius) * 0.449) * (0.372 + rand() ** 1.56);
        if (p.y + 1.683 * r > -0.086 || lateral - r < 0.583) continue;
        const id =
          rand() < 0.631 ? primary : Math.floor(rand() * branches.length);
        const pigment =
          rand() < 0.746 ? region : Math.floor(rand() * palette.length);
        // Leave the fish a lane to the exposed tentacles.
        if (
          homes.some(
            (home) => home.crown.distanceToSquared(p) < (0.78 * r + 0.317) ** 2,
          )
        )
          continue;
        plant(p, n, r, id, palette[pigment]);
      }
    }
  }
  homes.forEach(({ root, up, radius: r, phase, pigment }) => {
    polyps.align(
      root,
      up,
      size.set(r * (1.02 + 0.184 * Math.cos(phase)), r, r),
      phase,
      pigment,
    );
  });
  for (let i = 0; i < 388; i++) {
    if (i % 48 === 0) await pause();
    const s = 1 + rand() * 19;
    const x = channel(s) + (rand() < 0.5 ? -1 : 1) * (1.271 + rand() * 3.716);
    const length = 0.154 + rand() * 0.35;
    const k = 0.718 + 0.347 * rand();
    for (let j = 0; j < 14; j++) {
      const px = x + (rand() - 0.5) * 0.49,
        along = s + (rand() - 0.5) * 0.351;
      const h = length * (0.587 + rand() * 0.911);
      weeds.put(
        px,
        floor(px, along) - 0.044,
        -along,
        0.017 + 0.024 * rand(),
        h,
        h,
        6.28 * rand(),
        0.876 * (rand() - 0.5),
        0.574 * (rand() - 0.5),
        0.331 * k,
        0.589 * k,
        0.287 * k,
      );
    }
  }
  const plants = branches.map((batch, i) => ({
    batch,
    distant: shapes[i].distant,
    changeAt: 1.602,
    maxDistance: 15.524,
  }));
  return [
    ...plants,
    ...(dome
      ? [
          {
            batch: dome,
            distant: brain?.distant,
            changeAt: 3.71,
            maxDistance: 13.33,
          },
        ]
      : []),
    { batch: sponge, distant: tube(6), changeAt: 3.71 },
    { batch: flags, distant: branching(true), changeAt: 4.29 },
    { batch: polyps, distant: arms(true), changeAt: 3.88, maxDistance: 12.62 },
    { batch: weeds, maxDistance: 14.81 },
  ];
}
