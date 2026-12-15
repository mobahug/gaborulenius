import { expect, test } from "@playwright/test";
import {
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  Vector3,
} from "three";
import { opacity, type Frame } from "../../src/scene/timeline";
import { timeAt, tourDuration } from "../../src/scene/tour";
import { environment } from "../../src/world/core";
import { tidalArch } from "../../src/world/headland";
import { returnCliff } from "../../src/world/tidal-rocks";
import { podRoute } from "../../src/world/pod-route";
import { beach, lagoon, walk, waterY } from "../../src/world/route";
import { dive } from "../../src/world/sea";

const frame = (p: number, time: number): Frame => ({
  p,
  time,
  pointerX: 0,
  pointerY: 0,
  activity: 0,
  still: false,
});

test("a point on the tidal rock stays at the same horizontal position across the meniscus", () => {
  const env = environment();
  for (const aspect of [360 / 800, 1, 16 / 9]) {
    const air = new PerspectiveCamera(55, aspect);
    const sea = air.clone();
    for (const [from, to, xOffset, sOffset, distance] of [
      [2.41, 2.597, lagoon.x, lagoon.z, 54.32],
      [5.45, 5.63, beach.x, beach.z, 14.18],
    ]) {
      let error = 0;
      for (let i = 0; i < 80; i++) {
        const f = frame(from + ((to - from) * i) / 79, i * 1.29);
        walk(air, f, env);
        dive(sea, f, env);
        for (const x of [-2.4, -1.2, 0, 1.2, 2.4]) {
          const a = new Vector3(x, waterY, -distance).project(air);
          if (Math.abs(a.x) > 1) continue;
          const b = new Vector3(x + xOffset, 0, -distance + sOffset).project(
            sea,
          );
          error = Math.max(error, Math.abs(a.x - b.x) * 0.5);
        }
      }
      expect(error, `aspect ${aspect}, p=${from}`).toBeLessThan(0.035);
    }
  }
});

test("the dive passes beneath a solid limestone roof with clearance for the full swell", () => {
  const env = environment();
  const camera = new PerspectiveCamera(55, 390 / 844);
  const chalk = new MeshBasicMaterial({ side: DoubleSide });
  const arch = tidalArch(chalk, true);
  const mesh = new Mesh(arch.geo, chalk);
  mesh.applyMatrix4(arch.transforms[0]);
  mesh.updateMatrixWorld();
  const probe = new Raycaster();
  let clearance = Infinity,
    cover = 0;
  for (let i = 0; i < 135; i++) {
    const f = frame(2.62 + 0.0025 * i, i * 0.68);
    dive(camera, f, env);
    for (const direction of [
      new Vector3(0, 1, 0),
      new Vector3(1, 0, 0),
      new Vector3(-1, 0, 0),
    ]) {
      probe.set(camera.position, direction);
      const hits = probe.intersectObject(mesh);
      if (!hits.length) continue;
      if (direction.y) cover++;
      clearance = Math.min(clearance, hits[0].distance);
    }
  }
  expect(cover).toBeGreaterThan(30);
  expect(clearance).toBeGreaterThan(0.82);
});

test("the return pod and the rising camera both clear the submerged headland", () => {
  const mesh = new Mesh(
    returnCliff(),
    new MeshBasicMaterial({ side: DoubleSide }),
  );
  const route = podRoute(true);
  const camera = new PerspectiveCamera(55, 390 / 844);
  const env = environment();
  const point = new Vector3(),
    tangent = new Vector3();
  const probe = new Raycaster();
  let nearest = Infinity,
    cliff = 0;
  const right = new Vector3(1, 0, 0);
  for (let i = 0; i < 96; i++) {
    route.sample((i * route.length) / 96, point, tangent);
    for (let n = 0; n < 6; n++) {
      const a = (n * Math.PI) / 3;
      probe.set(point, new Vector3(Math.cos(a), 0, Math.sin(a)));
      const hit = probe.intersectObject(mesh)[0];
      if (hit) nearest = Math.min(nearest, hit.distance);
    }
    dive(camera, frame(5.14 + i / 182, 38 + i * 0.296), env);
    probe.set(camera.position, right);
    const side = probe.intersectObject(mesh)[0];
    if (side) {
      nearest = Math.min(nearest, side.distance);
      if (side.distance < 12) cliff++;
    }
  }
  expect(nearest).toBeGreaterThan(2.15);
  expect(cliff).toBeGreaterThan(27);
});

test("the sun above the final wave and the refracted sun below it agree", () => {
  const env = environment();
  for (const a of [360 / 812, 1.6]) {
    const cam = new PerspectiveCamera(55, a);
    for (const p of [5.49, 5.55, 5.62]) {
      const f = frame(p, 25);
      walk(cam, f, env);
      const sun = env.sun.value.clone();
      dive(cam, f, env);
      expect(env.sun.value.x * 1.334).toBeCloseTo(sun.x, 2);
      expect(env.sun.value.z * 1.334).toBeCloseTo(sun.z, 2);
    }
  }
});

test("the guided tour leaves the arch clear before the next project appears", () => {
  expect(tourDuration).toBe(90);
  expect(timeAt(2.81) - timeAt(2.5)).toBeGreaterThan(3.85);
  expect(opacity(3, 2.802)).toBe(0);
  expect(opacity(3, 2.956)).toBe(1);
  expect(timeAt(3.137) - timeAt(2.956)).toBeGreaterThan(4);
});
