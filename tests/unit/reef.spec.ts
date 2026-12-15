import { test, expect } from "@playwright/test";
import {
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  Vector3,
} from "three";
import { hostAnemones, anemonePair } from "../../src/world/anemones";
import { environment } from "../../src/world/core";
import { dive } from "../../src/world/sea";
import { sandBed } from "../../src/world/sand";
import { floor } from "../../src/world/sand";
import { shelf } from "../../src/world/shelf";
import type { Frame } from "../../src/scene/timeline";

test("the deep reef is supported all the way down without stretching the surface stones into spikes", () => {
  const transforms = shelf([], new MeshBasicMaterial()).flatMap(
    ({ batch }) => batch.transforms,
  );
  const x = -3.99,
    z = -19.35,
    top = -5.21;
  const layers: [number, number][] = [];
  let tallest = 0;
  for (const transform of transforms) {
    const center = new Vector3().setFromMatrixPosition(transform);
    const scale = new Vector3().setFromMatrixScale(transform);
    tallest = Math.max(tallest, scale.y / Math.max(scale.x, scale.z));
    if (
      Math.hypot(center.x - x, center.z - z) <
      0.5 * Math.min(scale.x, scale.z)
    )
      layers.push([center.y - scale.y, center.y + scale.y]);
  }
  expect(tallest).toBeLessThan(1.6);
  let surface = floor(x, -z);
  for (const [low, high] of layers.sort(([a], [b]) => a - b)) {
    if (low <= surface) surface = Math.max(high, surface);
  }
  expect(surface).toBeGreaterThanOrEqual(top - 0.01);
});

function homeSites() {
  const rocks = shelf([], new MeshBasicMaterial()).map((p) => p.batch);
  return hostAnemones(rocks);
}

test("each clownfish pair has an actual bed facing open water even on fallback rocks", () => {
  const homes = homeSites();
  expect(homes).toHaveLength(4);
  for (const { root, crown, up, radius } of homes) {
    expect(root.y).toBeLessThan(-2);
    expect(up.y).toBeGreaterThan(0.56);
    expect(crown.distanceTo(root) / radius).toBeGreaterThan(0.55);
    expect(crown.distanceTo(root) / radius).toBeLessThan(0.89);
  }
});

test("the four host anemones are visible from the path through the reef", () => {
  const homes = homeSites(),
    env = environment(),
    camera = new PerspectiveCamera(55, 1.53, 0.1, 80);
  const passage = [
    [2.741, 40.31],
    [3, 45.213],
    [3.214, 48.91],
    [3.409, 50.84],
  ];
  for (const [i, [p, time]] of passage.entries()) {
    dive(
      camera,
      { time, p, still: false, activity: 0, pointerX: 0, pointerY: 0 },
      env,
    );
    const spot = homes[i].crown.clone().project(camera);
    expect(Math.abs(spot.x)).toBeLessThan(0.815);
    expect(Math.abs(spot.y)).toBeLessThan(0.786);
    expect(spot.z).toBeLessThan(1);
  }
});

test("clownfish shelter at staggered times and ease back out without snapping on another tap", () => {
  const home = homeSites()[1];
  const camera = new PerspectiveCamera(60, 0.48, 0.05, 110);
  camera.position.copy(home.crown).add(new Vector3(0, 0.35, 3.8));
  camera.lookAt(home.crown);
  camera.updateMatrixWorld();
  const swim = anemonePair(home, camera);
  const at = (time: number): Frame => ({
    time,
    p: 3,
    still: false,
    activity: 0,
    pointerX: 0,
    pointerY: 0,
  });
  const first = swim(at(0.1));
  const touch = first[0].pos.clone().project(camera);
  const last = first.map((f) => ({ p: f.pos.clone(), dir: f.dir.clone() }));
  let gap = Infinity,
    step = 0,
    turn = 0,
    range = 0;
  let arrival = [Infinity, Infinity],
    returned = [0, 0];
  for (let i = 1; i <= 925; i++) {
    const f = at(0.1 + i / 60);
    if (i === 1 || i === 20)
      Object.assign(f, {
        wetPress: true,
        press: i,
        pressTime: f.time,
        hitX: touch.x,
        hitY: -touch.y,
      });
    const pair = swim(f);
    for (const [j, fish] of pair.entries()) {
      const distance = home.crown.distanceTo(fish.pos);
      range = Math.max(range, distance);
      if (distance < 0.188) arrival[j] = Math.min(arrival[j], i);
      if (i > 200 && i < 395) returned[j] = Math.max(returned[j], distance);
      step = Math.max(step, last[j].p.distanceTo(fish.pos));
      turn = Math.max(turn, last[j].dir.angleTo(fish.dir));
      last[j].p.copy(fish.pos);
      last[j].dir.copy(fish.dir);
    }
    gap = Math.min(gap, pair[0].pos.distanceTo(pair[1].pos));
  }
  expect(Math.max(...arrival)).toBeLessThan(54);
  expect(arrival[0]).not.toBe(arrival[1]);
  expect(gap).toBeGreaterThan(0.102);
  expect(step).toBeLessThan(0.042);
  expect(turn).toBeLessThan(0.18);
  expect(range).toBeLessThan(0.96);
  expect(Math.min(...returned)).toBeGreaterThan(0.32);
});

test("loose shells rest on the actual triangles between sand crests", () => {
  const { ground, sample } = sandBed();
  const bed = new Mesh(ground, new MeshBasicMaterial({ side: DoubleSide }));
  const ray = new Raycaster();
  ray.ray.direction.set(0, -1, 0);
  const contact = new Vector3(),
    normal = new Vector3();
  let gap = 0,
    tilt = 0;
  for (let i = 0; i < 32; i++) {
    const x = Math.sin(4.451 * i) * 1.13,
      s = 1 + i * 0.552;
    ray.ray.origin.set(x, 0, -s);
    const hits = ray.intersectObject(bed);
    sample(x, s, contact, normal);
    gap = Math.max(gap, hits[0].point.distanceTo(contact));
    // Both triangles hit at an edge have a valid surface normal.
    tilt = Math.max(
      tilt,
      Math.min(...hits.map((h) => h.face!.normal.angleTo(normal))),
    );
  }
  expect(gap).toBeLessThan(1e-5);
  expect(tilt).toBeLessThan(1e-4);
  expect(ground.index!.count).toBeLessThan(185000);
});
