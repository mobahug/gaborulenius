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
  WebGLRenderTarget,
} from "three";
import { waitForGPU, primeView, textureUploads } from "../../src/world/loading";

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
