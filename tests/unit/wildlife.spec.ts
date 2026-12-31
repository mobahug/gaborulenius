import { rigFixture } from "./rig-fixture";
import { test, expect } from "@playwright/test";
import {
  BufferGeometry,
  InstancedMesh,
  Matrix4,
  Object3D,
  PerspectiveCamera,
  Scene,
  Texture,
  Vector3,
} from "three";
import { tourPosition } from "../../src/scene/tour";
import type { Frame } from "../../src/scene/timeline";
import { Swimmers } from "../../src/world/avoidance";
import { handrail } from "../../src/world/bridge";
import { conures, perchFlight } from "../../src/world/conures";
import { environment } from "../../src/world/core";
import { dolphins } from "../../src/world/dolphins";
import {
  schoolForces,
  steerFish,
  strokePeriod,
  swimGait,
} from "../../src/world/fish-motion";
import { seabirds } from "../../src/world/fliers";
import { fly } from "../../src/world/flock";
import { macaws } from "../../src/world/macaws";
import { approach } from "../../src/world/observe";
import { waterY } from "../../src/world/route";
import { medusae } from "../../src/world/jelly";
import { dive } from "../../src/world/sea";
import type { Responses } from "../../src/world/rig";

const frame = (time: number, p: number): Frame => ({
  time,
  p,
  still: false,
  activity: 0,
  pointerX: 0,
  pointerY: 0,
});
const skin = {
  geometry: new BufferGeometry(),
  color: new Texture(),
  normal: null,
};

test("jellyfish bells clear the camera throughout the ascent, including sideways movement", () => {
  const env = environment(),
    scene = new Scene(),
    camera = new PerspectiveCamera();
  const swim = medusae(scene, camera);
  let nearest = Infinity;
  for (const aspect of [390 / 844, 1, 1600 / 960]) {
    camera.aspect = aspect;
    for (const offset of [0, 8, 24, 38]) {
      for (let j = 0; j <= 300; j++) {
        const seconds = 75 + j / 60;
        const value = frame(seconds + offset, tourPosition(seconds));
        value.pointerX = offset ? Math.sin(seconds * 4.3 + offset) : 0;
        dive(camera, value, env);
        swim(value);
        for (const jelly of scene.children) {
          if (!jelly.visible) continue;
          // The fully expanded bell has radius .42 in local units.
          const clearance =
            jelly.position.distanceTo(camera.position) - 0.42 * jelly.scale.x;
          nearest = Math.min(nearest, clearance);
        }
      }
    }
  }
  expect(Number.isFinite(nearest)).toBe(true);
  expect(nearest).toBeGreaterThan(0.45);
});

test("one neighbour pass shares separation and alignment across a school", () => {
  const fish = [0, 0.14, 0.53, 1.31, 4].map((x, i) => ({
    pos: new Vector3(x, 0.08 * i, -0.04 * i),
    dir: new Vector3(Math.sin(i), 0, Math.cos(i)),
    impulse: new Vector3(0.3, 0, -0.8),
  }));
  const size = 0.21,
    range2 = 1.2,
    alignment = 0.934;
  const flock = schoolForces(fish, range2, size, alignment);
  // Compare with each individual summing its own neighbourhood, including
  // a fish with no neighbours and two fish starting almost on top of each other.
  for (let turn = 0; turn < 4; turn++) {
    const expected = fish.map((a) => {
      const force = a.impulse.clone(),
        mid = new Vector3(),
        heading = new Vector3();
      let count = 0;
      for (const b of fish) {
        if (b === a) continue;
        const to = a.pos.clone().sub(b.pos);
        const d = to.lengthSq();
        if (d > range2) continue;
        const weight = 1 - d / range2;
        count += weight;
        mid.addScaledVector(b.pos, weight);
        heading.addScaledVector(b.dir, weight);
        force.addScaledVector(
          to,
          Math.min(7, 0.85 / (d + 0.001)) *
            Math.max(0, 1 - d / (size * size * 4.41)),
        );
      }
      if (count > 0.001) {
        force.addScaledVector(mid.divideScalar(count).sub(a.pos), 0.146);
        force.addScaledVector(heading.divideScalar(count), alignment);
      }
      return force;
    });
    flock();
    fish.forEach((f, i) => {
      expect(f.impulse.distanceTo(expected[i])).toBeLessThan(1e-10);
      f.pos.addScaledVector(f.dir, 0.074);
    });
  }
});

test("a startled fish banks into a turn without flipping or stopping", () => {
  for (const reef of [false, true]) {
    const heading = new Vector3(0, 0, 1),
      force = new Vector3();
    let drift = 0,
      roll = 0,
      pitch = 0,
      step = 0;
    for (let i = 0; i < 800; i++) {
      const x = heading.x,
        z = heading.z;
      const dt = 1 / (i % 2 ? 60 : 24);
      const alarm = i < 300 ? 1 : 0;
      const bank = steerFish(
        heading,
        force.set(-z * 12, i % 150 < 75 ? 12 : -12, x * 12),
        dt,
        reef,
        alarm,
      );
      const yaw = Math.atan2(
        x * heading.z - z * heading.x,
        x * heading.x + z * heading.z,
      );
      step = Math.max(step, Math.abs(yaw / dt));
      drift = Math.max(drift, Math.abs(1 - heading.length()));
      roll = Math.max(roll, Math.abs(bank));
      pitch = Math.max(pitch, Math.abs(heading.y));
    }
    expect(drift).toBeLessThan(1e-10);
    expect(roll).toBe(1);
    expect(pitch).toBeLessThan(0.71);
    expect(step).toBeGreaterThan(3);
    expect(step).toBeLessThan(2 * Math.PI);
    for (let i = 0; i < 180; i++)
      steerFish(heading, force.setScalar(0), 1 / 60, reef, 0);
    expect(Math.abs(heading.y)).toBeLessThan(0.003);
  }
});

test("the flight arc meets both bridge ropes and follows its tangent", () => {
  const a = handrail(-1, 6.278),
    b = handrail(1, 11.86);
  const sample = perchFlight(a, b, 0.643);
  const point = new Vector3(),
    prior = new Vector3();
  expect(sample(0, point).pitch).toBeGreaterThan(0);
  expect(point.distanceTo(a)).toBeLessThan(1e-9);
  let error = 0;
  for (let i = 1; i <= 200; i++) {
    prior.copy(point);
    const { pitch, bearing } = sample(i / 200, point);
    const tangent = new Vector3(
      Math.sin(bearing) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(bearing) * Math.cos(pitch),
    );
    error = Math.max(error, tangent.angleTo(prior.subVectors(point, prior)));
  }
  expect(error).toBeLessThan(0.007);
  expect(point.distanceTo(b)).toBeLessThan(1e-9);
  expect(sample(1, point).pitch).toBeLessThan(0);
});

test("a real tap sends both conures across the bridge at staggered times", () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera(55, 1.52, 0.1, 80);
  camera.position.set(0, 1.65, -2);
  camera.updateMatrixWorld();
  const update = conures(
    scene,
    { load: (_, build) => build(skin) },
    environment(),
    camera,
  );
  const [first, second] = scene.children;
  const calls: string[] = [];
  const start = frame(0.3, 0.59);
  update(start);
  const hit = first.position.clone().project(camera);
  const press: Frame = {
    ...start,
    pressTime: start.time,
    press: 1,
    hitX: hit.x,
    hitY: -hit.y,
    sound: (name) => calls.push(name),
  };
  update({ ...press, still: true });
  expect(calls).toEqual([]);
  update({ ...press, press: 2 });
  const advance = (dt: number) =>
    update({ ...press, press: 2, time: start.time + dt });
  advance(0.256);
  expect(first.children[1].visible).toBe(true);
  expect(second.children[1].visible).toBe(false);
  advance(1.02);
  expect(first.position.x).toBeGreaterThan(0);
  expect(second.children[1].visible).toBe(true);
  advance(2.16);
  expect(calls).toEqual(["takeoff"]);
  expect(first.children[1].visible).toBe(false);
  expect(second.children[1].visible).toBe(false);
  expect(first.position.x).toBeCloseTo(handrail(1, 11.86).x, 8);
  expect(second.position.z).toBeCloseTo(handrail(1, 11.86 - 0.713).z, 8);
});

test("a calf moves alongside the adult to glide, then falls back into active swimming", async () => {
  const { res } = await rigFixture("dolphin");
  const scene = new Scene(),
    camera = new PerspectiveCamera();
  const swim = dolphins(
    scene,
    res,
    environment(),
    camera,
    new Swimmers(),
    new WeakMap(),
  );
  const axis = new Vector3(),
    relative = new Vector3(),
    velocity = new Vector3(),
    last = new Vector3();
  for (const [index, p] of [
    [0, 3.54],
    [3, 5.46],
  ]) {
    const adult = scene.children[index],
      calf = scene.children[index + 1];
    const flukes = calf.getObjectByName("Flukes")!;
    let long = 0,
      close = 0,
      far = 0,
      coast = 0,
      nearest = 10,
      slow = 10;
    for (let i = 0; i < 30 * 36; i++) {
      swim(frame(i / 30, p));
      axis.set(0, 0, 1).applyQuaternion(adult.quaternion);
      relative.subVectors(calf.position, adult.position);
      const lag = -axis.dot(relative);
      nearest = Math.min(nearest, relative.length());
      if (lag < 0.84 && relative.length() < 1.29) {
        close++;
        if (Math.abs(flukes.quaternion.x) < 0.027) coast++;
      }
      if (lag > 1.395) {
        far++;
        if (Math.abs(flukes.quaternion.x) > 0.082) long++;
      }
      if (i) {
        velocity.subVectors(calf.position, last);
        axis.set(0, 0, 1).applyQuaternion(calf.quaternion);
        slow = Math.min(slow, velocity.dot(axis) * 30);
      }
      last.copy(calf.position);
    }
    expect(nearest).toBeGreaterThan(0.822);
    expect(slow).toBeGreaterThan(0.69);
    expect(close).toBeGreaterThan(212);
    expect(far).toBeGreaterThan(207);
    expect(coast / close).toBeGreaterThan(0.478);
    expect(long / far).toBeGreaterThan(0.261);
  }
});

test("a real dolphin rig holds its pose across scroll changes and the calf reacts after the caller", async () => {
  const { res } = await rigFixture("dolphin");
  const camera = new PerspectiveCamera(58, 1.47, 0.05, 90);
  camera.position.set(0.1, -7, -19);
  camera.updateMatrixWorld();
  function pod() {
    const scene = new Scene(),
      responses: Responses = new WeakMap();
    const update = dolphins(
      scene,
      res,
      environment(),
      camera,
      new Swimmers(),
      responses,
    );
    const [adult, calf] = scene.children;
    return { adult, calf, responses, update };
  }
  const a = pod(),
    b = pod();
  const t = 52.61;
  a.update(frame(t, 3.54));
  const fin = a.adult.getObjectByName("Flukes")!;
  const spine = a.adult.getObjectByName("TailB")!;
  const before = spine.quaternion.clone(),
    initial = fin.quaternion.clone(),
    start = a.adult.position.clone();
  for (let i = 0; i < 60; i++) a.update(frame(t, 3.66 - i * 0.009));
  expect(a.adult.position.distanceTo(start)).toBeLessThan(1e-7);
  expect(before.angleTo(spine.quaternion)).toBeLessThan(0.001);
  const calls: string[] = [];
  const tap: Frame = { ...frame(t, 3.54), sound: (name) => calls.push(name) };
  const vent = a.responses.get(a.adult)!(tap);
  if (!vent) throw Error("The responding animal must supply a bubble outlet");
  expect(vent.parent?.name).toBe("Head");
  const outlet = vent.getWorldPosition(new Vector3());
  expect(outlet.distanceTo(start)).toBeGreaterThan(0.67);
  expect(outlet.distanceTo(start)).toBeLessThan(1.38);
  a.responses.get(a.calf)!(tap);
  expect(calls).toEqual(["dolphin"]);
  for (const dt of [0.26, 1.02, 3, 5.04]) {
    if (dt === 3) {
      // Repeated taps during the return arc must not reset its offset.
      a.responses.get(a.calf)!({ ...tap, time: t + dt });
      expect(calls).toEqual(["dolphin"]);
    }
    a.update(frame(t + dt, 3.54));
    b.update(frame(t + dt, 3.54));
    const adult = a.adult.position.distanceTo(b.adult.position);
    const calf = a.calf.position.distanceTo(b.calf.position);
    if (dt < 0.36) {
      expect(
        vent.getWorldPosition(new Vector3()).distanceTo(outlet),
      ).toBeGreaterThan(0.13);
      expect(adult).toBeGreaterThan(0.03);
      expect(calf).toBeLessThan(1e-6);
      expect(initial.angleTo(fin.quaternion)).toBeGreaterThan(0.015);
    } else if (dt < 2) expect(calf).toBeGreaterThan(0.16);
    else if (dt > 5) expect(calf + adult).toBeLessThan(1e-6);
  }
});

test("alarm runs through a school, weakens on the way and dies out", () => {
  const fish = Array.from({ length: 12 }, (_, i) => ({
    pos: new Vector3(0.4 * i, 0, 0),
    dir: new Vector3(0, 0, 1),
    impulse: new Vector3(),
    alarm: i ? 0 : 1,
    fright: 0,
  }));
  const flock = schoolForces(fish, 1.2, 0.2, 1);
  const peak = fish.map(() => 0);
  const arrival = fish.map(() => 0);
  for (let i = 0; i < 240; i++) {
    flock();
    fish.forEach((a, j) => {
      a.alarm = approach(
        a.alarm,
        a.fright,
        1 / 60,
        a.fright > a.alarm ? 11.2 : 3.78,
      );
      if (a.alarm > peak[j]) {
        peak[j] = a.alarm;
        arrival[j] = i;
      }
    });
  }
  expect(peak[1]).toBeGreaterThan(0.1);
  for (let j = 2; j < 5; j++) {
    expect(peak[j]).toBeLessThan(peak[j - 1]);
    expect(arrival[j]).toBeGreaterThan(arrival[j - 1]);
  }
  expect(Math.max(...fish.map((a) => a.alarm))).toBeLessThan(0.02);
});

test("resting conures sidle together on the rope and part before a flight", () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera(55, 1.52, 0.1, 80);
  // Too far away to disturb them.
  camera.position.set(0, 1.65, 9);
  camera.updateMatrixWorld();
  const update = conures(
    scene,
    { load: (_, build) => build(skin) },
    environment(),
    camera,
  );
  const [first, second] = scene.children;
  update(frame(0.5, 0.1));
  const apart = first.position.distanceTo(second.position);
  let previous = first.position.clone();
  for (let t = 0.5; t < 12; t += 1 / 60) {
    update(frame(t, 0.1));
    expect(first.position.distanceTo(previous)).toBeLessThan(0.02);
    previous = first.position.clone();
  }
  expect(first.position.distanceTo(second.position)).toBeLessThan(apart * 0.55);
  // Both stay on the same rope.
  const rope = handrail(-1, -first.position.z);
  expect(first.position.x).toBeCloseTo(rope.x, 2);
});

test("fishing seabirds touch the water once per circle and never go under", () => {
  const hits: [number, number][] = [];
  const scene = new Scene();
  const update = seabirds(scene, environment(), (x, z) => hits.push([x, z]));
  const flock = scene.children[0] as InstancedMesh;
  const m = new Matrix4(),
    v = new Vector3();
  let low = Infinity;
  // One full circle of the lower birds takes just under 33 seconds.
  for (let i = 0; i < 32.7 * 60; i++) {
    update(frame(i / 60, 6));
    for (let j = 0; j < flock.count; j++) {
      flock.getMatrixAt(j, m);
      low = Math.min(low, v.setFromMatrixPosition(m).y);
    }
  }
  expect(hits).toHaveLength(2);
  expect(low).toBeGreaterThan(waterY + 0.05);
  expect(low).toBeLessThan(waterY + 0.1);
});

test("each macaw stays beside its mate and above the lagoon", () => {
  const scene = new Scene();
  const update = macaws(scene, environment(), new PerspectiveCamera());
  const flock = scene.children[0] as InstancedMesh;
  const m = new Matrix4();
  const at = Array.from({ length: 4 }, () => new Vector3());
  for (let t = 0; t < 30; t += 0.1) {
    update(frame(t, 2));
    at.forEach((v, i) => {
      flock.getMatrixAt(i, m);
      v.setFromMatrixPosition(m);
      expect(v.y).toBeGreaterThan(waterY + 4);
    });
    for (const i of [0, 2]) {
      const gap = at[i].distanceTo(at[i + 1]);
      // Clear of each other's wings, which span just over a metre.
      expect(gap).toBeGreaterThan(1.12);
      expect(gap).toBeLessThan(1.8);
    }
  }
});

test("fish alternate kicks with glides, and a fright overrides the glide", () => {
  for (const reef of [true, false]) {
    const fish = { phase: 1.3, effort: 0.6, pace: 1 };
    const efforts: number[] = [];
    let distance = 0;
    const n = 60 * 60;
    for (let i = 0; i < n; i++) {
      const before = fish.pace;
      swimGait(fish, i / 60, 1 / 60, reef, 0);
      expect(Math.abs(fish.pace - before)).toBeLessThan(0.05);
      efforts.push(fish.effort);
      distance += fish.pace / n;
    }
    const range = Math.max(...efforts) - Math.min(...efforts);
    expect(range).toBeGreaterThan(0.3);
    // The gait changes the rhythm, not how fast a school travels.
    expect(distance).toBeGreaterThan(0.9);
    expect(distance).toBeLessThan(1.1);
    for (let i = 0; i < 30; i++) swimGait(fish, i / 60, 1 / 60, reef, 1);
    expect(fish.effort).toBeGreaterThan(0.95);
  }
  // Tail, pectoral fins and streamers meet again when the phase wraps.
  for (const rate of [1, 1.52, 0.6, 0.4])
    expect(Math.sin(rate * strokePeriod)).toBeCloseTo(0, 8);
});

test("a flying bird drops the wing on the inside of its turn", () => {
  const bird = new Object3D(),
    wing = new Vector3();
  for (const sense of [-1, 1]) {
    fly(
      bird,
      (t, out) => out.set(6 * Math.cos(sense * t), 0, 6 * Math.sin(sense * t)),
      0.7,
    );
    // Point one wingtip at the middle of the circle.
    const centre = bird.position.clone().negate().normalize();
    bird.updateMatrixWorld();
    wing.set(1, 0, 0).applyQuaternion(bird.quaternion);
    if (wing.dot(centre) < 0) wing.negate();
    expect(wing.y).toBeLessThan(-0.3);
  }
});
