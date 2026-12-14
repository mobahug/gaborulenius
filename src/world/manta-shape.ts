import { Color, Vector3, type BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mix, smooth } from "../lib/math";
import { Branches, surface } from "./mesh";

// Roll the two sides of a ribbon towards one another around the front
// of the head. The outer, darker surface wraps around a pale lining.
function cephalicFin(side: number) {
  return surface(32, 30, (u, v) => {
    const a = 2 * Math.PI * side * v;
    const s = Math.sin(a),
      c = Math.cos(a);
    const roll = smooth(0.087, 0.57, u);
    const curl = c * (1.22 + 0.982 * roll) + 0.234;
    const taper = 1 - 0.441 * u - 0.531 * smooth(0.774, 1, u);
    const radius = 0.051 + (0.013 - 0.008 * u) * s;
    const across = mix(0.064 * c, radius * Math.sin(curl), roll);
    const rise = mix(0.064 * s, radius * Math.cos(curl), roll);
    const x =
      0.136 + 0.028 * Math.sin(Math.PI * u) - 0.007 * u + across * taper;
    const y =
      0.009 -
      0.102 * smooth(0.07, 0.88, u) +
      0.052 * smooth(0.68, 1, u) +
      rise * taper;
    const z = 0.236 + 0.349 * u + 0.015 * c * Math.sin(Math.PI * u);
    return [side * x, y, z, u, s, 2];
  });
}
function labelPart(geo: BufferGeometry) {
  geo.setAttribute("kind", geo.getAttribute("info"));
  geo.deleteAttribute("info");
  return geo;
}

// U runs from one wingtip to the other. Each V ring closes over a foil.
// The cephalic lobes funnel into the mouth. The tail has its own sway.
export function mantaShape() {
  const disc = surface(94, 52, (u, v) => {
    const x = 2 * u - 1,
      w = Math.abs(x),
      a = v * 2 * Math.PI;
    const fin = 1 - Math.pow(w, 1.81);
    const head = 1 - smooth(0.097, 0.254, w);
    const tip = -0.077 - 0.12 * w;
    const nose = 0.372 + 0.018 * head - 0.126 * w - 0.443 * w * w;
    const rear =
      tip -
      (0.196 + 0.141 * Math.exp(-w * 13.9)) * fin +
      0.094 * Math.sin(Math.PI * w);
    const chord = 0.5 + 0.5 * Math.cos(a);
    const z = mix(rear, nose, chord);
    const span = 0.023 + 0.013 * (1 - w) + 0.066 * Math.exp(-w * w * 19.5);
    const thick = span * Math.pow(fin, 0.62) * (0.496 + 0.88 * chord);
    const camber = (0.012 + 0.019 * head) * Math.sin(chord * 3.14159) * fin;
    return [x, camber - thick * Math.sin(a), z, u, v, 0];
  });
  const parts = new Branches(),
    white = new Color(1, 1, 1);
  // A whip-like tail and a low, swept-back dorsal fin at its base.
  const tail = Array.from(
    { length: 25 },
    (_, i) => new Vector3(0, -0.013 - i * 0.0021, -0.324 - 0.046 * i),
  );
  parts.tube(
    tail,
    tail.map((_, i) => 0.004 + 0.024 * Math.exp(-i * 0.47)),
    8,
    white,
    1,
    1,
  );
  for (const s of [-1, 1]) {
    const v = (x: number, y: number, z: number) => new Vector3(s * x, y, z);

    // Blend the orbit into the head and close its outer face with a
    // convex cornea. The first ring sits inside the cephalic fin.
    const orbit = [
      v(0.162, 0.017, 0.294),
      v(0.182, 0.022, 0.315),
      v(0.197, 0.024, 0.322),
      v(0.207, 0.024, 0.33),
    ];
    const radii = [0.026, 0.036, 0.027, 0.02];
    for (let i = 0; i <= 7; i++) {
      const a = (i * Math.PI) / 14;
      orbit.push(v(0.214 + 0.0156 * Math.sin(a), 0.024, 0.33));
      radii.push(0.0181 * Math.cos(a));
    }
    parts.tube(orbit, radii, 24, white, 1, 3);
  }
  const dorsal = surface(10, 9, (u, v) => {
    const a = 2 * Math.PI * u;
    const z = -0.287 + 0.079 * (1 - v) * Math.cos(a) - 0.14 * v;
    return [0.013 * Math.sin(a) * (1 - v), 0.018 + v * 0.117, z, u, v, 0];
  });
  const appendages = parts.geometry();
  appendages.deleteAttribute("color");
  return mergeGeometries(
    [disc, dorsal, cephalicFin(-1), cephalicFin(1)]
      .map(labelPart)
      .concat(appendages),
  );
}
