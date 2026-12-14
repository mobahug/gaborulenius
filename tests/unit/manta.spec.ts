import { test, expect } from "@playwright/test";
import {
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Vector3,
} from "three";
import { Swimmers } from "../../src/world/avoidance";
import { mantaShape } from "../../src/world/manta-shape";
import { rayWings } from "../../src/world/ray-wings";

let shape: BufferGeometry;
test.beforeAll(() => {
  shape = mantaShape();
});
function specimen() {
  return new Mesh(shape, new MeshBasicMaterial({ side: DoubleSide }));
}

test("the ray has a recessed forward-facing mouth with a lip on each side of the opening", () => {
  const body = specimen();
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1));
  for (const x of [-0.088, 0, 0.088]) {
    const face = (y: number) => {
      ray.ray.origin.set(x, y, 1);
      return ray.intersectObject(body)[0].point.z;
    };
    const throat = face(-0.006);
    expect(throat).toBeGreaterThan(0.13);
    for (const y of [0.039, -0.049])
      expect(face(y) - throat).toBeGreaterThan(0.084);
  }
  expect(body.geometry.index!.count / 3).toBeLessThan(35000);
});

test("the side of the head wraps smoothly around each cornea", () => {
  const body = specimen();
  const ray = new Raycaster();
  for (const side of [-1, 1]) {
    let last = 0;
    for (let i = 0; i <= 32; i++) {
      ray.set(
        new Vector3(side, 0.016, 0.298 + 0.002 * i),
        new Vector3(-side, 0, 0),
      );
      const x = ray.intersectObject(body)[0].point.x * side;
      if (i) expect(Math.abs(x - last)).toBeLessThan(0.0038);
      last = x;
    }
  }
});

// Only triangles crossing this vertical plane can meet any ray in the
// section. Keep the fine spacing needed to see the individual gill slits.
function sectionAt(x: number) {
  const indices = shape.index!,
    position = shape.attributes.position;
  const slice: number[] = [];
  for (let i = 0; i < indices.count; i += 3) {
    const a = indices.getX(i),
      b = indices.getX(i + 1),
      c = indices.getX(i + 2);
    const xa = position.getX(a),
      xb = position.getX(b),
      xc = position.getX(c);
    if (Math.min(xa, xb, xc) <= x && Math.max(xa, xb, xc) >= x)
      slice.push(a, b, c);
  }
  const mesh = specimen();
  mesh.geometry = new BufferGeometry()
    .setAttribute("position", position)
    .setIndex(slice);
  return mesh;
}

test("five paired gill covers rise out of the ventral surface", () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, 1, 0));
  for (const x of [-0.128, 0.128]) {
    const body = sectionAt(x);
    const section = Array.from({ length: 301 }, (_, i) => {
      ray.ray.origin.set(x, -1, 0.245 - i * 0.001);
      return ray.intersectObject(body)[0].point.y;
    });
    let count = 0,
      last = -100;
    for (let i = 8; i < section.length - 8; i++) {
      if (
        section[i] + 0.0024 < (section[i - 7] + section[i + 7]) * 0.5 &&
        i - last > 22
      ) {
        count++;
        last = i;
      }
    }
    expect(count).toBe(5);
  }
});

test("the remora holds on between the gills and trails clear of the belly", () => {
  const body = specimen();
  const ray = new Raycaster(new Vector3(), new Vector3(0, 1, 0));
  const gap = (t: number) => {
    ray.ray.origin.set(-0.017 + 0.038 * t, -1, 0.176 - 0.241 * t);
    const hits = ray.intersectObject(body);
    const pick = (kind: number) =>
      hits.filter(
        (h) => body.geometry.attributes.kind.getX(h.face!.a) === kind,
      );
    const skin = pick(0)[0].point.y;
    const fish = pick(7);
    expect(fish.length).toBeGreaterThanOrEqual(2);
    return skin - fish.at(-1)!.point.y;
  };
  expect(Math.abs(gap(0.14))).toBeLessThan(0.0028);
  expect(gap(0.78)).toBeGreaterThan(0.014);
});

test("a cruising ray glides high, then sweeps down without stretching the fin", () => {
  const fins = rayWings(new Group(), new Swimmers());
  const samples = 240;
  const heights: number[] = [];
  let longest = 0;
  for (let i = 0; i < samples; i++) {
    fins.sweep((2 * Math.PI * i) / samples, 0, 0);
    const ribs = fins.wing.slice(0, fins.count + 1);
    heights.push(ribs.at(-1)!.y);
    let length = 0;
    for (let k = 1; k < ribs.length; k++)
      length += Math.hypot(
        ribs[k].x - ribs[k - 1].x,
        ribs[k].y - ribs[k - 1].y,
      );
    longest = Math.max(longest, Math.abs(1 - fins.root - length));
  }
  const high = Math.max(...heights),
    low = Math.min(...heights);
  const amplitude = high - low;
  expect(longest).toBeLessThan(0.0001);
  // Fish et al. recorded a mean excursion of 1.43 m on a 3.5 m disc.
  expect(amplitude / 2).toBeGreaterThan(0.35);
  expect(amplitude / 2).toBeLessThan(0.475);
  expect(high).toBeGreaterThan(-1.22 * low);
  const coast = heights.filter((y) => y > high - 0.018 * amplitude).length;
  const dip = heights.filter((y) => y < low + 0.018 * amplitude).length;
  expect(coast).toBeGreaterThan(1.48 * dip);
});
