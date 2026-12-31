import { expect, test } from "@playwright/test";
import {
  InstancedMesh,
  MeshBasicMaterial,
  Matrix4,
  PerspectiveCamera,
  Scene,
  Vector3,
} from "three";
import type { Frame } from "../../src/scene/timeline";
import { anthiasFamily } from "../../src/world/anthias";
import { front, gust, gustPeriod } from "../../src/world/breeze";
import { environment } from "../../src/world/core";
import { sidling } from "../../src/world/crabs";
import { Instances } from "../../src/world/instances";
import { fallingLeaves } from "../../src/world/leaf-fall";
import { blade } from "../../src/world/leaves";
import { sandBed } from "../../src/world/sand";

const frame = (time: number, p: number): Frame => ({
  time,
  p,
  still: false,
  activity: 0,
  pointerX: 0,
  pointerY: 0,
});
function hover(f: Frame, camera: PerspectiveCamera, point: Vector3) {
  const at = point.clone().project(camera);
  return Object.assign(f, { cursor: true, pointerX: at.x, pointerY: -at.y });
}

test("a gust reaches the far crowns first, then the visitor, and dies away between fronts", () => {
  const peak = (z: number) => {
    let best = 0,
      at = 0;
    for (let t = 26; t < 39; t += 0.02) {
      const g = gust(t + z / 5.2, 0, 0, z);
      if (g > best) [best, at] = [g, t + z / 5.2];
    }
    return at;
  };
  expect(peak(8) - peak(-30)).toBeCloseTo(38 / 5.2, 1);
  let calm = 0,
    step = 0,
    most = 0,
    last = gust(0, 1, 2, -9);
  for (let t = 0; t < 130; t += 1 / 60) {
    const g = gust(t, 1, 2, -9);
    if (g === 0) calm++;
    step = Math.max(step, Math.abs(g - last));
    last = g;
    most = Math.max(most, g);
  }
  // Still air for more than half the time, and no jump at a new front.
  expect(calm / (130 * 60)).toBeGreaterThan(0.5);
  expect(step).toBeLessThan(0.04);
  expect(most).toBeLessThanOrEqual(1);
});

test("leaves shaken loose by a gust never appear or vanish at full size", () => {
  const scene = new Scene();
  const draw = fallingLeaves(
    scene,
    new Instances(blade("heliconia"), new MeshBasicMaterial()),
    environment(),
    new PerspectiveCamera(65, 1.6),
    { ripple: () => {}, rippleHeight: () => 0 },
  );
  const mesh = scene.children[0] as InstancedMesh;
  const pose = new Matrix4(),
    at = new Vector3(),
    size = new Vector3();
  const before = new Map<number, Vector3>();
  let seen = 0,
    jump = 0;
  for (let i = 0; i < 60 * 30; i++) {
    draw(frame(i / 60, 0.5));
    for (let n = 26; n < mesh.count; n++) {
      mesh.getMatrixAt(n, pose);
      at.setFromMatrixPosition(pose);
      if (size.setFromMatrixScale(pose).x < 0.012) {
        before.delete(n);
        continue;
      }
      seen++;
      const last = before.get(n);
      if (last) jump = Math.max(jump, last.distanceTo(at));
      before.set(n, at.clone());
    }
  }
  expect(jump).toBeLessThan(0.12);
  expect(seen).toBeGreaterThan(1000);
  expect(front(0, 0, 0, 0).age).toBeLessThan(gustPeriod);
});

test("anthias dive into their coral when a hand comes near and rise again one by one", () => {
  const center = new Vector3(1.7, -5.4, -12);
  const camera = new PerspectiveCamera(60, 1.6, 0.05, 110);
  camera.position.set(0.4, -4.9, -8.6);
  camera.lookAt(center);
  camera.updateMatrixWorld();
  const swim = anthiasFamily({ center, radius: 0.5, height: 0.35 }, camera, 71);
  const above = (fish: ReturnType<typeof swim>) =>
    fish.filter(({ pos }) => pos.y > center.y + 0.35).length;
  let time = 0;
  const run = (seconds: number, near = false) => {
    let fish = swim(frame(time, 3));
    const last = fish.map(({ pos }) => pos.clone());
    let step = 0;
    for (const end = time + seconds; time < end;) {
      time += 1 / 60;
      const f = frame(time, 3);
      fish = swim(
        near ? hover(f, camera, center.clone().setY(center.y + 0.44)) : f,
      );
      fish.forEach(({ pos }, i) => {
        step = Math.max(step, last[i].distanceTo(pos));
        last[i].copy(pos);
      });
    }
    return { up: above(fish), step };
  };
  expect(run(3).up).toBe(9);
  const scared = run(1.2, true);
  expect(scared.up).toBe(0);
  // Fast, but never a jump.
  expect(scared.step).toBeLessThan(0.09);
  expect(run(4, true).up).toBeLessThan(5);
  const back = [run(2.5).up, run(9).up];
  expect(back[0]).toBeLessThan(9);
  expect(back[1]).toBe(9);
});

test("crabs keep their feet on the sand and run from a hand without teleporting", () => {
  const { sample } = sandBed();
  const camera = new PerspectiveCamera(60, 1.6, 0.05, 110);
  camera.position.set(0.3, -4.4, -6.6);
  camera.lookAt(0.3, -5.9, -9.6);
  camera.updateMatrixWorld();
  const spot = new Vector3(),
    normal = new Vector3(),
    last = new Vector3();
  for (let i = 0; i < 6; i++) {
    const walk = sidling(i, sample, camera);
    last.copy(walk(frame(0, 3)).pos);
    let gap = 0,
      calm = 0,
      flight = 0,
      raised = 0;
    for (let n = 1; n < 900; n++) {
      const f = frame(n / 60, 3);
      const crab = walk(n > 600 && n < 640 ? hover(f, camera, last) : f);
      sample(crab.pos.x, -crab.pos.z, spot, normal);
      gap = Math.max(gap, spot.distanceTo(crab.pos));
      const step = crab.pos.distanceTo(last) * 60;
      if (n < 600) calm = Math.max(calm, step);
      else flight = Math.max(flight, step);
      raised = Math.max(raised, crab.alert);
      last.copy(crab.pos);
    }
    expect(gap).toBeLessThan(0.0001);
    expect(calm).toBeLessThan(0.16);
    expect(flight).toBeLessThan(1.1);
    if (i < 3) {
      expect(flight).toBeGreaterThan(0.4);
      expect(raised).toBeGreaterThan(0.6);
    }
  }
});
