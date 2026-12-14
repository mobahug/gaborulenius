import { test, expect } from "@playwright/test";
import {
  AnimationMixer,
  type SkinnedMesh,
  Vector3,
  Scene,
  PerspectiveCamera,
} from "three";
import type { Frame } from "../../src/scene/timeline";
import { turtle } from "../../src/world/turtle";
import { Swimmers } from "../../src/world/avoidance";
import { environment } from "../../src/world/core";
import { dive } from "../../src/world/sea";
import type { Responses } from "../../src/world/rig";
import { rigFixture } from "./rig-fixture";

test("the turtle pulls through the water, steers with both rear flippers and keeps a rigid shell", async () => {
  const { asset } = await rigFixture("turtle");
  const { scene, animations } = asset;
  const mesh = scene.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh;
  expect(mesh, "the deployed turtle has articulated flippers").toBeDefined();
  const clip = animations[0];
  const mixer = new AnimationMixer(scene);
  scene.updateMatrixWorld(true);
  const position = (i: number) =>
    mesh.localToWorld(mesh.getVertexPosition(i, new Vector3()));
  // Find real surface points in bind space. Meshopt is free to reorder them.
  const coords = mesh.geometry.attributes.position;
  const rest = Array.from({ length: coords.count }, (_, i) =>
    new Vector3().fromBufferAttribute(coords, i),
  );
  // GLB quantisation folds the unit conversion into the inverse bind matrices.
  const length =
    Math.max(...rest.map((v) => v.z)) - Math.min(...rest.map((v) => v.z));
  rest.forEach((v) => v.divideScalar(length));
  function nearest(x: number, y: number, z: number) {
    const target = new Vector3(x, y, z);
    let at = 0;
    for (let i = 1; i < rest.length; i++)
      if (
        rest[i].distanceToSquared(target) < rest[at].distanceToSquared(target)
      )
        at = i;
    expect(rest[at].distanceTo(target)).toBeLessThan(0.026);
    return at;
  }
  const front = [-1, 1].map((side) => nearest(side * 0.41, -0.212, 0.032));
  const rear = [-1, 1].map((side) => nearest(side * 0.173, 0.069, -0.481));
  const shell = [
    nearest(0, 0.211, -0.01),
    nearest(-0.202, 0.074, 0.02),
    nearest(0.202, 0.074, 0.02),
  ];
  mixer.clipAction(clip).play();
  const frames = Array.from({ length: 192 }, (_, i) => {
    mixer.setTime(((clip.duration - 1 / 24) * i) / 192 + 1 / 24);
    scene.updateMatrixWorld(true);
    return {
      front: front.map(position),
      rear: rear.map(position),
      shell: shell.map(position),
    };
  });
  const span = (v: number[]) => Math.max(...v) - Math.min(...v);
  for (const side of [0, 1]) {
    expect(span(frames.map((f) => f.front[side].y))).toBeGreaterThan(0.31);
    expect(span(frames.map((f) => f.front[side].z))).toBeGreaterThan(0.15);
    expect(span(frames.map((f) => f.rear[side].y))).toBeGreaterThan(0.034);
  }
  // Opposite strokes would make a turtle paddle like a person.
  expect(
    Math.max(...frames.map((f) => Math.abs(f.front[0].y - f.front[1].y))),
  ).toBeLessThan(0.103);
  for (const i of [1, 2])
    expect(
      span(frames.map((f) => f.shell[0].distanceTo(f.shell[i]))),
    ).toBeLessThan(0.001);
});

test("the turtle swims forward while stationary or scrolling in either direction and gives the diver clearance", async () => {
  const { res } = await rigFixture("turtle");
  const env = environment();
  for (const aspect of [390 / 844, 1.6]) {
    const scene = new Scene(),
      eye = new PerspectiveCamera(55, aspect, 0.1, 80);
    env.screen.value.set(800 * aspect, 800);
    const responses: Responses = new WeakMap();
    const update = turtle(scene, res, env, eye, new Swimmers(), responses);
    const [animal] = scene.children;
    const frame: Frame = {
      time: 0,
      p: 3,
      still: false,
      activity: 0,
      pointerX: 0,
      pointerY: 0,
    };
    const last = new Vector3(),
      forward = new Vector3(),
      velocity = new Vector3();
    let slow = Infinity,
      fast = 0,
      slip = 0,
      jump = 0,
      gap = Infinity;
    for (let i = 0; i < 960; i++) {
      frame.time = i / 30;
      frame.p = 3;
      dive(eye, frame, env);
      update(frame);
      if (i) {
        velocity.subVectors(animal.position, last).multiplyScalar(30);
        slow = Math.min(slow, velocity.length());
        fast = Math.max(fast, velocity.length());
        animal.getWorldDirection(forward);
        slip = Math.max(slip, velocity.angleTo(forward));
      }
      last.copy(animal.position);
      for (const p of [2.83, 3.21, 3.32, 3.43, 3.57, 3.16]) {
        frame.p = p;
        dive(eye, frame, env);
        update(frame);
        gap = Math.min(gap, animal.position.distanceTo(eye.position));
        jump = Math.max(jump, animal.position.distanceTo(last));
      }
    }
    expect(jump).toBeLessThan(1e-6);
    expect(slow).toBeGreaterThan(0.18);
    expect(fast).toBeLessThan(1.36);
    expect(fast - slow).toBeGreaterThan(0.21);
    expect(slip).toBeLessThan(0.145);
    expect(gap).toBeGreaterThan(1);
  }
});

test("the turtle turns its head before banking, steers with the rear flippers and settles back", async () => {
  const { res } = await rigFixture("turtle");
  const eye = new PerspectiveCamera(55, 1.67, 0.1, 80),
    env = environment();
  const simulation = () => {
    const scene = new Scene(),
      responses: Responses = new WeakMap();
    const update = turtle(scene, res, env, eye, new Swimmers(), responses);
    const [body] = scene.children;
    return { body, update, call: responses.get(body)! };
  };
  const free = simulation(),
    alert = simulation();
  const step = (time: number) => {
    const f = {
      time: 45.4 + time,
      p: 3,
      still: false,
      activity: 0,
      pointerX: 0,
      pointerY: 0,
    };
    dive(eye, f, env);
    free.update(f);
    alert.update(f);
    return f;
  };
  const motion = (name: string) =>
    free.body
      .getObjectByName(name)!
      .quaternion.angleTo(alert.body.getObjectByName(name)!.quaternion);
  alert.call(step(0));
  step(0.32);
  expect(motion("Head")).toBeGreaterThan(0.065);
  const pause = alert.body.getObjectByName("Head")!.quaternion.clone();
  for (let i = 0; i < 60; i++) step(0.32);
  expect(
    pause.angleTo(alert.body.getObjectByName("Head")!.quaternion),
  ).toBeLessThan(0.001);
  step(1.13);
  expect(motion("RudderL") + motion("RudderR")).toBeGreaterThan(0.113);
  step(4.7);
  for (const name of ["Head", "Neck", "RudderL", "RudderR"])
    expect(motion(name)).toBeLessThan(0.001);
});

test("a turtle tap starts a small exhale at its moving beak and one gentle bank", async () => {
  const { res } = await rigFixture("turtle");
  const env = environment(),
    eye = new PerspectiveCamera(55, 1.6, 0.1, 80);
  const scene = new Scene(),
    responses: Responses = new WeakMap();
  const update = turtle(scene, res, env, eye, new Swimmers(), responses);
  const [animal] = scene.children;
  const mesh = animal.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh;
  const calls: string[] = [];
  const frame: Frame = {
    p: 3,
    time: 45.4,
    still: false,
    activity: 0,
    pointerX: 0,
    pointerY: 0,
    sound: (kind) => calls.push(kind),
  };
  const advance = (dt: number) => {
    frame.time = 45.4 + dt;
    dive(eye, frame, env);
    update(frame);
    scene.updateMatrixWorld(true);
  };
  advance(1.05);
  const coast = animal.quaternion.clone();
  advance(0);
  const respond = responses.get(animal)!;
  const vent = respond(frame);
  if (!vent) throw Error("Expected an exhale");
  const position = mesh.geometry.attributes.position;
  const nose = new Vector3(),
    point = new Vector3();
  let idx = 0;
  for (let i = 1; i < position.count; i++)
    if (position.getZ(i) > position.getZ(idx)) idx = i;
  for (const dt of [0.1, 0.21, 1.05]) {
    advance(dt);
    mesh.localToWorld(mesh.getVertexPosition(idx, nose));
    expect(vent.getWorldPosition(point).distanceTo(nose)).toBeLessThan(0.045);
  }
  expect(coast.angleTo(animal.quaternion)).toBeGreaterThan(0.13);
  expect(respond(frame)).toBeUndefined();
  expect(calls).toEqual(["bubbles"]);
});
