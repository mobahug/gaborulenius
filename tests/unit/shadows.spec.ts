import { strict as assert } from "node:assert";
import { test, expect } from "@playwright/test";
import {
  BoxGeometry,
  InstancedMesh,
  PerspectiveCamera,
  type SkinnedMesh,
  Texture,
  Mesh,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderTarget,
} from "three";
import { Swimmers } from "../../src/world/avoidance";
import { turtle } from "../../src/world/turtle";
import { humpbacks } from "../../src/world/humpbacks";
import { dolphins } from "../../src/world/dolphins";
import { dive } from "../../src/world/sea";
import { rigFixture } from "./rig-fixture";
import { environment } from "../../src/world/core";
import { swimmerLayer, swimmerShadows } from "../../src/world/reef-light";
import type { ShadowRenderer } from "../../src/world/shadow-map";
import { dragonflies } from "../../src/world/fliers";
import { foraging } from "../../src/world/foraging";
import { morphos } from "../../src/world/morpho";
import { shoal } from "../../src/world/shoal";
import { canopyLayer, shadows } from "../../src/world/sun";

function capture() {
  const env = environment();
  const scene = new Scene();
  const original = new WebGLRenderTarget(2, 2);
  let target: WebGLRenderTarget | null = original;
  const frames: {
    time: number;
    objects: string[];
    override: boolean;
    material?: string;
    size: number;
  }[] = [];
  const renderer: ShadowRenderer = {
    getRenderTarget: () => target,
    setRenderTarget: (next: WebGLRenderTarget | null) => {
      target = next;
    },
    render: (root, light) => {
      expect(env.baking.value).toBe(true);
      if (light.layers.isEnabled(swimmerLayer) && !scene.overrideMaterial) {
        expect(env.swimmerBlockers.value).toBeNull();
        expect(env.swimmerDepth.value).toBeNull();
      }
      const objects = root.children
        .filter((obj) => obj.layers.test(light.layers))
        .map((obj) => obj.name);
      frames.push({
        time: env.seconds.value,
        objects,
        override: !!scene.overrideMaterial,
        material: scene.overrideMaterial?.uuid,
        size: target!.width,
      });
    },
  };
  const add = (name: string, kind: string) => {
    const mesh = new Mesh(undefined, new ShaderMaterial({ name: kind }));
    mesh.name = name;
    scene.add(mesh);
    return mesh;
  };
  function check() {
    assert.equal(renderer.getRenderTarget(), original);
    expect(scene.overrideMaterial).toBeNull();
    expect(env.baking.value).toBe(false);
  }
  return { env, renderer, scene, frames, add, check };
}

test("rocks are baked once and each frame uses the current bird pose", () => {
  const { env, renderer, scene, frames, add, check } = capture();
  add("outcrop", "geology");
  add("macaw", "wildlife");
  add("mist", "mist");
  const draw = shadows(renderer, env, true)(scene, false);
  check();
  for (const tick of [1, 2, 3, 4]) {
    env.seconds.value = tick / 60;
    draw();
    check();
  }
  expect(frames[0]).toMatchObject({ objects: ["outcrop"], override: true });
  const sunlight = frames.slice(1).filter((f) => f.size > 512);
  const contact = frames.slice(1).filter((f) => f.size <= 512);
  expect(contact.map((f) => f.time)).toEqual(sunlight.map((f) => f.time));
  expect(sunlight.map((f) => f.time)).toEqual([1 / 60, 2 / 60, 3 / 60, 4 / 60]);
  for (const pass of frames.slice(1))
    expect(pass).toMatchObject({ objects: ["macaw"], override: false });
  assert.notEqual(env.depthAtlas.value, env.canopyAtlas.value);
  assert.ok(env.canopyAtlas.value);
});

test("one renderer shares the static depth shader across habitats", () => {
  const { scene, env, renderer, frames } = capture();
  const attach = shadows(renderer, env, false);
  attach(scene, false);
  attach(scene, true);
  expect(frames[0].material).toBeDefined();
  expect(frames[0].material).toEqual(frames[1].material);
});

test("nearby wildlife blocks skylight even under a solid canopy", () => {
  const { scene, env, renderer, frames, add, check } = capture();
  add("frog", "wildlife");
  add("trunk", "geology");
  add("leaf", "fern").layers.enable(canopyLayer);
  const light = shadows(renderer, env, false)(scene, false);
  env.visitorPosition.value.set(0.31, 1.63, -1.7);
  light();
  const projection = env.contactProjection.value.clone();
  const frog = new Vector3(0.73, 1, -2.36);
  const floor = frog
    .clone()
    .add(new Vector3(0, -0.064, 0))
    .applyMatrix4(projection);
  const top = frog.applyMatrix4(projection);
  expect(top.x).toBeCloseTo(floor.x, 8);
  expect(top.y).toBeCloseTo(floor.y, 8);
  expect(top.z).toBeLessThan(floor.z);
  expect(
    Math.max(Math.abs(top.x), Math.abs(top.y), Math.abs(top.z)),
  ).toBeLessThan(1);
  const depth = env.contactAtlas.value;
  assert.ok(depth);
  assert.notEqual(depth, env.canopyAtlas.value);
  expect(frames.at(-1)?.objects).toEqual(["frog"]);
  expect(frames.at(-2)?.objects).toEqual(["frog", "leaf"]);
  env.visitorPosition.value.z += 0.00001;
  light();
  expect(env.contactProjection.value.equals(projection)).toBe(true);
  env.visitorPosition.value.z = -37;
  light();
  expect(env.contactProjection.value.equals(projection)).toBe(false);
  assert.equal(env.contactAtlas.value, depth);
  check();
});

test("swimmer shadows follow the dive, exclude the stationary reef and stop in the dark", () => {
  const { env, renderer, scene, frames, add, check } = capture();
  add("coral", "geology");
  add("dolphin", "marine").layers.enable(swimmerLayer);
  const pass = swimmerShadows(renderer, env, scene, false);
  const draw = (eye: Vector3) => {
    pass.aim(eye);
    pass.draw();
  };
  env.sun.value.set(0.13, 0.91, -0.6).normalize();
  draw(new Vector3(0, -5, -22));
  const transform = env.swimmerProjection.value.clone();
  const depth = env.swimmerDepth.value;
  const blockers = env.swimmerBlockers.value;
  assert.ok(blockers);
  expect(blockers.generateMipmaps).toBe(true);
  const e = transform.elements;
  const pixelWidth = 2 / (frames[0].size * Math.hypot(e[0], e[4], e[8]));
  expect(env.swimmerTexel.value).toBeCloseTo(pixelWidth, 7);
  draw(new Vector3(0, -5.7, -23));
  expect(env.swimmerProjection.value.equals(transform)).toBe(false);
  assert.ok(depth);
  assert.equal(env.swimmerDepth.value, depth);
  assert.equal(env.swimmerBlockers.value, blockers);
  env.dark.value = 1;
  draw(new Vector3(0, -15, -40));
  check();
  expect(frames.map((f) => f.objects)).toEqual([["dolphin"], ["dolphin"]]);
});

test("the moving light resolves a small fish in the shallows without sliding over the reef", () => {
  const { scene, env, renderer, frames } = capture();
  const pass = swimmerShadows(renderer, env, scene, false);
  env.sun.value.set(0.13, 0.91, -0.6).normalize();
  const eye = new Vector3(0, -2, -4);
  pass.aim(eye);
  pass.draw();
  const sun = env.swimmerProjection.value;
  const point = new Vector3(0.3, -3, -9);
  const a = point.clone().applyMatrix4(sun);
  const b = point
    .clone()
    .add(new Vector3(0.2, 0, 0))
    .applyMatrix4(sun);
  expect(
    (Math.hypot(b.x - a.x, b.y - a.y) * frames[0].size) / 2,
  ).toBeGreaterThan(7);
  eye.z += 0.00001;
  pass.aim(eye);
  const c = point.applyMatrix4(sun);
  expect(c.x).toBeCloseTo(a.x, 9);
  expect(c.y).toBeCloseTo(a.y, 9);
});

for (const [name, setup, p, time] of [
  ["turtle", turtle, 2.53, 37.9],
  ["dolphin", dolphins, 3.68, 53.01],
  ["humpback", humpbacks, 3.77, 53.9],
] as const) {
  test(`visible ${name} fins stay inside the shadow map as the animal approaches`, async () => {
    const { res } = await rigFixture(name);
    const { scene, env, renderer } = capture();
    const camera = new PerspectiveCamera(55, 1, 0.045, 126);
    const swim = setup(scene, res, env, camera, new Swimmers(), new WeakMap());
    const body = scene.children[0];
    const skin = body.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh;
    expect(skin.layers.isEnabled(swimmerLayer)).toBe(true);
    for (const aspect of [1.6, 0.46]) {
      camera.aspect = aspect;
      env.screen.value.set(aspect * 880, 880);
      const light = swimmerShadows(renderer, env, scene, aspect < 1);
      const f = {
        time,
        p: aspect < 1 && name === "humpback" ? 3.85 : p,
        still: false,
        activity: 0,
        pointerX: 0,
        pointerY: 0,
      };
      dive(camera, f, env);
      light.aim(camera.position);
      swim(f);
      scene.updateMatrixWorld(true);
      const world = new Vector3(),
        clip = new Vector3();
      let edge = -1;
      for (let i = 0; i < skin.geometry.attributes.position.count; i += 23) {
        skin.getVertexPosition(i, world).applyMatrix4(skin.matrixWorld);
        clip.copy(world).project(camera);
        if (Math.max(Math.abs(clip.x), Math.abs(clip.y), Math.abs(clip.z)) > 1)
          continue;
        clip.copy(world).applyMatrix4(env.swimmerProjection.value);
        edge = Math.max(edge, Math.abs(clip.x), Math.abs(clip.y));
      }
      expect(edge).toBeGreaterThan(0);
      expect(edge).toBeLessThan(0.985);
    }
  });
}

test("each fish casts once through a change in detail, including from outside the camera", () => {
  const { scene, env } = capture();
  const camera = new PerspectiveCamera(55, 1, 0.045, 126);
  camera.updateMatrixWorld();
  const skin = {
    geometry: new BoxGeometry(),
    distant: new BoxGeometry(),
    color: new Texture(),
    normal: null,
  };
  env.swimmerProjection.value.makeScale(0.1, 0.1, 0.1);
  const draw = shoal(scene, env, camera, skin, "sardine", 3);
  const cast = scene.children.filter((m) =>
    m.layers.isEnabled(swimmerLayer),
  ) as InstancedMesh[];
  expect(cast).toHaveLength(1);
  const [shadows] = cast;
  expect(shadows.layers.test(camera.layers)).toBe(false);
  expect(shadows.geometry.attributes.position).toBe(
    skin.distant.attributes.position,
  );
  const [near, far] = scene.children.filter((m) =>
    m.layers.test(camera.layers),
  ) as InstancedMesh[];
  draw.start(1);
  for (const x of [0, 5, 21])
    draw.put(
      new Vector3(x, 0, -6),
      new Vector3(1, 0, 0),
      0.269,
      0.96,
      0.78,
      0.26,
      0.6,
      1,
    );
  draw.commit();
  expect([near.count, far.count, shadows.count]).toEqual([1, 1, 2]);
  expect(shadows.instanceMatrix.array.slice(0, 16)).toEqual(
    near.instanceMatrix.array.slice(0, 16),
  );
  expect(shadows.instanceColor!.array.slice(0, 3)).toEqual(
    far.instanceColor!.array.slice(0, 3),
  );
  draw.start(0);
  expect(shadows.visible).toBe(false);
  draw.start(1);
  env.dark.value = 1;
  draw.put(new Vector3(0, 0, -5), new Vector3(0, 0, 1), 0.2, 0, 0, 0, 0, 0);
  draw.commit();
  expect(shadows.visible).toBe(false);
});

test("insects cast with their animated wings in the same light pass as birds", () => {
  const { scene, renderer, env, frames } = capture();
  const camera = new PerspectiveCamera();
  const { wings, bodies } = morphos({ get: () => new Texture() }, env, 1);
  scene.add(wings, bodies);
  foraging(scene, env);
  dragonflies(scene, camera, env, () => 0);
  const light = shadows(renderer, env, true)(scene, false);
  light();
  expect(frames.at(-1)?.objects).toEqual(
    expect.arrayContaining([
      "Morpho bodies",
      "Morpho wings",
      "Dragonflies",
      "Dragonfly wings",
      "Fruit fly",
    ]),
  );
});
