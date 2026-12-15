import { test, expect } from "@playwright/test";
import {
  AnimationMixer,
  Box3,
  PerspectiveCamera,
  Quaternion,
  type ShaderMaterial,
  Raycaster,
  Scene,
  Vector3,
  type SkinnedMesh,
  type WebGLRenderer,
} from "three";
import type { Frame } from "../../src/scene/timeline";
import { environment } from "../../src/world/core";
import { frog } from "../../src/world/frog";
import { Resources } from "../../src/world/resources";
import { walk } from "../../src/world/route";
import { rigFixture } from "./rig-fixture";

test("the deployed frog pushes off with extended hind legs, reaches forward and folds again", async () => {
  const { asset } = await rigFixture("frog");
  const frog = asset.scene.getObjectByProperty(
    "isSkinnedMesh",
    true,
  ) as SkinnedMesh;
  expect(frog, "a hop needs articulated feet").toBeDefined();
  const mixer = new AnimationMixer(asset.scene);
  mixer.clipAction(asset.animations[0]).play();
  const point = new Vector3();
  const pose = (t: number) => {
    mixer.setTime(t + 1 / 24);
    asset.scene.updateMatrixWorld(true);
    const bounds = new Box3(),
      positions: Vector3[] = [];
    for (let i = 0; i < frog.geometry.attributes.position.count; i++) {
      frog.localToWorld(frog.getVertexPosition(i, point));
      bounds.expandByPoint(point);
      positions.push(point.clone());
    }
    // A stray finger weighted to the other foot produces long slivers
    // during extension, even if the body bounds still look correct.
    const indices = frog.geometry.index!;
    let longest = 0;
    for (let i = 0; i < indices.count; i++) {
      const a = indices.getX(i),
        b = indices.getX(i % 3 === 2 ? i - 2 : i + 1);
      longest = Math.max(longest, positions[a].distanceTo(positions[b]));
    }
    expect(longest).toBeLessThan(0.18);
    return bounds;
  };
  const idle = pose(0),
    push = pose(0.36),
    finish = pose(0.996);
  expect(push.min.z).toBeLessThan(idle.min.z - 0.26);
  expect(push.max.z).toBeGreaterThan(idle.max.z + 0.06);
  expect(
    finish.max.distanceTo(idle.max) + finish.min.distanceTo(idle.min),
  ).toBeLessThan(0.008);
  expect(frog.skeleton.bones.some((b) => b.name === "Throat")).toBe(true);
});

async function byBridge(aspect: number) {
  const { res } = await rigFixture("frog");
  const env = environment(),
    scene = new Scene(),
    camera = new PerspectiveCamera(65, aspect, 0.05, 110);
  class Local extends Resources {
    override rig = res.rig;
  }
  const move = frog(
    scene,
    env,
    new Local({} as WebGLRenderer, {
      base: "",
      compact: false,
      gate: new Promise<void>(() => {}),
    }),
    camera,
  );
  const calls: string[] = [];
  const f: Frame = {
    p: 0.45,
    time: 0,
    still: false,
    activity: 0,
    pointerX: 0,
    pointerY: 0,
    sound: (kind) => calls.push(kind),
  };
  function step(time: number) {
    f.time = time;
    walk(camera, f, env);
    move(f);
    scene.updateMatrixWorld(true);
  }
  step(0);
  const animal = scene.getObjectByName("Dart frog")!;
  const tap = (time: number) => {
    const at = animal.position.clone().project(camera);
    f.hitX = at.x;
    f.hitY = -at.y;
    f.press = (f.press ?? 0) + 1;
    f.pressTime = time;
    step(time);
  };
  return { f, scene, animal, tap, camera, calls, step };
}
test("a tap launches a continuous arc to a moving leaf, repeated taps cannot restart it midair", async () => {
  for (const aspect of [390 / 844, 1.65]) {
    const { animal, scene, tap, step, calls, f, camera } =
      await byBridge(aspect);
    f.p = aspect < 1 ? 0.454 : 0.474;
    step(0.05);
    const from = animal.position.clone();
    expect(from.y).toBeCloseTo(1.57, 2);
    tap(0.1);
    const positions: Vector3[] = [];
    for (let i = 1; i <= 180; i++) {
      const t = 0.1 + i / 90;
      if (i === 18 || i === 43 || i === 70) tap(t);
      else step(t);
      positions.push(animal.position.clone());
    }
    expect(
      Math.max(
        ...positions.map((p, i) => p.distanceTo(positions[i - 1] ?? from)),
      ),
    ).toBeLessThan(0.053);
    expect(Math.max(...positions.map((p) => p.y))).toBeGreaterThan(
      from.y + 0.07,
    );
    const onLeaf = animal.position.clone();
    expect(from.distanceTo(onLeaf)).toBeGreaterThan(0.56);
    const postX = from.clone().project(camera).x,
      leafX = onLeaf.clone().project(camera).x;
    expect(leafX, "keep a phone tap on the leaf within reach").toBeLessThan(
      0.95,
    );
    expect(
      (leafX - postX) * aspect,
      "clear the post from the visitor's perspective",
    ).toBeGreaterThan(0.208);
    const ray = new Raycaster(onLeaf, new Vector3(0, -1, 0));
    const leaf = scene.getObjectByName("Landing leaf")!;
    expect(ray.intersectObject(leaf, false)[0]?.distance).toBeCloseTo(0.069, 2);
    expect(calls.filter((s) => s === "hop")).toHaveLength(1);
    expect(calls.filter((s) => s === "land")).toHaveLength(1);
    tap(2.2);
    for (let i = 1; i < 110; i++) step(2.2 + i / 60);
    expect(animal.position.distanceTo(from)).toBeLessThan(0.001);
    expect(calls.filter((s) => s === "hop")).toHaveLength(2);
  }
});
test("the frog turns to a nearby hand and trills once, then returns home on its own", async () => {
  const { camera, f, animal, step, tap, calls } = await byBridge(1.6);
  const origin = animal.position.clone(),
    at = origin.clone().project(camera);
  const throat = animal.getObjectByName("Throat")!;
  const base = throat.scale.length();
  f.cursor = true;
  f.pointerX = at.x + 0.025;
  f.pointerY = -at.y;
  let swell = 0;
  for (let i = 1; i <= 180; i++) {
    step(i / 60);
    swell = Math.max(swell, throat.scale.length() - base);
  }
  expect(calls.filter((s) => s === "frog")).toHaveLength(1);
  expect(swell).toBeGreaterThan(0.13);
  tap(3.1);
  step(4.3);
  const landed = animal.position.clone();
  camera.aspect = 390 / 844;
  step(4.4);
  expect(animal.position.distanceTo(landed)).toBeLessThan(0.015);
  for (let i = 270; i <= 900; i++) step(i / 60);
  expect(animal.position.distanceTo(origin)).toBeLessThan(0.001);
  expect(calls.filter((s) => s === "hop")).toHaveLength(2);
});
test("reduced motion and a tap elsewhere do not start a leap", async () => {
  const { animal, tap, step, f, calls } = await byBridge(1);
  const origin = animal.position.clone();
  f.still = true;
  tap(0.1);
  step(0.55);
  f.still = false;
  f.pressTime = 0.9;
  f.press = 2;
  f.hitX = -0.65;
  f.hitY = -0.1;
  step(0.9);
  step(1.47);
  expect(animal.position.distanceTo(origin)).toBeLessThan(0.001);
  expect(calls.includes("hop")).toBe(false);
});

test("the frog looks toward the visitor without rolling its head", async () => {
  const { f, animal, step, camera } = await byBridge(1.6);
  const target = animal.position.clone().project(camera);
  f.cursor = true;
  f.pointerX = target.x;
  f.pointerY = -target.y;
  for (let i = 1; i <= 38; i++) step(i / 60);
  const orientation = animal
    .getObjectByName("Head")!
    .getWorldQuaternion(new Quaternion());
  orientation.premultiply(animal.quaternion.clone().invert());
  const forward = new Vector3(0, 1, 0).applyQuaternion(orientation);
  const ear = new Vector3(1, 0, 0).applyQuaternion(orientation);
  expect(forward.x).toBeLessThan(-0.14);
  expect(Math.abs(ear.y)).toBeLessThan(0.035);
});
test("the frog taps a hind toe in bouts near prey, never in mid leap", async () => {
  const { f, animal, scene, step, tap } = await byBridge(1.6);
  const mesh = animal.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh;
  const fly = scene.getObjectByName("Fruit fly");
  expect(fly).toBeDefined();
  const toes = (mesh.material as ShaderMaterial).uniforms.toeLift.value;
  let peaks = 0,
    raised = false;
  for (let i = 1; i < 720; i++) {
    step(i / 60);
    if (toes.length() > 0.12) {
      if (!raised) peaks++;
      expect(fly!.visible).toBe(true);
      expect(fly!.position.distanceTo(animal.position)).toBeLessThan(0.3);
      raised = true;
    } else if (toes.length() < 0.05) raised = false;
  }
  expect(peaks).toBeGreaterThanOrEqual(4);
  expect(peaks).toBeLessThan(32);
  tap(12);
  for (let i = 1; i < 430; i++) {
    step(12 + i / 60);
    if (i > 10) expect(toes.length()).toBe(0);
  }
  f.still = true;
  step(20);
  expect(toes.length()).toBe(0);
});
