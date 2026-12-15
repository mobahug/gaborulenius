import { strict as assert } from "node:assert";
import { test, expect } from "@playwright/test";
import {
  type Camera,
  type Object3D,
  Texture,
  BoxGeometry,
  Mesh,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  WebGLRenderTarget,
} from "three";
import { waitForGPU, primeView, textureUploads } from "../../src/world/loading";
import { environment } from "../../src/world/core";
import { pool } from "../../src/world/pool";

function gpu(status: number[]) {
  const calls: string[] = [];
  const fence = {} as WebGLSync;
  const gl = {
    SYNC_GPU_COMMANDS_COMPLETE: 1,
    TIMEOUT_EXPIRED: 2,
    isContextLost: () => false,
    fenceSync: () => fence,
    flush: () => calls.push("flush"),
    deleteSync: (sync: WebGLSync) => {
      assert.equal(sync, fence);
      calls.push("delete");
    },
    clientWaitSync: (sync: WebGLSync, flags: number, timeout: number) => {
      assert.equal(sync, fence);
      expect([flags, timeout]).toEqual([0, 0]);
      calls.push("poll");
      return status.shift() ?? 0;
    },
  };
  return { gl: gl as unknown as WebGL2RenderingContext, calls };
}
test("shader startup yields to input with no blocking GPU wait", async () => {
  const { gl, calls } = gpu([2, 2, 1]);
  setTimeout(() => calls.push("input"), 0);
  await waitForGPU(gl);
  expect(calls.at(0)).toEqual("flush");
  expect(calls.indexOf("input")).toBeGreaterThan(0);
  expect(calls.indexOf("input")).toBeLessThan(calls.lastIndexOf("poll"));
  expect(calls.at(-1)).toEqual("delete");
});
test("a lost context interrupts warmup and releases its fence", async () => {
  const { gl, calls } = gpu([2, 2, 2]);
  gl.isContextLost = () => calls.includes("poll");
  await waitForGPU(gl);
  expect(calls.filter((s) => s === "poll")).toHaveLength(1);
  expect(calls.at(-1)).toEqual("delete");
});

test("the lagoon and shore share the floor shader until both maps reach the GPU", async () => {
  const { gl, calls } = gpu([2, 1]);
  const original = new WebGLRenderTarget();
  let target: WebGLRenderTarget | null = original;
  const captures: ShaderMaterial[] = [];
  const renderer = {
    getContext: () => gl,
    getRenderTarget: () => target,
    setRenderTarget: (next: WebGLRenderTarget | null) => {
      target = next;
    },
    render(scene: Object3D) {
      assert(scene instanceof Scene);
      const shader = scene.overrideMaterial;
      assert(shader instanceof ShaderMaterial);
      captures.push(shader);
      calls.push("draw " + target?.height);
      if (captures.length === 1)
        shader.addEventListener("dispose", () => calls.push("released"));
    },
  };
  const surface = pool(environment(), renderer, { get: () => new Texture() });
  const trail = new Scene(),
    shore = new Scene();
  const finished = surface.prepare(trail, shore);
  expect(new Set(captures).size).toBe(1);
  assert.equal(target, original);
  expect(trail.overrideMaterial).toBeNull();
  expect(shore.overrideMaterial).toBeNull();
  expect(calls.slice(0, 2)).toEqual(["draw 1620", "draw 840"]);
  expect(calls).not.toContain("released");
  await finished;
  expect(calls.at(-1)).toBe("released");
  expect(calls).toContain("poll");
});

test("the open sea filters its reflection without charging the lagoon for mipmaps", () => {
  const env = environment();
  env.screen.value.set(1440, 900);
  const camera = new PerspectiveCamera();
  const lagoon = new Scene(),
    shore = new Scene();
  const refresh: boolean[] = [];
  const surface = pool(
    env,
    {
      getContext: () => gpu([]).gl,
      getRenderTarget: () => null,
      setRenderTarget(target) {
        if (target) {
          const map = target.texture;
          assert(map instanceof Texture);
          refresh.push(map.generateMipmaps);
        }
      },
      render() {},
    },
    { get: () => new Texture() },
  );
  // Even a jump via the site navigation within a single frame must
  // refresh the reflection, while two views of the same pool can share it.
  for (const p of [2, 2, 6, 6, 2]) {
    surface.draw(p > 4 ? shore : lagoon, camera, {
      p,
      time: 0,
      pointerX: 0,
      pointerY: 0,
      activity: 0,
      still: true,
    });
  }
  expect(refresh).toEqual([false, true, false]);
});

test("background textures leave room for frames and one failure cannot block later uploads", async () => {
  const log: string[] = [];
  const upload = textureUploads(
    {
      initTexture(texture) {
        log.push(texture.name);
        if (texture.name === "damaged") throw new Error("upload");
        setTimeout(() => log.push("frame"), 0);
      },
    },
    true,
  );
  const ready = ["coral", "damaged", "turtle"].map((name) => {
    const texture = new Texture();
    texture.name = name;
    return upload(texture);
  });
  const results = await Promise.allSettled(ready);
  expect(results.map((r) => r.status)).toEqual([
    "fulfilled",
    "rejected",
    "fulfilled",
  ]);
  expect(log.slice(0, 4)).toEqual(["coral", "frame", "damaged", "turtle"]);
});

test("priming a later scene releases the target between batches and keeps its camera independent", async () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera();
  camera.position.z = -15;
  camera.updateMatrixWorld();
  const original = new WebGLRenderTarget(1, 1);
  let target: WebGLRenderTarget | null = original;
  const visits: number[] = [],
    meshes: Object3D[] = Array.from(
      { length: 6 },
      () => new Mesh(new BoxGeometry()),
    );
  meshes[2].visible = false;
  scene.add(...meshes);
  const { gl } = gpu([]);
  let released = false;
  const renderer = {
    getRenderTarget: () => target,
    setRenderTarget: (t: WebGLRenderTarget | null) => {
      target = t;
    },
    render: (child: Object3D, view: Camera) => {
      assert.notEqual(target, original);
      expect(view.position.z).toEqual(-15);
      visits.push(meshes.indexOf(child));
      if (visits.length === 1) {
        target!.addEventListener("dispose", () => {
          released = true;
        });
        camera.position.z = 0;
      }
    },
  };
  await primeView(renderer, gl, scene, camera, 0);
  assert.equal(target, original);
  expect(visits).toEqual([0, 1, 3, 4, 5]);
  expect(scene.children).toHaveLength(6);
  expect(released).toBe(true);
});
