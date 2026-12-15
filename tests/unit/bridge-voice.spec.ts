import { expect, test } from "@playwright/test";
import { ropeStrain, timber, woodenStep } from "../../src/audio/bridge";
import { random } from "../../src/lib/math";
import { crossingStep, plankAtStep, plankCount } from "../../src/scene/trail";
import { tourPosition } from "../../src/scene/tour";

test("the guided walk contacts the same planks in reverse and skips long jumps", () => {
  function cross(hz: number, reverse: boolean) {
    const boards: number[] = [];
    const position = (tick: number) =>
      tourPosition(reverse ? 29 - tick / hz : tick / hz);
    for (let i = 1; i <= 29 * hz; i++) {
      const index = crossingStep(position(i - 1), position(i));
      if (index === undefined) continue;
      const board = plankAtStep(index);
      if (board !== undefined) boards.push(board);
    }
    return boards;
  }
  const planks = cross(60, false);
  expect(planks).toHaveLength(27);
  expect(planks[0]).toBeLessThan(3);
  expect(planks.at(-1)).toBeGreaterThanOrEqual(plankCount - 3);
  expect(cross(20, true).reverse()).toEqual(planks);
  expect(cross(120, false)).toEqual(planks);
  expect(crossingStep(-1, 1)).toBeUndefined();
  expect(crossingStep(0.7, 0.7)).toBeUndefined();
  expect(crossingStep(0.1, 1.12)).toBeUndefined();
  expect(crossingStep(5.2, 5.25)).toBeUndefined();
});

test("wood has a brief attack and the load continues into a quieter rope sound", () => {
  for (const rate of [24000, 44100, 48000]) {
    const rand = random(815);
    function voice(create: typeof woodenStep, index: number) {
      const samples = new Float32Array(Math.round(rate * 0.56));
      create(timber(index))(samples, rate, (a, b) => a + (b - a) * rand());
      let sum = 0,
        peak = 0,
        tail = 0,
        window = 0,
        loudest = 0;
      for (let i = 0; i < samples.length; i++) {
        const a = samples[i];
        sum += a * a;
        window += a * a;
        if (i % Math.round(rate * 0.025) === 0) {
          loudest = Math.max(loudest, window);
          window = 0;
        }
        peak = Math.max(peak, Math.abs(a));
        if (i > rate * 0.16) tail += a * a;
      }
      expect(peak).toBeLessThan(0.88);
      expect(samples.at(-1)).toBe(0);
      return { energy: sum / rate, late: tail / sum, loudest };
    }
    const wood = voice(woodenStep, 1),
      rope = voice(ropeStrain, 1);
    expect(wood.late).toBeLessThan(0.04);
    expect(rope.energy).toBeLessThan(wood.energy);
    expect(rope.loudest).toBeLessThan(0.5 * wood.loudest);
    expect(rope.late).toBeGreaterThan(0.1);
    expect(rope.energy).toBeGreaterThan(0.00001);
    const center = timber(53),
      end = timber(0);
    expect(center.flex).toBeGreaterThan(end.flex + 0.9);
    expect(timber(53)).toEqual(center);
    expect(timber(58).pitch).not.toEqual(center.pitch);
  }
});
