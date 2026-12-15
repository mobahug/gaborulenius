import { test, expect } from "@playwright/test";
import {
  Scene,
  PerspectiveCamera,
  Mesh,
  type SkinnedMesh,
  Ray,
  Vector3,
  ShaderMaterial,
} from "three";
import { rigFixture } from "./rig-fixture";
import { tourPosition } from "../../src/scene/tour";
import type { Frame } from "../../src/scene/timeline";
import { Swimmers } from "../../src/world/avoidance";
import { seaCurrent } from "../../src/world/drift";
import { environment } from "../../src/world/core";
import { humpbacks } from "../../src/world/humpbacks";
import { manta } from "../../src/world/manta";
import type { Responses } from "../../src/world/rig";
import { dive } from "../../src/world/sea";

const frame = (time: number, p: number): Frame => ({
  time,
  p,
  still: false,
  activity: 0,
  pointerX: 0,
  pointerY: 0,
});
function water(aspect = 1.6) {
  const env = environment();
  env.screen.value.set(aspect * 800, 800);
  const scene = new Scene(),
    camera = new PerspectiveCamera(55, aspect, 0.1, 80);
  const swimmers = new Swimmers();
  const responses: Responses = new WeakMap();
  return { scene, env, camera, swimmers, responses };
}

test("scrubbing either way through the whale passage never winds back the flukes", async () => {
  const { res } = await rigFixture("humpback");
  const { scene, env, camera, swimmers, responses } = water();
  const move = humpbacks(scene, res, env, camera, swimmers, responses);
  const flukes = scene.children.map((m) => m.getObjectByName("Peduncle")!);
  move(frame(53, 4.14));
  const original = flukes.map((b) => b.quaternion.clone());
  for (const p of [4.17, 4.43, 4.01, 3.8]) {
    move(frame(53, p));
    flukes.forEach((b, i) =>
      expect(original[i].angleTo(b.quaternion)).toBeLessThan(0.001),
    );
  }
  move(frame(54, 4.14));
  flukes.forEach((b, i) =>
    expect(original[i].angleTo(b.quaternion)).toBeGreaterThan(0.005),
  );
});

test("the surface clears both humpbacks through fluke strokes, paired turns and the descent", async () => {
  const { res } = await rigFixture("humpback");
  const point = new Vector3();
  for (const aspect of [0.46, 1.71]) {
    const { scene, env, camera, swimmers, responses } = water(aspect);
    const move = humpbacks(scene, res, env, camera, swimmers, responses);
    const skins = scene.children.map(
      (animal) =>
        animal.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh,
    );
    const peak = [-Infinity, -Infinity];
    for (let i = 0; i < 620; i++) {
      const t = i * 0.091;
      const f = frame(t, 3.15 + 2.43 * (0.5 - 0.5 * Math.cos(0.407 * t)));
      dive(camera, f, env);
      const target = scene.children[Math.floor(i / 71) % 2];
      if (i % 71 === 19) responses.get(target)!(f);
      point.copy(target.position).project(camera);
      move({ ...f, cursor: true, pointerX: point.x, pointerY: -point.y });
      scene.updateMatrixWorld(true);
      // Rotate the vertex sample through the actual animated GLB. The
      // highest point can be a fluke, not the top of the head.
      skins.forEach((skin, j) => {
        if (!scene.children[j].visible) return;
        for (
          let k = i % 83;
          k < skin.geometry.attributes.position.count;
          k += 83
        ) {
          skin.getVertexPosition(k, point).applyMatrix4(skin.matrixWorld);
          peak[j] = Math.max(peak[j], point.y);
        }
      });
    }
    for (const height of peak) {
      expect(height).toBeGreaterThan(-5);
      expect(height).toBeLessThan(-0.15);
    }
  }
});

function rayPassage(aspect?: number) {
  const { scene, env, camera, swimmers, responses } = water(aspect);
  const move = manta(scene, env, camera, swimmers, responses);
  const body = scene.children[0];
  const material = (body.children[0] as Mesh).material as ShaderMaterial;
  const draw = (f: Frame) => {
    dive(camera, f, env);
    move(f);
    swimmers.update();
    body.updateMatrixWorld(true);
    return material.uniforms.stroke.value as number;
  };
  return { body, draw, swimmers, responses, camera, material };
}

test("the ray keeps beating its wings through stillness and reverse scrolling", () => {
  const { draw } = rayPassage();
  let last = draw(frame(55, 4.76));
  for (let i = 1; i <= 180; i++) {
    const current = draw(frame(55 + i / 60, 4.76 - Math.min(i / 160, 0.44)));
    expect(current - last).toBeGreaterThan(0.002);
    expect(current - last).toBeLessThan(0.062);
    last = current;
  }
});

test("the guided pass keeps the ray’s face and gills in view in portrait and landscape", () => {
  for (const aspect of [0.425, 1.63]) {
    const { draw, body, camera } = rayPassage(aspect);
    const point = new Vector3();
    let largest = 0;
    for (let i = 0; i <= 80; i++) {
      const time = 65.5 + i * 0.05;
      draw(frame(time, tourPosition(time)));
      const below = time > 68.45;
      point
        .set(0, below ? -0.106 : 0, below ? 0.137 : 0.38)
        .applyMatrix4(body.matrixWorld)
        .project(camera);
      expect(point.z).toBeLessThan(1);
      expect(point.z).toBeGreaterThan(-1);
      largest = Math.max(largest, Math.abs(point.x), Math.abs(point.y));
    }
    expect(largest).toBeLessThan(0.687);
  }
});

test("pressing a manta wing rolls the ray once, and its moving fins part the shoal", () => {
  const { body, swimmers, responses, draw, material } = rayPassage();
  const quiet = rayPassage();
  const origin = new Vector3(),
    target = new Vector3(),
    axis = new Vector3(),
    heading = new Vector3();
  const ray = new Ray();
  const press = frame(63, 4.635);
  draw(press);
  expect(responses.has(body)).toBe(true);
  responses.get(body)!(press);
  let bank = 0,
    clearance = Infinity;
  for (let i = 0; i < 111; i++) {
    const f = frame(63 + i / 20, 4.635);
    draw(f);
    quiet.draw(f);
    if (i === 13) responses.get(body)!(f);
    bank = Math.max(bank, quiet.body.quaternion.angleTo(body.quaternion));
    const ribs = material.uniforms.wing.value as Vector3[];
    const n = ribs.length / 2;
    for (const half of [0, 1]) {
      const rib = ribs[half * n + Math.round(0.75 * (n - 1))];
      target
        .set((half === 0 ? -1 : 1) * rib.x, rib.y, -0.087)
        .applyMatrix4(body.matrixWorld);
      axis.set(0, 1, 0).applyQuaternion(body.quaternion);
      origin.copy(target).addScaledVector(axis, 2.1);
      ray.set(origin, axis.negate());
      expect(swimmers.pick(ray) === body).toBe(true);
      origin.copy(target);
      swimmers.steer(origin, heading.set(0, 0, 1), 0.19);
      clearance = Math.min(clearance, origin.distanceTo(target));
    }
  }
  expect(clearance).toBeGreaterThan(0.114);
  expect(bank).toBeGreaterThan(0.24);
  expect(body.quaternion.angleTo(quiet.body.quaternion)).toBeLessThan(0.001);
});

test("when the diver pauses, the ray and both whales still make headway through the passing water", async () => {
  const { res } = await rigFixture("humpback");
  const { scene, env, camera, swimmers, responses } = water();
  const whales = humpbacks(scene, res, env, camera, swimmers, responses);
  const ray = manta(scene, env, camera, swimmers, responses);
  const { carry } = seaCurrent();
  const forward = new Vector3(),
    relative = new Vector3(),
    waterStep = new Vector3();
  const dt = 1 / 25;
  for (const [j, p] of [
    [0, 4],
    [1, 4.234],
    [2, 4.629],
    [2, 4.705],
  ]) {
    const body = scene.children[j],
      swim = j === 2 ? ray : whales;
    let slow = Infinity,
      fast = 0;
    const start = frame(0, p);
    swim(start);
    const previous = carry(start).clone();
    for (let i = 1; i <= 1160; i++) {
      const f = frame(i * dt, p);
      relative.copy(body.position);
      swim(f);
      const volume = carry(f);
      waterStep.subVectors(volume, previous);
      previous.copy(volume);
      relative.subVectors(body.position, relative).sub(waterStep);
      forward.set(0, 0, 1).applyQuaternion(body.quaternion);
      const speed = relative.dot(forward) / dt;
      slow = Math.min(speed, slow);
      fast = Math.max(speed, fast);
    }
    expect(slow, body.name || "humpback").toBeGreaterThan(0.12);
    expect(fast).toBeLessThan(2.23);
  }
});

test("the adult responds gradually and takes longer to bank than the calf", async () => {
  const { res } = await rigFixture("humpback");
  for (const subject of [0, 1]) {
    const reference = water(),
      visitor = water();
    const connect = ({
      scene,
      env,
      camera,
      swimmers,
      responses,
    }: ReturnType<typeof water>) =>
      humpbacks(scene, res, env, camera, swimmers, responses);
    const a = connect(reference),
      b = connect(visitor);
    const animal = visitor.scene.children[subject];
    const base = reference.scene.children[subject];
    const f = frame(43, 4.115);
    let largest = 0,
      rush = 0,
      peak = 0,
      change = 0,
      prior = 0;
    a(f);
    b(f);
    visitor.responses.get(animal)!(f);
    for (let i = 1; i <= 600; i++) {
      const sample = frame(43 + i / 60, 4.115);
      a(sample);
      b(sample);
      const yaw = animal.quaternion.angleTo(base.quaternion);
      if (i === 48) rush = yaw;
      if (yaw > largest) {
        largest = yaw;
        peak = i / 60;
      }
      change = Math.max(change, Math.abs(yaw - prior));
      prior = yaw;
    }
    expect(peak).toBeGreaterThan(subject ? 1.67 : 2.61);
    expect(peak).toBeLessThan(subject ? 3.29 : 4.29);
    expect(largest).toBeGreaterThan(0.142);
    expect(rush / largest).toBeLessThan(subject ? 0.47 : 0.254);
    expect(change).toBeLessThan(subject ? 0.0044 : 0.0029);
    expect(prior).toBeLessThan(0.001);
  }
});

test("the adult takes a single mouthful and filters it while the calf keeps swimming", async () => {
  const { res } = await rigFixture("humpback");
  const { scene, env, camera, swimmers, responses } = water();
  const move = humpbacks(scene, res, env, camera, swimmers, responses);
  const [adult, calf] = scene.children;
  const jaw = adult.getObjectByName("Mandible")!,
    throat = adult.getObjectByName("Throat")!;
  const rest = jaw.quaternion.clone(),
    closed = throat.position.clone();
  const young = calf.getObjectByName("Mandible")!;
  const baseline = young.quaternion.clone();
  let width = 0,
    expanded = 0,
    filtering = false,
    steps = 0,
    wasOpen = false,
    previous = 0,
    worst = 0;
  for (let j = 0; j < 20 * 30; j++) {
    const f = frame(j / 30, 4.039 + 0.053 * Math.sin(j / 70));
    move(f);
    const a = jaw.quaternion.angleTo(rest);
    const size = throat.position.distanceTo(closed);
    const open = a > 0.213;
    if (open && !wasOpen) steps++;
    filtering ||= steps === 1 && a < 0.096 && size > 0.493;
    width = Math.max(width, a);
    expanded = Math.max(expanded, size);
    worst = Math.max(worst, Math.abs(a - previous));
    wasOpen = open;
    previous = a;
    expect(young.quaternion.angleTo(baseline)).toBeLessThan(0.001);
  }
  expect(steps).toBe(1);
  expect(width).toBeGreaterThan(0.56);
  expect(expanded).toBeGreaterThan(0.71);
  expect(filtering).toBeTruthy();
  expect(worst).toBeLessThan(0.04);
  expect(previous).toBeLessThan(0.001);
  move({ ...frame(74, 4), still: true });
  expect(jaw.quaternion.angleTo(rest)).toBeLessThan(0.001);
});
test("each whale keeps its own markings and the calf occasionally coasts between faster strokes", async () => {
  const { res } = await rigFixture("humpback");
  const { scene, env, camera, swimmers, responses } = water();
  const move = humpbacks(scene, res, env, camera, swimmers, responses);
  const [adult, calf] = scene.children;
  const coat = (m: typeof adult) =>
    (m.getObjectByProperty("isSkinnedMesh", true) as Mesh)
      .material as ShaderMaterial;
  expect(coat(adult).uniforms.fur.value).toBe(coat(calf).uniforms.fur.value);
  expect(coat(adult).uniforms.individual.value).not.toBe(
    coat(calf).uniforms.individual.value,
  );
  const joints = scene.children.map((m) => m.getObjectByName("Peduncle")!);
  const rest = joints.map((j) => j.quaternion.clone());
  let streak = 0,
    glide = 0,
    divergence = 0;
  for (let k = 0; k < 1100; k++) {
    move(frame(27 + k / 30, 4.067));
    const a = joints[0].quaternion.angleTo(rest[0]);
    const b = joints[1].quaternion.angleTo(rest[1]);
    streak = b < 0.067 ? streak + 1 : 0;
    glide = Math.max(glide, streak / 30);
    divergence = Math.max(divergence, Math.abs(a - b));
  }
  expect(glide).toBeGreaterThan(1.379);
  expect(divergence).toBeGreaterThan(0.252);
});
