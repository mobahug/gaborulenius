import { test, expect } from "@playwright/test";
import { birdNote } from "../../src/scene/timeline";
import { callFromPerch } from "../../src/audio/bird-call";
import { random } from "../../src/lib/math";

test("the two birds answer at different pitches and fall silent when their beaks close", () => {
  const rate = 24000;
  const measures = (["macaw", "toucan"] as const).map((kind) => {
    const note = new Float32Array(rate),
      next = random(22);
    callFromPerch(kind, note, rate, (a, b) => a + (b - a) * next());
    let gap = 0,
      peak = 0,
      crossings = 0,
      sounded = 0;
    for (let i = 0; i < note.length; i++) {
      if (!birdNote(kind, i / rate)) gap = Math.max(gap, Math.abs(note[i]));
      else sounded++;
      if (note[i] < 0 && note[i + 1] >= 0) crossings++;
      peak = Math.max(peak, Math.abs(note[i]));
    }
    expect(gap).toBe(0);
    expect(peak).toBeGreaterThan(0.023);
    expect(peak).toBeLessThan(0.16);
    return (crossings / sounded) * rate;
  });
  expect(measures[0]).toBeGreaterThan(measures[1] * 1.3);
});
