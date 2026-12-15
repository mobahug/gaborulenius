import { createHash } from "node:crypto";
import { readdir } from "node:fs/promises";
import { Mesh } from "three";
import { rigFixture } from "./rig-fixture";
import { test, expect } from "@playwright/test";
import { compactAssets } from "../../src/scene/connection";

test("use lighter textures for a data request or a slow download, never for screen size alone", () => {
  const request = (
    responseStart: number,
    responseEnd: number,
    transferSize = 75000,
  ) => ({ responseStart, responseEnd, transferSize });
  expect(compactAssets({ saveData: true }, [request(80, 90)])).toBe(true);
  expect(compactAssets({ effectiveType: "3g" }, [])).toBe(true);
  expect(compactAssets({ downlink: 1.75 }, [])).toBe(true);
  expect(compactAssets(undefined, [request(10, 420), request(30, 468)])).toBe(
    true,
  );
  expect(compactAssets(undefined, [request(10, 98), request(30, 126)])).toBe(
    false,
  );
  expect(compactAssets(undefined, [request(1, 670, 0)])).toBe(false);
  expect(compactAssets(undefined, [request(680, 706)])).toBe(false);
  expect(compactAssets(undefined, [])).toBe(false);
});

test("compact models keep the original geometry, poses and animation samples", async () => {
  // Read the shipped GLBs with the same decoder as the live world. This
  // catches editing one rig without refreshing its smaller skin variant.
  async function signature(name: string, compact: boolean) {
    const { asset } = await rigFixture(name, compact);
    const digest = createHash("sha256");
    asset.scene.traverse((node) => {
      digest.update(JSON.stringify([node.name, node.matrix.elements]));
      if (!(node instanceof Mesh)) return;
      const geometry = node.geometry;
      if (geometry.index) digest.update(geometry.index.array);
      for (const key of Object.keys(geometry.attributes).sort()) {
        const attribute = geometry.attributes[key];
        digest.update(key).update(attribute.array);
      }
    });
    for (const clip of asset.animations) {
      for (const track of clip.tracks)
        digest.update(track.name).update(track.times).update(track.values);
    }
    return digest.digest("hex");
  }
  const files = (await readdir("public/compact/models")).filter((f) =>
    f.endsWith(".glb"),
  );
  expect(files).toEqual(
    expect.arrayContaining(["humpback.glb", "turtle.glb", "macaw.glb"]),
  );
  for (const file of files) {
    const name = file.slice(0, -4);
    expect(await signature(name, true), file).toBe(
      await signature(name, false),
    );
  }
});
