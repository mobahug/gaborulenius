import { test, expect } from "@playwright/test";
import { Scene, Texture, type Mesh } from "three";
import { environment } from "../../src/world/core";
import { cascades } from "../../src/world/falls";
import { gorge, lagoon, ribbon, parcel } from "../../src/world/cascade-profile";
import { surgeHeight, impacts } from "../../src/world/plunge-waves";
import { waterY } from "../../src/world/route";

test("the side fall lands on a rock shelf and feeds its lower streams", () => {
  const upper = lagoon.find((x) => x.base > waterY);
  expect(upper).toBeDefined();
  const next = lagoon.filter((x) => x.lip === upper!.base);
  expect(next.length).toBeGreaterThan(1);
  const contact = parcel(ribbon(upper!, 0.5), 1);
  for (const fall of next) {
    expect(fall.z).toBeGreaterThan(contact.z);
    expect(fall.z - contact.z).toBeLessThan(1.38);
    expect(Math.abs(fall.x - contact.x)).toBeLessThan(upper!.width * 0.83);
    expect(fall.base).toBe(waterY);
  }
});

test("water accelerates from a fixed, irregular lip and reaches its own splash line", () => {
  for (const channel of [...gorge, ...lagoon]) {
    let lowest = Infinity,
      highest = -Infinity;
    for (let i = 0; i <= 12; i++) {
      const water = ribbon(channel, i / 12);
      const lip = parcel(water, 0),
        mid = parcel(water, 0.5),
        base = parcel(water, 1);
      expect(lip.y - mid.y).toBeCloseTo((lip.y - channel.base) / 4, 5);
      expect(base.y).toBeCloseTo(channel.base, 6);
      expect(base.z - lip.z).toBeGreaterThan(0.264);
      expect(base.z - lip.z).toBeLessThan(3.2);
      expect(base.x - lip.x).toBeCloseTo(2 * (mid.x - lip.x), 6);
      expect(Math.abs(base.x - channel.x)).toBeLessThan(
        channel.width * 0.73 + 0.17,
      );
      lowest = Math.min(lowest, lip.y);
      highest = Math.max(highest, lip.y);
    }
    expect(highest - lowest).toBeGreaterThan(0.025);
  }
});

test("the waterfall keeps a bounded draw budget, even with multiple ledges", () => {
  const scene = new Scene(),
    env = environment();
  const draw = cascades(scene, env, { get: () => new Texture() });
  const views = (s: number) => {
    draw(s);
    let count = 0,
      vertices = 0;
    scene.traverseVisible((obj) => {
      const geo = (obj as Mesh).geometry;
      if (!geo) return;
      vertices += geo.attributes.position.count;
      expect(obj.layers.isEnabled(1)).toBe(true);
      expect(geo.boundingSphere?.radius).toBeGreaterThan(0);
      count++;
    });
    return { count, vertices };
  };
  const both = views(14);
  expect(both.count).toBeLessThanOrEqual(6);
  expect(both.vertices).toBeLessThan(39200);
  expect(views(44).count).toBeLessThan(both.count);
  expect(views(-10).count).toBeLessThan(both.count);
});

test("plunge waves radiate from the impact zones and die out before the next pool", () => {
  expect(impacts).toHaveLength(3);
  for (const site of impacts) {
    let near = 0,
      far = 0;
    for (let i = 0; i < 180; i++) {
      const t = i / 60;
      near += Math.abs(surgeHeight(site.x, site.z + 1.35, t));
      // Sample outwards to keep the adjacent waterfall outside the test.
      far += Math.abs(
        surgeHeight(
          site.x + (Math.sign(site.x) * site.reach * 0.53) / site.stretch,
          site.z + site.reach * 0.74,
          t,
        ),
      );
      expect(Math.abs(surgeHeight(site.x, site.z + 1.35, t))).toBeLessThan(
        0.083,
      );
      expect(surgeHeight(site.x, -38, t)).toBe(0);
    }
    expect(near / 180).toBeGreaterThan(0.009);
    expect(far).toBeLessThan(near * 0.14);
  }
});
