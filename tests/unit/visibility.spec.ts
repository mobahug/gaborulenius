import { test, expect } from "@playwright/test";
import {
  BoxGeometry,
  Color,
  Frustum,
  InstancedMesh,
  Matrix4,
  PerspectiveCamera,
  Quaternion,
  Scene,
  ShaderMaterial,
  Vector3,
} from "three";
import { rigFixture } from "./rig-fixture";
import type { Mesh } from "three";
import { detailMix, visibility } from "../../src/world/detail";
import { Instances, visibleVolume } from "../../src/world/instances";
import { surface, surfaceSampler } from "../../src/world/mesh";

test("detail transitions are continuous and large objects keep detail longer", () => {
  let prior = 0,
    opacity = 1,
    largestStep = 0;
  for (let i = 0; i < 800; i++) {
    const d = i * 0.019;
    const t = detailMix(d, 5, 0.3),
      fade = visibility(d, 12, 0.3);
    largestStep = Math.max(largestStep, t - prior, opacity - fade);
    if (t < prior || fade > opacity || t < 0 || t > 1 || fade < 0 || fade > 1)
      throw Error("Non-monotonic coverage");
    prior = t;
    opacity = fade;
  }
  expect(prior).toBe(1);
  expect(opacity).toBe(0);
  expect(largestStep).toBeLessThan(0.02);
  expect(visibility(110, Infinity, 1)).toBe(1);
  expect(detailMix(6, 5, 0.18)).toBeGreaterThan(detailMix(6, 5, 1.66));
});

test("both draws cover the same object through a change in resolution", () => {
  const scene = new Scene(),
    cam = new PerspectiveCamera(65, 1.7, 0.1, 90);
  const material = new ShaderMaterial(),
    model = new BoxGeometry(1, 1, 1);
  const items = new Instances(model, material);
  const middle = 4 + 2.7 * Math.sqrt(0.75);
  items.put(0, 0, -middle, 1, 1, 1, 0.363, 0, 0, 0.674, 0.51, 0.49);
  items.put(0, 0, 21, 1, 1, 1, 0.124);
  items.put(26, 0, -13, 1, 1, 1, 0.124);
  const draw = items.passage(scene, cam, {
    distant: new BoxGeometry(),
    changeAt: 4,
    maxDistance: 18,
    castOn: 5,
  });
  const [near, far, caster] = scene.children as InstancedMesh[];
  draw();
  expect(near.count).toBe(1);
  expect(far.count).toBe(1);
  expect(caster.count).toBe(2);
  expect(caster.layers.isEnabled(5)).toBe(true);
  expect(caster.layers.isEnabled(0)).toBe(false);
  expect(near.geometry.attributes.position).toBe(model.attributes.position);
  const weight = (m: InstancedMesh) =>
    m.geometry.attributes.instanceCover.getX(0);
  expect(weight(near)).toBeCloseTo(0.5);
  expect(weight(far)).toBeCloseTo(-0.5);
  expect(near.instanceMatrix.array.slice(0, 16)).toEqual(
    far.instanceMatrix.array.slice(0, 16),
  );
  expect(Array.from(near.instanceColor!.array.slice(0, 3))).toEqual(
    Array.from(far.instanceColor!.array.slice(0, 3)),
  );
  let change = 0,
    previous = weight(near);
  for (let i = 1; i <= 38; i++) {
    cam.position.z = -i * 0.024;
    draw();
    const t = weight(near);
    change = Math.max(change, t - previous);
    expect(t - weight(far)).toBeCloseTo(1);
    previous = t;
  }
  expect(change).toBeGreaterThan(0);
  expect(change).toBeLessThan(0.019);
  draw(false);
  expect(near.visible || far.visible).toBe(false);
  expect(caster.visible).toBe(true);
  draw(true);
  expect(near.visible && far.visible).toBe(true);
  cam.position.z = 19;
  draw();
  expect(near.count + far.count).toBe(0);
  // The third caster is now close enough to shade the view.
  expect(caster.count).toBe(3);
  cam.position.z = -24;
  draw();
  expect(caster.count).toBe(0);
  cam.rotation.y = Math.PI * 0.5;
  draw();
  expect(caster.count).toBe(3);
});

test("a camera move only uploads changed instances and their fading coverage", () => {
  const scene = new Scene(),
    cam = new PerspectiveCamera(65, 1.6, 0.1, 80);
  const items = new Instances(new BoxGeometry(), new ShaderMaterial());
  // One stable placement, one that straddles the LOD band, one far out of frame.
  for (const [x, z] of [
    [0, -3],
    [0, -9],
    [40, -8],
  ])
    items.put(x, 0, z, 1, 1, 1, 0, 0, 0, 0.7, 0.5, 0.3);
  const draw = items.passage(scene, cam, {
    distant: new BoxGeometry(),
    changeAt: 6.5,
    maxDistance: 27,
  });
  const [near, far] = scene.children as InstancedMesh[];
  draw();
  const version = () =>
    [near, far].flatMap((m) => [
      m.instanceMatrix.version,
      m.instanceColor!.version,
    ]);
  expect([near.count, far.count]).toEqual([2, 1]);
  const start = version();
  const weight = near.geometry.getAttribute("instanceCover");
  const opacity = weight.getX(1);
  cam.position.z = -0.12;
  draw();
  expect(weight.getX(1)).toBeGreaterThan(opacity);
  expect(version()).toEqual(start);
  // Walk past the first instance. The second now fills the first slot.
  near.instanceMatrix.clearUpdateRanges();
  near.instanceColor!.clearUpdateRanges();
  cam.position.z = -5;
  draw();
  expect([near.count, far.count]).toEqual([1, 0]);
  expect(near.instanceMatrix.updateRanges).toEqual([{ start: 0, count: 16 }]);
  expect(near.instanceColor!.updateRanges).toEqual([{ start: 0, count: 3 }]);
  const placed = new Matrix4();
  near.getMatrixAt(0, placed);
  expect(placed.elements[14]).toBe(-9);
  expect(weight.getX(0)).toBe(1);
  cam.position.z = 0;
  draw();
  expect([near.count, far.count]).toEqual([2, 1]);
  near.getMatrixAt(0, placed);
  expect(placed.elements[14]).toBe(-3);
  near.getMatrixAt(1, placed);
  expect(placed.elements[14]).toBe(-9);
  expect(weight.getX(1)).toBe(opacity);
});

test("the submerged frustum includes the full wet strip at any field of view", () => {
  const cam = new PerspectiveCamera(68, 0.46, 0.03, 67);
  cam.position.set(-0.35, -4, -1);
  cam.rotation.set(0.143, 0.3, -0.05);
  cam.updateMatrixWorld();
  const original = cam.projectionMatrix.clone();
  const point = new Vector3(),
    volume = new Frustum(),
    matrix = new Matrix4();
  for (const height of [0.008, 0.16, 0.51, 0.74, 0.98, 1]) {
    visibleVolume(cam, height, matrix, volume);
    for (const z of [-0.57, 0.32, 0.992]) {
      for (const x of [-0.95, 0, 0.93]) {
        expect(
          volume.containsPoint(
            point.set(x, height * 2 - 1 - 0.001, z).unproject(cam),
          ),
        ).toBe(true);
        expect(
          volume.containsPoint(
            point.set(x, height * 2 - 1 + 0.001, z).unproject(cam),
          ),
        ).toBe(false);
      }
    }
  }
  expect(cam.projectionMatrix.equals(original)).toBe(true);
});

test("tufts use the transformed rock normal and keep their roots on its surface", () => {
  const stone = surface(1, 1, (u, v) => [u, 0, v, u, v]);
  const rotation = new Quaternion().setFromAxisAngle(
    new Vector3(1, 0, 0),
    0.67,
  );
  const world = new Matrix4().compose(
    new Vector3(-2, 0.369, 3.8),
    rotation,
    new Vector3(1.7, 0.94, 0.363),
  );
  const sample = surfaceSampler(() => 0.251);
  const { point, normal } = sample(stone, world);
  const expected = new Vector3(1 / 3, 0, 1 / 3).applyMatrix4(world);
  expect(point.distanceTo(expected)).toBeLessThan(1e-6);
  expect(
    normal.distanceTo(new Vector3(0, 1, 0).applyQuaternion(rotation)),
  ).toBeLessThan(1e-6);
  const roots = new Instances(stone, new ShaderMaterial());
  roots.align(
    point,
    normal,
    new Vector3(0.66, 0.34, 0.41),
    0.374,
    new Color(1, 1, 1),
  );
  const m = roots.transforms[0];
  expect(new Vector3().setFromMatrixPosition(m).distanceTo(point)).toBeLessThan(
    1e-6,
  );
  expect(
    new Vector3(0, 1, 0).transformDirection(m).distanceTo(normal),
  ).toBeLessThan(1e-6);
});

test("the upper strip discards submerged geometry but keeps shadow casters", () => {
  const scene = new Scene(),
    cam = new PerspectiveCamera(66, 0.57, 0.04, 90);
  const items = new Instances(
    new BoxGeometry(0.1, 0.1, 0.1),
    new ShaderMaterial(),
  );
  items.put(0, 3, -7, 1, 1, 1, 0);
  items.put(0, -3, -7, 1, 1, 1, 0);
  const draw = items.passage(scene, cam, { castOn: 5 });
  const [visible, casters] = scene.children as InstancedMesh[];
  draw(true, 1, 0);
  expect(visible.count).toBe(2);
  draw(true, 1, 0.6);
  expect([visible.count, casters.count]).toEqual([1, 2]);
  expect(visible.instanceMatrix.array[13]).toBe(3);
  draw(true, 1, 0.98);
  expect([visible.count, casters.count]).toEqual([0, 2]);
  draw(true, 1, 0);
  expect(visible.count).toBe(2);
});

test("distant reef fish keep the near mesh's coordinate frame with fewer triangles", async () => {
  const v = new Vector3();
  for (const name of [
    "clownfish",
    "butterflyfish",
    "idol",
    "parrotfish",
  ] as const) {
    const { asset } = await rigFixture(name);
    asset.scene.updateMatrixWorld(true);
    const near = asset.scene.getObjectByName("near") as Mesh;
    const far = asset.scene.getObjectByName("distant") as Mesh;
    expect(far, name).toBeDefined();
    expect(near.matrixWorld.equals(far.matrixWorld)).toBe(true);
    const bounds = (m: Mesh) => {
      const { index, attributes } = m.geometry;
      const lo = new Vector3(Infinity, Infinity, Infinity),
        hi = lo.clone().negate();
      for (let i = 0; i < index!.count; i++) {
        v.fromBufferAttribute(attributes.position, index!.getX(i)).applyMatrix4(
          m.matrixWorld,
        );
        lo.min(v);
        hi.max(v);
      }
      return { lo, hi, count: index!.count };
    };
    const a = bounds(near),
      b = bounds(far);
    const span = a.hi.z - a.lo.z;
    expect(b.count / a.count, name).toBeLessThan(0.273);
    expect(b.lo.distanceTo(a.lo) / span, name).toBeLessThan(0.029);
    expect(b.hi.distanceTo(a.hi) / span, name).toBeLessThan(0.029);
  }
});
