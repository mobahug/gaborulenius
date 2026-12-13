import { strict as assert } from "node:assert";
import { test, expect } from "@playwright/test";
import { Mesh, Scene, ShaderMaterial, Vector3, WebGLRenderTarget } from "three";
import { environment } from "../../src/world/core";
import { swimmerLayer, swimmerShadows } from "../../src/world/reef-light";
import type { ShadowRenderer } from "../../src/world/shadow-map";
import { shadows } from "../../src/world/sun";

function capture() {
  const env = environment();
  const scene = new Scene();
  const original = new WebGLRenderTarget(2, 2);
  let target: WebGLRenderTarget | null = original;
  const frames: {
    time: number;
    objects: string[];
    override: boolean;
    size: number;
  }[] = [];
  const renderer: ShadowRenderer = {
    getRenderTarget: () => target,
    setRenderTarget: (next: WebGLRenderTarget | null) => {
      target = next;
    },
    render: (root, light) => {
      expect(env.baking.value).toBe(true);
      const objects = root.children
        .filter((obj) => obj.layers.test(light.layers))
        .map((obj) => obj.name);
      frames.push({
        time: env.seconds.value,
        objects,
        override: !!scene.overrideMaterial,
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
  expect(frames.slice(1).map((f) => f.time)).toEqual([
    1 / 60,
    2 / 60,
    3 / 60,
    4 / 60,
  ]);
  for (const pass of frames.slice(1))
    expect(pass).toMatchObject({ objects: ["macaw"], override: false });
  assert.notEqual(env.depthAtlas.value, env.canopyAtlas.value);
  assert.ok(env.canopyAtlas.value);
});

test("swimmer shadows follow the dive, exclude the stationary reef and stop in the dark", () => {
  const { env, renderer, scene, frames, add, check } = capture();
  add("coral", "geology");
  add("dolphin", "marine").layers.enable(swimmerLayer);
  const draw = swimmerShadows(renderer, env, scene, false);
  env.sun.value.set(0.13, 0.91, -0.6).normalize();
  draw(new Vector3(0, -5, -22));
  const transform = env.swimmerProjection.value.clone();
  const depth = env.swimmerDepth.value;
  draw(new Vector3(0, -5.7, -23));
  expect(env.swimmerProjection.value.equals(transform)).toBe(false);
  assert.ok(depth);
  assert.equal(env.swimmerDepth.value, depth);
  env.dark.value = 1;
  draw(new Vector3(0, -15, -40));
  check();
  expect(frames.map((f) => f.objects)).toEqual([["dolphin"], ["dolphin"]]);
});
