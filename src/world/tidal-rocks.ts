import { Color, type Material, Vector3 } from "three";
import { random, smooth, spline } from "../lib/math";
import { noise, ridge } from "./core";
import { lookout } from "./headland";
import { Instances } from "./instances";
import { Branches, stone, surface, surfaceSampler } from "./mesh";
import { beach } from "./route";

// The rising wall turns away from the visitor, around the open water
// the dolphins use, and back under the palm-topped end of the cape.
export function returnCliff() {
  const cape = lookout(true);
  const shore = spline([
    [0, 18, 38, -23],
    [0.132, 10.6, 47, -12],
    [0.219, 7.61, 52, -7.41],
    [0.317, 7.86, 56.11, -2.146],
    [0.421, 11.38, 62.76, -1.837],
    [0.521, 12.85, 69.28, -0.638],
    [0.603, 10.759, 75.137, -0.22],
    [0.73, cape.x + beach.x, cape.s - beach.z, 0.176],
    [0.84, 3.319, 80.67, -1.663],
    [1, -12, 96, -14],
  ]);
  const across = 114;
  const rows = Array.from({ length: across + 1 }, (_, i) => shore(i / across));
  return surface(across, 39, (u, v) => {
    const [x, s, top] = rows[Math.round(u * across)];
    const height = top - 46 * (1 - v) ** 1.57;
    const rift =
      ridge(47 * u + 0.12 * height, 1.67 * u + height * 0.426) - 0.42;
    const bed =
      ridge(5.4 * u - height * 0.42, 9.21 * u + height * 0.61) - 0.491;
    const crags = noise(108 * u + height * 0.67, 1.921 * height) - 0.54;
    const edge = smooth(0.52, 0.837, u);
    const foot = smooth(7, 29, -height);
    const face = 2.791 * rift + 1.936 * bed + 0.744 * crags + 2.251 * foot;
    const cap = smooth(0.87, 1, v);
    const lip = smooth(0.952, 1, v);
    return [
      x - (1 - edge) * face + 2.86 * lip,
      height + 0.61 * rift + 0.368 * crags + 0.74 * bed - cap * lip * 2.56,
      -s + edge * face - 2.32 * lip,
      u,
      v,
    ];
  });
}

// Rubble stays in one rock batch. The light, caustics and surface relief
// are the same ones used on the earlier reef.
export function returnShelf(material: Material) {
  const cliff = new Instances(returnCliff(), material);
  const matrix = cliff.put(0, 0, 0, 1, 1, 1, 0, 0, 0, 0.481, 0.535, 0.566);
  const ledges = new Instances(stone(8831, 2, 0.491), material);
  const rand = random(587);
  const sample = surfaceSampler(rand);
  for (let i = 0; i < 590; i++) {
    const { point: p, normal: n } = sample(cliff.geo, matrix);
    if (n.y < -0.151 || p.y < -34 || p.y > -0.361) continue;
    const w = 0.168 + 1.469 * rand() ** 1.87;
    const k = 0.443 + 0.26 * rand();
    ledges.put(
      p.x,
      p.y - 0.113 * w,
      p.z,
      w,
      w * (0.367 + 0.7 * rand()),
      w * 1.117,
      rand() * 3.14,
      0.271,
      0.092,
      k,
      k * 1.12,
      k,
    );
  }
  return { cliff, ledges };
}

// Small faults and branching roots break the contour on the shaded
// side. Sample the actual triangles so the roots cannot float free.
export function undercut(arch: Instances, rubble: Instances) {
  const rand = random(74143);
  const sample = surfaceSampler(rand);
  const roots = new Branches();
  const umber = new Color(0.521, 0.32, 0.19);
  const mid = arch.transforms[0].elements[12];
  for (let i = 0; i < 990; i++) {
    const { point: p, normal: n } = sample(arch.geo, arch.transforms[0]);
    if (p.y > -0.14 || p.y < -4.83 || n.y > 0.231) continue;
    const lateral = Math.abs(p.x - mid);
    const w =
      (0.027 + 0.281 * rand() ** 2) *
      (0.51 + 0.49 * smooth(0.28, 2.1, lateral));
    const k = 0.777 + 0.843 * rand();
    rubble.put(
      p.x,
      p.y,
      p.z,
      w,
      w * (0.41 + 0.84 * rand()),
      w * 0.886,
      rand() * 5.28,
      0.181,
      -0.16,
      k,
      k * 0.926,
      k * 0.769,
    );
    if (lateral < 0.671 || lateral > 2.42 || n.y > -0.246 || rand() > 0.116)
      continue;
    const spread = 0.18 + 0.783 * rand() ** 1.54;
    const l = spread * (0.637 + 0.474 * smooth(0.88, 1.6, lateral));
    const r = 0.009 + 0.023 * rand();
    const a = rand() * 6.28;
    const base = p.clone().addScaledVector(n, -0.065);
    const elbow = p.clone().addScaledVector(n, 0.084);
    const knee = elbow
      .clone()
      .add(new Vector3(0.045 * Math.cos(a), -0.383 * l, -0.073));
    const tip = knee
      .clone()
      .add(new Vector3(-0.085 * Math.sin(a), -0.587 * l, -0.162 * l));
    roots.limb(
      [base, elbow, knee, tip],
      [1.657 * r, r, 0.51 * r, 0.0009],
      5,
      umber,
    );
    const fork = knee.clone().lerp(tip, 0.46);
    fork.x += 0.094 * Math.cos(a);
    roots.limb(
      [knee, fork, tip.clone().add(new Vector3(0.151, 0.04, -0.067))],
      [r * 0.442, r * 0.24, 0.0007],
      4,
      umber,
    );
  }
  const filaments = new Instances(roots.geometry(), arch.material);
  filaments.put(0, 0, 0, 1, 1, 1, 0, 0, 0, 0.606, 0.392, 0.257);
  return filaments;
}
