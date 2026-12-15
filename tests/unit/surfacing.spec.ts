import { test, expect } from "@playwright/test";
import { Scene, Vector3 } from "three";
import { surfaceVisitors } from "../../src/world/surfacing";
import { environment } from "../../src/world/core";
import { waterY } from "../../src/world/route";
import { type PlayEffect } from "../../src/scene/timeline";
import { rigFixture } from "./rig-fixture";

async function coast() {
  const env = environment(),
    scene = new Scene();
  const { group, load, update } = surfaceVisitors(env);
  scene.add(group);
  const dolphin = await rigFixture("dolphin"),
    whale = await rigFixture("humpback");
  load({
    rig(name, apply) {
      (name === "dolphin" ? dolphin : whale).res.rig(name, apply);
    },
  });
  return { env, group, update };
}
const frame = (time: number, p = 6) => ({
  time,
  p,
  still: false,
  activity: 0,
  pointerX: 0,
  pointerY: 0,
});
test("the headland has quiet intervals between arcs and a breath above the waves", async () => {
  const { env, group, update } = await coast();
  const [first, second, adult] = [
    "Porpoising adult",
    "Porpoising calf",
    "Surfacing humpback",
  ].map((name) => group.getObjectByName(name)!);
  const origin = new Vector3();
  const out = adult.getObjectByName("Blowhole")!;
  let max = -10,
    peaks = 0,
    breath = -5,
    flying = false,
    quiet = 0;
  for (let j = 0; j < 57 * 30; j++) {
    const t = j / 30;
    update(frame(t));
    if (first.visible) {
      max = Math.max(max, first.position.y - waterY);
      if (!flying) peaks++;
      const direction = first.getWorldDirection(origin);
      if (first.position.y > waterY + 0.23 && Math.abs(direction.y) > 0.33) {
        const y = first.position.y;
        update(frame(t + 0.012));
        expect((first.position.y - y) * direction.y).toBeGreaterThan(0);
      }
    }
    flying = first.visible;
    if (adult.visible)
      breath = Math.max(breath, out.getWorldPosition(origin).y - waterY);
    if (!adult.visible && !first.visible && !second.visible) quiet++;
  }
  expect(quiet).toBeGreaterThan(24 * 30);
  expect(max).toBeGreaterThan(1.11);
  expect(peaks).toBeGreaterThanOrEqual(2);
  expect(breath).toBeGreaterThan(0.16);
  update({ ...frame(68), still: true });
  expect(group.visible).toBeFalsy();
  expect(env.breakers.value.every((r) => !r.w)).toBeTruthy();
});

test("each breach and breath sounds once, even on a slow frame or a second circuit", async () => {
  const { update } = await coast();
  const hits: number[] = [],
    blows: number[] = [],
    gains: number[] = [],
    pans: number[] = [];
  let t = 0;
  const sound: PlayEffect = (kind, x, strength) => {
    if (kind === "blow") blows.push(t);
    if (kind === "spray") {
      hits.push(t);
      gains.push(strength ?? 1);
      pans.push(x);
    }
  };
  const paint = (time: number, p = 6, still = false) => {
    t = time;
    update({ ...frame(t, p), still, sound });
  };
  for (let n = 0; n < 60 * 20; n++) {
    paint(n / 20);
    paint(n / 20);
  }
  expect(blows).toHaveLength(2);
  expect(blows[0]).toBeCloseTo(13.717, 1);
  expect(blows[1]).toBeCloseTo(41.43, 1);
  expect(hits).toHaveLength(10);
  const halfFlight = Math.sqrt((2 * 1.381) / 9.81);
  for (const [j, at] of [2.481 - halfFlight, 2.481 + halfFlight].entries()) {
    expect(hits[j]).toBeGreaterThanOrEqual(at);
    expect(hits[j] - at).toBeLessThan(1 / 20);
  }
  expect(gains[0]).toBeLessThan(gains[1]);
  expect(gains[3]).toBeLessThan(gains[1]);
  expect(pans[0]).toBeLessThan(pans[1]);
  expect(pans[4]).toBeGreaterThan(pans[5]);
  // Skip across the next breath, then leave the scene. The world
  // should not replay missed cues, even on a return to the same stop.
  paint(68);
  paint(69, 4);
  for (let n = 0; n < 200; n++) paint(70 + n * 0.1, 6, true);
  expect(hits).toHaveLength(10);
  expect(blows).toHaveLength(2);
});
