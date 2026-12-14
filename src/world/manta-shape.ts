import { BufferAttribute, BufferGeometry, Color, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mix, smooth, spline } from "../lib/math";
import { Branches, surface } from "./mesh";

// Sections through an oceanic manta, measured in half spans, nose along +Z.
// Distance from the spine, leading edge, trailing edge, depth above/below
// the wing plane. The shoulders turn sharply just behind the eyes.
const outline = spline([
  [0, 0.385, -0.456, 0.117, 0.109],
  [0.047, 0.383, -0.417, 0.111, 0.107],
  [0.129, 0.387, -0.358, 0.092, 0.098],
  [0.176, 0.382, -0.326, 0.074, 0.081],
  [0.199, 0.36, -0.312, 0.068, 0.071],
  [0.213, 0.324, -0.303, 0.062, 0.068],
  [0.226, 0.269, -0.295, 0.061, 0.059],
  [0.276, 0.235, -0.263, 0.049, 0.046],
  [0.403, 0.196, -0.194, 0.033, 0.027],
  [0.593, 0.124, -0.117, 0.023, 0.017],
  [0.816, 0.032, -0.077, 0.012, 0.0096],
  [0.944, -0.021, -0.068, 0.006, 0.0047],
  [0.987, -0.044, -0.065, 0.0031, 0.003],
  [1, -0.059, -0.059, 0, 0],
]);

// Cambered cross section with a thin trailing edge and rounded nose.
// The two lengthwise creases on the crown soften toward the wing roots.
function foil(w: number, t: number, depth: number, above: boolean) {
  const section = Math.pow(t, 0.736) * Math.pow(1 - t, 0.37) * 2.02;
  const camber =
    (0.013 + 0.016 * smooth(0.126, 0.341, w)) * Math.sin(Math.PI * t) * (1 - w);
  const channel = Math.exp(-(((w - 0.056) / 0.027) ** 2));
  const skull = channel * smooth(0.41, 0.793, t) * 0.009;
  return camber + (above ? depth * section - skull : -depth * section);
}

function labelPart(geo: BufferGeometry) {
  geo.setAttribute("kind", geo.getAttribute("info"));
  geo.deleteAttribute("info");
  return geo;
}

// A row runs from the centre of the back to the wing tip. Wrap the rows
// right through the lips into a recessed throat and back along the belly.
// The second position and normal describe the open, feeding posture.
const cheek = 0.925;
const cap = [
  // chord fraction, lip height, throat depth, jaw weight
  [cheek, 1, 0, 1],
  [0.96, 0.848, 0, 0.92],
  [0.984, 0.672, 0, 0.84],
  [0.997, 0.499, 0, 0.76],
  [1, 0.338, 0, 0.651],
  [0.996, 0.245, 0.001, 0.502],
  [0.971, 0.225, 0.02, 0.4],
  [0.912, 0.254, 0.066, 0.288],
  [0.853, 0.19, 0.096, 0.178],
  [0.811, 0.11, 0.119, 0.099],
  [0.798, 0, 0.128, 0],
  [0.811, -0.11, 0.119, -0.099],
  [0.853, -0.19, 0.096, -0.178],
  [0.912, -0.254, 0.066, -0.288],
  [0.971, -0.225, 0.02, -0.4],
  [0.996, -0.245, 0.001, -0.502],
  [1, -0.338, 0, -0.651],
  [0.997, -0.499, 0, -0.76],
  [0.984, -0.672, 0, -0.84],
  [0.96, -0.848, 0, -0.92],
  [cheek, -1, 0, -1],
];

// Carry the cheek up to the eye. Only the exposed lens and its short
// raised rim need additional rings, so no ball projects from the head.
function cheekWidth(x: number, y: number, z: number) {
  const w = Math.abs(x);
  if (w < 0.145 || w > 0.224 || z < 0.26) return x;
  const r = Math.hypot(z - 0.33, y - 0.016);
  const orbit = 0.2216 - 5.4 * r * r;
  const blend = smooth(0.145, 0.195, w) * (1 - smooth(0.012, 0.065, r));
  return Math.sign(x) * mix(w, Math.max(w, orbit), blend);
}

function lens(side: number) {
  const profile = [
    [0.027, 0.206],
    [0.0198, 0.215],
    [0.0168, 0.2214],
    [0.0144, 0.2223],
    [0.0128, 0.2216],
    [0.0118, 0.2226],
    [0.0104, 0.2249],
    [0.0084, 0.2265],
    [0.006, 0.2276],
    [0.003, 0.2281],
    [0, 0.2283],
  ];
  return labelPart(
    surface(28, profile.length - 1, (u, v) => {
      const a = side * u * 2 * Math.PI;
      const [r, x] = profile[Math.round(v * (profile.length - 1))];
      return [
        side * x,
        0.016 + 0.946 * r * Math.sin(a),
        0.33 + r * Math.cos(a),
        u,
        v,
        3,
      ];
    }),
  );
}

// Subdivide the steep change of curvature beside each eye without
// increasing tessellation across the entire disc.
const span = Array.from(
  { length: 65 },
  (_, i) => i / 64 - 0.094 * Math.sin((Math.PI * i) / 32),
);
span.push(0.151, 0.182, 0.197, 0.202, 0.21, 0.2135, 0.216, 0.219, 0.222);
span.sort((a, b) => a - b);

// Both feeding poses use the same triangles. Only the lips, throat and
// cephalic fins change, so build the disc once and reuse the fixed surfaces.
function feedingPose(geometry: BufferGeometry, open = geometry) {
  geometry.setAttribute("fedPosition", open.getAttribute("position"));
  geometry.setAttribute("fedNormal", open.getAttribute("normal"));
  return geometry;
}

function disc() {
  const n = 2 * (span.length - 1),
    rows = 28,
    ring = rows * 2 + cap.length - 1;
  const sections = span.map((w) => {
    const [front, rear, high, low] = outline(w);
    const gap = Math.pow(1 - Math.pow(Math.min(1, w / 0.151), 3), 0.741);
    return {
      w,
      front,
      rear,
      high,
      low,
      gap,
      upper: foil(w, cheek, high, true),
      lower: foil(w, cheek, low, false),
      rim: 0.003 + 0.012 * smooth(0.063, 0.148, w),
    };
  });
  const lips = cap.map(([chord, rise, cavity, weight], j) => {
    const phase = (j * Math.PI) / (cap.length - 1);
    const blend = Math.sin(phase);
    const round = cheek + (1 - cheek) * blend;
    const curve = Math.cos(
      (Math.min(j, cap.length - 1 - j) * Math.PI) / (cap.length - 1),
    );
    const jaw =
      (0.37 + 0.63 * smooth(0, 0.27, Math.abs(weight))) *
      (1 - 0.59 * smooth(0.69, 1, Math.abs(weight))) *
      smooth(0, 0.25, Math.abs(weight));
    return { chord, rise, cavity, weight, blend, round, curve, jaw };
  });
  const chord = Array.from(
    { length: rows },
    (_, k) => cheek * Math.pow(k / rows, 1.08),
  );
  const open = new BufferAttribute(
    new Float32Array(3 * (n + 1) * (ring + 1)),
    3,
  );
  const shell = surface(n, ring, (u, v) => {
    const i = Math.round(u * n),
      j = Math.round(v * ring);
    const sector = sections[Math.abs(i - n / 2)];
    const { w, front, rear, high, low, gap } = sector;
    const x = i < n / 2 ? -w : w;
    const above = j < ring / 2;
    const motion = above ? 0.016 : -0.041;
    const k = Math.min(j, ring - j);
    let y, z, t, weight, dy, dz;
    if (k < rows) {
      t = chord[k];
      weight = above ? 1 : -1;
      y = foil(w, t, above ? high : low, above);
      z = mix(rear, front, t);
      dy = gap * motion * smooth(0.68, 1, t) * 0.474;
      dz = 0;
    } else {
      const lip = lips[j - rows];
      t = mix(lip.round, lip.chord, gap);
      weight = lip.weight;
      const rim = above ? sector.upper : sector.lower;
      const rest = rim * Math.abs(lip.rise) - sector.rim * lip.blend;
      y = mix(rim * lip.curve, rest, gap);
      z = mix(rear, front, t) - 0.168 * lip.cavity * gap;
      dy = motion * lip.jaw * gap;
      dz = -0.011 * gap * lip.blend;
    }
    const width = cheekWidth(x, y, z);
    open.setXYZ(
      j * (n + 1) + i,
      gap ? cheekWidth(x, y + dy, z + dz) : width,
      y + dy,
      z + dz,
    );
    return [width, y, z, t, weight, 0];
  });
  const feeding = new BufferGeometry()
    .setIndex(shell.index)
    .setAttribute("position", open);
  feeding.computeVertexNormals();
  return feedingPose(labelPart(shell), feeding);
}

// Each gill has a rounded, overhanging leading lip which returns into
// a narrow dark slit. The two rows converge toward the abdomen.
function gills(side: number, row: number) {
  const edge = [
    [0.036, -0.002],
    [0.029, 0.0008],
    [0.016, 0.0024],
    [0.006, 0.0044],
    [0, 0.0063],
    [-0.003, 0.0056],
    [-0.005, 0.0028],
    [-0.009, -0.002],
  ];
  return labelPart(
    surface(22, edge.length - 1, (u, v) => {
      const along = side > 0 ? u : 1 - u;
      const w = 0.051 + 0.008 * row + along * (0.183 - 0.021 * row);
      const [front, rear, , depth] = outline(w);
      const [offset, height] = edge[Math.round(v * (edge.length - 1))];
      const bow = 0.039 * (along - 0.5) + 0.016 * Math.sin(Math.PI * along);
      const z = 0.189 - 0.051 * row + bow + offset;
      const t = (z - rear) / (front - rear);
      const fade = smooth(0, 0.14, along) * (1 - smooth(0.81, 1, along));
      const y = foil(w, t, depth, false) - height * fade + 0.0029 * (1 - fade);
      return [side * w, y, z, along, v, 4];
    }),
  );
}

// A cephalic fin is a fleshy scroll. Opening the scroll widens the
// feeding funnel and shows the pale interior along its lower edge.
function lobe(side: number, open: number) {
  return labelPart(
    surface(36, 28, (u, v) => {
      const a = 2 * Math.PI * side * v;
      const c = Math.cos(a),
        s = Math.sin(a);
      const roll = smooth(0.023, 0.483, u),
        lip = smooth(0.135, 0.618, u);
      const curl = 1.28 + 1.559 * roll - open * lip * 1.996;
      const edge = c * curl - 0.26 + 0.257 * u + open * 0.918 * lip;
      const radius = (0.089 - 0.03 * u) / curl + (0.019 - 0.012 * u) * s;
      const taper = Math.pow(1 - u ** 1.386, 0.554);
      const dx = mix(0.047 * c, radius * Math.sin(edge), roll);
      const dy = mix(0.045 * s, radius * Math.cos(edge), roll);
      const x =
        0.148 +
        0.021 * Math.sin(Math.PI * u) -
        0.015 * lip +
        0.036 * lip * open;
      const y =
        -0.006 -
        0.034 * smooth(0.019, 0.742, u) +
        0.012 * lip -
        0.044 * open * lip;
      const z =
        0.267 + 0.322 * u + (0.012 + 0.024 * open) * c * Math.sin(Math.PI * u);
      return [side * (x + taper * dx), y + taper * dy, z, u, s, 2];
    }),
  );
}

function dorsal() {
  return labelPart(
    surface(24, 16, (u, v) => {
      const a = -2 * Math.PI * u;
      const z =
        -0.296 -
        0.126 * v -
        0.015 * Math.sin(v * Math.PI) +
        0.096 * (1 - v ** 1.55) * Math.cos(a);
      const y = 0.019 + 0.13 * v;
      const x = 0.014 * (1 - v) * Math.sin(a);
      return [x, y, z, u, v, 5];
    }),
  );
}
function pelvic(side: number) {
  return labelPart(
    surface(22, 16, (u, v) => {
      const a = Math.PI * 2 * side * v;
      const taper = Math.sqrt(1 - u * u);
      const x = 0.067 - 0.02 * u + 0.039 * taper * Math.cos(a);
      const z = -0.303 - 0.173 * u + 0.029 * taper * Math.cos(a);
      return [
        side * x,
        -0.018 - 0.016 * u - 0.012 * taper * Math.sin(a),
        z,
        u,
        v,
        6,
      ];
    }),
  );
}

function whip() {
  const parts = new Branches(),
    white = new Color(1, 1, 1);
  const tail = Array.from(
    { length: 42 },
    (_, i) => new Vector3(0, -0.013 - i * 0.00163, -0.345 - i * 0.0275),
  );
  parts.tube(
    tail,
    tail.map(
      (_, i) => 0.0023 + 0.023 * Math.exp(-i * 0.257) + 0.0033 * (1 - i / 41),
    ),
    9,
    white,
    1,
    1,
  );
  const fins = parts.geometry();
  fins.deleteAttribute("color");
  return fins;
}

// A striped remora between the gill rows. Its adhesive disc follows the
// host's ventral contour, leaving the peduncle free to move in the flow.
function remora() {
  const profile = spline([
    [0, 0.0036, 0.0015],
    [0.041, 0.009, 0.006],
    [0.112, 0.0104, 0.008],
    [0.293, 0.0099, 0.0095],
    [0.493, 0.0078, 0.0091],
    [0.856, 0.002, 0.0032],
    [0.963, 0.001, 0.017],
    [1, 0, 0.019],
  ]);
  function vertex(t: number, dx: number, dy: number, band: number) {
    const x = -0.017 + 0.038 * t,
      z = 0.176 - 0.241 * t;
    const [front, rear, , depth] = outline(Math.abs(x));
    const belly = foil(Math.abs(x), (z - rear) / (front - rear), depth, false);
    const y = belly - 0.0072 - 0.051 * t * t;
    return [
      x + dx,
      y + dy,
      z + 0.016 * smooth(0.908, 1, t) * (1 - band * band),
      t,
      band,
      7,
    ];
  }
  const parts = [
    labelPart(
      surface(28, 14, (u, v) => {
        const a = 2 * Math.PI * v;
        const [radius, h] = profile(u);
        return vertex(u, radius * Math.cos(a), h * Math.sin(a), Math.sin(a));
      }),
    ),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      labelPart(
        surface(9, 3, (u, v) => {
          const reach = v * (0.017 + 0.005 * Math.sin(Math.PI * u) - 0.007 * u);
          const t = 0.236 + 0.128 * u + v * (0.154 - 0.067 * u);
          return vertex(t, side * (0.006 + reach), 0.001 - 0.009 * v, 2 + v);
        }),
      ),
    );
    parts.push(
      labelPart(
        surface(12, 2, (u, v) => {
          const h = profile(0.456 + 0.382 * u)[1];
          const edge = 0.009 * v * (1 - u) * smooth(0, 0.224, u);
          return vertex(
            0.456 + 0.382 * u + 0.033 * v,
            0,
            side * (h * 0.749 + edge),
            2 + v,
          );
        }),
      ),
    );
  }
  return parts;
}

export function mantaShape() {
  const feeding = [disc()];
  const fixed = [dorsal(), whip(), ...remora()];
  for (const side of [-1, 1]) {
    feeding.push(feedingPose(lobe(side, 0), lobe(side, 1)));
    fixed.push(pelvic(side), lens(side));
    for (let row = 0; row < 5; row++) fixed.push(gills(side, row));
  }
  return mergeGeometries([
    ...feeding,
    ...fixed.map((part) => feedingPose(part)),
  ]);
}
