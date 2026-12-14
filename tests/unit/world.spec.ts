import { expect, test } from "@playwright/test";
import { stops, scenes } from "../../src/content/chapters";
import { follow, caption } from "../../src/scene/easing";
import { Instances } from "../../src/world/instances";
import { stone } from "../../src/world/mesh";
import { spray } from "../../src/world/spray";
import {
  crossing,
  immersion,
  opacity,
  progress,
  underWater,
} from "../../src/scene/timeline";
import { readFile } from "node:fs/promises";
import {
  MeshBasicMaterial,
  PerspectiveCamera,
  Vector3,
  Object3D,
  Ray,
} from "three";
import { bands } from "../../src/world/waterline";
import { resolution } from "../../src/world/resolution";
import { Swimmers, reefObstacles } from "../../src/world/avoidance";
import { environment } from "../../src/world/core";
import { height, length } from "../../src/world/bridge";
import { walk, waterY } from "../../src/world/route";
import { dive } from "../../src/world/sea";
import { tourDuration, tourPosition, timeAt } from "../../src/scene/tour";

test("nearby rocks share vertices without losing faces or smooth normals", () => {
  const geo = stone(341, 5, 0.725);
  // A subdivision of six on each of an icosahedron's twenty faces.
  const faces = 20 * 6 * 6;
  expect(geo.index?.count).toBe(faces * 3);
  expect(geo.attributes.position.count).toBe(faces / 2 + 2);
  const direction = new Vector3();
  const normals = geo.attributes.normal;
  let error = 0;
  for (let i = 0; i < normals.count; i++) {
    const length = direction.fromBufferAttribute(normals, i).length();
    error = Math.max(error, Math.abs(1 - length));
  }
  expect(error).toBeLessThan(1e-5);
});

test("every cut is continuous including the two water crossings", () => {
  for (const [p, depth] of [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 1],
    [4, 1],
    [5, 1],
    [6, 0],
  ])
    expect(immersion(p)).toBe(depth);
  for (const n of [1, 2, 3, 4, 5]) {
    const left = crossing(n - 0.0001),
      right = crossing(n + 0.0001);
    expect(left.amount === 1 ? left.b : left.a).toBe(
      right.amount === 1 ? right.b : right.a,
    );
  }
  expect(progress(750, [0, 500, 1500])).toBe(1.25);
  expect(progress(-1, [0, 500, 1500])).toBe(0);
  expect(progress(1800, [0, 500, 1500])).toBe(2);
  for (const p of [0.55, 1.5, 2.52, 3.54, 4.53, 5.51]) {
    expect(opacity(Math.round(p), p)).toBe(0);
  }
});

test("hovering never moves the camera, and deliberate drags only turn the view", () => {
  const env = environment();
  for (const aspect of [390 / 844, 1.6]) {
    const camera = new PerspectiveCamera(55, aspect, 0.05, 110);
    for (const p of [0, 0.83, 2, 2.52, 3.2, 4.14, 5.51, 6]) {
      const aim = p > 2.55 && p < 5.55 ? dive : walk;
      const frame = {
        p,
        time: 16.68,
        pointerX: 0,
        pointerY: 0,
        activity: 0,
        still: false,
      };
      aim(camera, frame, env);
      const eye = camera.position.clone(),
        base = camera.quaternion.clone();
      const hover = {
        ...frame,
        cursor: true,
        pointerX: 0.94,
        pointerY: -0.79,
        activity: 1,
      };
      aim(camera, hover, env);
      expect(camera.position.distanceTo(eye)).toBeLessThan(1e-8);
      expect(camera.quaternion.angleTo(base)).toBeLessThan(1e-6);
      aim(camera, { ...hover, yaw: 0.314, pitch: -0.114 }, env);
      expect(camera.position.distanceTo(eye)).toBeLessThan(1e-8);
      expect(camera.quaternion.angleTo(base)).toBeGreaterThan(0.21);
    }
  }
});

test("the camera walks over the deck and dives below the reef", () => {
  const env = environment();
  const camera = new PerspectiveCamera(55, 1, 0.045, 126);
  for (const aspect of [390 / 844, 1, 16 / 9, 32 / 9]) {
    camera.aspect = aspect;
    let xError = 0,
      yError = 0,
      steps = 0;
    for (let i = 0; i <= 300; i++) {
      const frame = {
        p: i / 120,
        time: i * 0.047,
        pointerX: Math.sin(i * 0.155),
        pointerY: Math.cos(i * 0.193),
        still: false,
        activity: 0,
      };
      walk(camera, frame, env);
      const s = -camera.position.z;
      if (s > 0 && s < length) {
        steps++;
        xError = Math.max(xError, Math.abs(camera.position.x));
        yError = Math.max(
          yError,
          Math.abs(camera.position.y - height(s) - 1.58),
        );
      }
    }
    expect(steps).toBeGreaterThan(110);
    expect(xError).toBeLessThan(0.24);
    expect(yError).toBeLessThan(0.17);
    expect(camera.position.y).toBeGreaterThan(waterY);
    let far = 0,
      depth = 0;
    for (let i = 0; i <= 300; i++) {
      const frame = {
        p: 2.55 + i / 100,
        time: i * 0.043,
        pointerX: 0,
        pointerY: 0,
        still: false,
        activity: 0,
      };
      dive(camera, frame, env);
      depth = Math.min(depth, camera.position.y);
      far = Math.min(far, camera.position.z);
    }
    expect(depth).toBeLessThan(-27);
    expect(far).toBeLessThan(-54);
  }
  expect(scenes.length).toBe(stops.length);
});

test("fixed waterfall landmarks stay straight through perspective projection", () => {
  const env = environment();
  const camera = new PerspectiveCamera(55, 1, 0.045, 126);
  let largestError = 0;
  for (const aspect of [390 / 844, 1, 16 / 9, 32 / 9]) {
    camera.aspect = aspect;
    for (let i = 0; i < 234; i++) {
      const frame = {
        p: i * 0.01,
        time: i * 0.03,
        pointerX: Math.sin(i * 0.17),
        pointerY: Math.cos(i * 0.13),
        still: false,
        activity: 1,
      };
      walk(camera, frame, env);
      const lip = i < 110 ? [6.78, 6.53, -24.273] : [5.3, 6.12, -65];
      const at = (y: number) => new Vector3(lip[0], y, lip[2]).project(camera);
      const a = at(waterY),
        b = at(lip[1]);
      for (let j = 1; j < 10; j++) {
        const point = at(waterY + ((lip[1] - waterY) * j) / 10);
        const area =
          (point.x - a.x) * (b.y - a.y) - (point.y - a.y) * (b.x - a.x);
        largestError = Math.max(
          largestError,
          Math.abs(area) / Math.hypot(b.x - a.x, b.y - a.y),
        );
      }
    }
  }
  expect(largestError).toBeLessThan(1e-8);
});

for (const name of ["humpback", "dolphin"])
  test(`the served ${name} has animated flukes, spine and independent flippers`, async () => {
    const file = await readFile(`public/models/${name}.glb`);
    expect(file.toString("utf8", 0, 4)).toBe("glTF");
    const metadata = JSON.parse(
      file.toString("utf8", 20, 20 + file.readUInt32LE(12)),
    );
    const channels = metadata.animations[0].channels;
    expect(metadata.skins[0].joints.length).toBeGreaterThanOrEqual(
      name === "humpback" ? 11 : 10,
    );
    expect(metadata.meshes[0].primitives[0].attributes).toEqual(
      expect.objectContaining({
        JOINTS_0: expect.any(Number),
        WEIGHTS_0: expect.any(Number),
      }),
    );
    const keys = channels
      .filter((c: { target: { path: string } }) => c.target.path === "rotation")
      .map(
        (c: { target: { node: number } }) => metadata.nodes[c.target.node].name,
      );
    expect(keys).toEqual(
      expect.arrayContaining([
        "Flukes",
        "Peduncle",
        "Pectoral.L",
        "Pectoral.R",
        "Chest",
      ]),
    );
  });

test("render resolution drops only on sustained overload and recovers after headroom", () => {
  const measure = resolution();
  let stamp = 0,
    scale = 1;
  function sample(step: number, count: number) {
    for (let i = 0; i < count; i++) scale = measure((stamp += step));
    return scale;
  }
  expect(sample(1 / 60, 120)).toBe(1);
  expect(sample(0.067, 2)).toBe(1);
  expect(sample(1 / 30, 150)).toBe(1);
  expect(sample(1 / 25, 104)).toBeLessThan(1);
  expect(sample(1 / 18, 360)).toBe(0.59);
  expect(sample(1 / 60, 180)).toBe(0.59);
  expect(sample(1 / 60, 5200)).toBe(1);
});

test("a busy crossing adjusts detail promptly and ignores a single missed frame", () => {
  const measure = resolution();
  let time = 0;
  const tick = (step: number) => measure((time += step));
  for (let i = 0; i < 60; i++) tick(1 / 60);
  expect(tick(0.098)).toBe(1);
  for (let i = 0; i < 36; i++) tick(1 / 60);
  expect(tick(1 / 60)).toBe(1);
  // A missed refresh every fourth frame averages 48 Hz.
  for (let i = 0; i < 83; i++) tick(i % 4 === 0 ? 1 / 30 : 1 / 60);
  expect(tick(1 / 60)).toBe(0.84);
  for (let i = 0; i < 120; i++) tick(1 / 60);
  expect(tick(1 / 60)).toBe(0.84);
});

test("a fish turns away on either side of a rock, even across a grid cell boundary", () => {
  const rocks = new Instances(stone(144), new MeshBasicMaterial());
  rocks.put(0, -4, -12, 1, 1, 1, 0);
  const avoid = reefObstacles([rocks]);
  function detour(x: number, z: number) {
    const force = new Vector3();
    avoid(new Vector3(x, -4, z), force, 0.2);
    return force;
  }
  expect(detour(-0.67, -12).x).toBeLessThan(0);
  expect(detour(0.67, -12).x).toBeGreaterThan(0);
  expect(detour(0, -12.63).z).toBeLessThan(0);
  expect(detour(0, -11.37).z).toBeGreaterThan(0);
  expect(detour(4, -12).length()).toBe(0);
  expect(detour(0, -36).length()).toBe(0);
});

function testWhale(swimmers: Swimmers, model: Object3D) {
  swimmers.segment(
    model,
    new Vector3(0, 0, -5.89),
    new Vector3(0, 0.42, 5.89),
    1.63,
  );
  for (const s of [-1, 1])
    swimmers.segment(
      model,
      new Vector3(s, -0.4, 2.1),
      new Vector3(s * 3.93, -1.78, 1.26),
      0.844,
    );
}

test("a school steers around a swimming body, clears its fins and can close up behind it", () => {
  const moving = new Swimmers(),
    whale = new Object3D();
  testWhale(moving, whale);
  whale.rotation.y = Math.PI / 2;
  whale.position.set(1, -6, -38);
  moving.update();
  const here = whale.position.clone().add(new Vector3(3, 0.23, 2.38));
  const away = new Vector3(0, 0, -1),
    push = new Vector3();
  expect(moving.steer(here, away, 0.46, push)).toBeGreaterThan(0);
  expect(push.z).toBeGreaterThan(0);
  const close = whale.position.clone().add(new Vector3(2, 0.2, 1.04));
  moving.steer(close, away, 0.46);
  expect(close.z - whale.position.z).toBeGreaterThan(1.81);
  expect(away.z).toBeGreaterThan(0);
  const fin = whale.position.clone().add(new Vector3(1.26, -1.7, -3.93));
  const prior = fin.clone();
  moving.steer(fin, away, 0.46);
  expect(prior.distanceTo(fin)).toBeGreaterThan(0.8);
  whale.position.x -= 28;
  moving.update();
  push.set(0, 0, 0);
  expect(moving.steer(here, away, 0.46, push)).toBe(0);
  expect(push.lengthSq()).toBe(0);
});

test("scroll easing never overshoots, even on a reversal or a dropped frame", () => {
  for (const dt of [1 / 120, 1 / 60, 1 / 30, 0.07]) {
    const approach = follow();
    let value = 0;
    for (const goal of [1.73, 0.65, 2.54, 2.44, 4.63, 6, 0]) {
      for (let i = 0; i < 20; i++) {
        const next = approach(value, goal, dt, 21);
        if (next < Math.min(value, goal) || next > Math.max(value, goal))
          throw Error("Overshot target");
        value = next;
      }
    }
    for (let i = 0; i < 144; i++) value = approach(value, 0, dt, 21);
    expect(value).toBe(0);
  }
  const fade = caption();
  expect(fade(1, 0.016, false)).toBe(1);
  expect(fade(0.451, 0.016, false)).toBeCloseTo(0.451);
  for (let i = 0; i < 30; i++) fade(0.451, 0.016, true);
  expect(fade(0.45, 0.016, false)).toBe(0);
  expect(fade(0.454, 0.016, false)).toBeLessThan(0.02);
  expect(fade(1, 0.016, false)).toBe(1);
});

test("water drains on elapsed time and a distant navigation does not splash the lens", () => {
  expect(underWater(2.515, 7, 0.54, 0.36, -0.57)).toBe(false);
  expect(underWater(2.515, 7, 0.54, 0.36, 0.57)).toBe(true);
  const age = spray();
  age(0, 1, false);
  expect(age(0.1, 0, false)).toBeGreaterThan(5);
  age(1, 1, false);
  expect(age(1.05, 0.72, false)).toBe(0);
  expect(age(2.05, 0.72, false)).toBeCloseTo(1);
  expect(age(2.15, 0.72, true)).toBeGreaterThan(5);
});

test("the guided journey makes steady progress and can resume at any section", () => {
  expect(tourDuration).toBe(90);
  expect(tourPosition(0)).toBe(0);
  expect(tourPosition(tourDuration)).toBe(6);
  let worst = 0,
    previous = 0;
  for (let n = 0; n <= tourDuration * 30; n++) {
    const p = tourPosition(n / 30);
    if (p < previous) throw Error("Journey reversed at " + n);
    worst = Math.max(worst, Math.abs(p - tourPosition(timeAt(p))));
    previous = p;
  }
  expect(worst).toBeLessThan(0.0001);
});

test("the render strips fully cover every crest, on descent and ascent", () => {
  for (const center of [2.515, 5.525]) {
    for (let j = -31; j <= 31; j++) {
      const p = center + 0.01 * j;
      const { wetEnd, dryStart } = bands(p);
      expect(wetEnd).toBeGreaterThanOrEqual(dryStart);
      let missed = 0;
      for (const aspect of [0.46, 1, 1.77, 3.8])
        for (let i = 0; i < 24; i++)
          for (let k = 0; k < 32; k++) {
            const x = (2 * i) / 23 - 1;
            const v = k / 31;
            const underwater = underWater(p, j * 0.479, aspect, x, 1 - 2 * v);
            if (underwater ? v > wetEnd : v < dryStart) missed++;
          }
      expect(missed).toBe(0);
    }
  }
});

test("a ray targets the nearest visible swimmer and also reaches a flipper", () => {
  const animals = new Swimmers(),
    large = new Object3D(),
    calf = new Object3D();
  for (const a of [large, calf]) {
    testWhale(animals, a);
    a.rotation.y = Math.PI / 2;
  }
  large.position.set(0, 0, -28);
  calf.position.set(0, 0, -14);
  calf.scale.setScalar(0.43);
  animals.update();
  const ray = new Ray(new Vector3(), new Vector3(0, 0, -1));
  expect(animals.pick(ray)).toBe(calf);
  calf.visible = false;
  expect(animals.pick(ray)).toBe(large);
  ray.direction.set(0, 0, 1);
  expect(animals.pick(ray)).toBeUndefined();
  ray.direction.set(1.26, -1.78, -24.07).normalize();
  expect(animals.pick(ray)).toBe(large);
  ray.direction.set(0.4, 0.6, -1).normalize();
  expect(animals.pick(ray)).toBeUndefined();
});
