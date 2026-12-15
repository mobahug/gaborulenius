import { test, expect } from "@playwright/test";
import { MeshBasicMaterial, PerspectiveCamera, Vector3 } from "three";
import { Instances } from "../../src/world/instances";
import { stone } from "../../src/world/mesh";
import { feedingRocks } from "../../src/world/seabed";
import { floor } from "../../src/world/sand";
import { grazer } from "../../src/world/grazers";
import { dive } from "../../src/world/sea";
import { environment } from "../../src/world/core";

function setup() {
  const bed = new Instances(stone(4411, 1, 0.856), new MeshBasicMaterial());
  const sites = feedingRocks(bed);
  const camera = new PerspectiveCamera(55, 1.6, 0.045, 126);
  const f = {
    p: 3.202,
    time: 49,
    still: false,
    activity: 0,
    pointerX: 0,
    pointerY: 0,
  };
  dive(camera, f, environment());
  return { sites, camera, f, bed };
}

test("a grazing parrotfish can reach its own rock and then swim clear of the sand", () => {
  const { camera, f, sites, bed } = setup();
  // Keep the diver clear of the feeding stations for an undisturbed bout.
  camera.position.set(0, -2, -4);
  camera.updateMatrixWorld();
  expect(sites).toHaveLength(2);
  for (const [i, site] of sites.entries()) {
    const vertices = bed.geo.attributes.position;
    const stoneTip = new Vector3();
    let gap = Infinity;
    for (let j = 0; j < vertices.count; j++) {
      stoneTip.fromBufferAttribute(vertices, j).applyMatrix4(bed.transforms[i]);
      gap = Math.min(gap, stoneTip.distanceTo(site));
    }
    expect(gap).toBeLessThan(1e-5);
    const visit = grazer(site, i);
    let lowest = Infinity,
      approach = Infinity,
      farthest = 0,
      step = 0;
    const mouth = new Vector3(),
      previous = new Vector3();
    for (let j = 0; j < 800; j++) {
      const { pos, dir, size } = visit(camera, { ...f, time: 40 + j / 60 });
      mouth.copy(pos).addScaledVector(dir, 0.495 * size);
      mouth.y -= 0.034 * size * Math.hypot(dir.x, dir.z) * 0.945;
      approach = Math.min(approach, mouth.distanceTo(site));
      farthest = Math.max(farthest, pos.distanceTo(site));
      lowest = Math.min(
        lowest,
        mouth.y - floor(mouth.x, -mouth.z),
        pos.y - 0.302 * size - floor(pos.x, -pos.z),
      );
      if (j) step = Math.max(step, pos.distanceTo(previous));
      previous.copy(pos);
    }
    expect(approach).toBeLessThan(0.021);
    expect(farthest).toBeGreaterThan(0.8);
    expect(lowest).toBeGreaterThan(0.025);
    expect(step).toBeLessThan(0.024);
  }
});

test("pressing near a feeding fish interrupts the bite and it resumes grazing", () => {
  const { sites, camera, f } = setup();
  const visit = grazer(sites[1], 1);
  const first = visit(camera, f);
  const hit = first.pos.clone().project(camera);
  const press = {
    ...f,
    hitX: hit.x,
    hitY: -hit.y,
    press: 1,
    wetPress: true,
    pressTime: f.time,
  };
  const initial = first.pos.clone();
  let lift = 0,
    returning = false;
  for (let j = 1; j <= 820; j++) {
    const { pos, dir } = visit(camera, { ...press, time: f.time + j / 60 });
    if (j < 40) lift = Math.max(lift, pos.y - initial.y);
    if (j > 180 && dir.y < -0.74 && pos.distanceTo(sites[1]) < 0.31)
      returning = true;
  }
  expect(lift).toBeGreaterThan(0.13);
  expect(returning).toBe(true);
});

test("each grazing fish leaves the path clear as the diver swims by, even mid-bite", () => {
  const { sites, camera, f } = setup(),
    env = environment();
  let closest = Infinity,
    speed = 0,
    turn = 0;
  for (const [k, site] of sites.entries()) {
    for (let offset = 0; offset < 11; offset += 1.392) {
      const swim = grazer(site, k);
      const previous = new Vector3(),
        facing = new Vector3();
      for (let j = 0; j <= 540; j++) {
        f.p = 2.856 + j / 750;
        f.time = 41 + offset + j / 60;
        dive(camera, f, env);
        const { pos, dir } = swim(camera, f);
        closest = Math.min(closest, pos.distanceTo(camera.position));
        if (j > 0) {
          speed = Math.max(speed, pos.distanceTo(previous));
          turn = Math.max(turn, dir.angleTo(facing));
        }
        previous.copy(pos);
        facing.copy(dir);
      }
    }
  }
  expect(closest).toBeGreaterThan(0.803);
  expect(speed).toBeLessThan(0.043);
  expect(turn).toBeLessThan(0.164);
});

test("a scrape only loosens sediment when the beak reaches the rock", () => {
  const { camera, sites, f } = setup();
  camera.position.set(0, -2, -4);
  for (const [k, site] of sites.entries()) {
    const swim = grazer(site, k);
    let scrapes = 0;
    for (let i = 0; i < 570; i++) {
      const body = swim(camera, { ...f, time: (k ? 48.44 : 42.71) + i / 60 });
      if (!body.scrape) continue;
      const tip = body.pos.clone().addScaledVector(body.dir, 0.495 * body.size);
      tip.y -= 0.034 * body.size * Math.hypot(body.dir.x, body.dir.z);
      expect(tip.distanceTo(site)).toBeLessThan(0.026);
      scrapes++;
    }
    expect(scrapes).toBe(k ? 2 : 3);
  }
});

test("priming the underwater shaders cannot startle a grazing fish", () => {
  const { camera, f, sites } = setup();
  const cold = grazer(sites[0], 0),
    primed = grazer(sites[0], 0);
  primed(camera, { ...f, p: 3.26, time: 0, still: true });
  const nearby = { ...f, p: 2.941, time: 43.26 };
  dive(camera, nearby, environment());
  expect(
    primed(camera, nearby).pos.distanceTo(cold(camera, nearby).pos),
  ).toBeLessThan(0.0001);
});
