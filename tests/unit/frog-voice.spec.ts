import { test, expect } from "@playwright/test";
import { random } from "../../src/lib/math";
import { frogCall } from "../../src/scene/timeline";
import { dartTrill } from "../../src/audio/dart-trill";

test("the frog voice has a pulsed, high-frequency buzz matching the animated throat", () => {
  for (const sampleRate of [24_000, 44_100, 48_000]) {
    const data = new Float32Array(sampleRate),
      next = random(490);
    dartTrill(data, sampleRate, (a, b) => a + (b - a) * next());
    const energy = (a: number, b: number) => {
      let sum = 0;
      for (
        let i = Math.round(a * sampleRate);
        i < Math.round(b * sampleRate);
        i++
      )
        sum += data[i] ** 2;
      return Math.sqrt(sum / (sampleRate * (b - a)));
    };
    expect(Math.abs(data[0])).toBe(0);
    expect(energy(0.8, 1)).toBe(0);
    const mid = energy(0.15, 0.55);
    expect(mid).toBeGreaterThan(0.013);
    expect(mid).toBeLessThan(0.065);
    expect(energy(0.003, 0.032)).toBeLessThan(mid * 0.26);
    expect(energy(0.65, 0.78)).toBeLessThan(mid * 0.63);
    // Compare the periods of the glottal pulses and their resonance.
    let peaks = 0,
      crossings = 0,
      last = -1;
    for (let i = 0; i < sampleRate * 0.7; i++) {
      if (data[i] <= 0 && data[i + 1] > 0) crossings++;
      if (
        Math.abs(data[i]) > frogCall(i / sampleRate) * 0.029 &&
        (i - last) / sampleRate > 0.0049
      ) {
        peaks++;
        last = i;
      }
    }
    expect(peaks / 0.7).toBeGreaterThan(138);
    expect(peaks / 0.7).toBeLessThan(181);
    expect(crossings / 0.7).toBeGreaterThan(2500);
    expect(crossings / 0.7).toBeLessThan(3420);
    const second = new Float32Array(sampleRate);
    dartTrill(second, sampleRate, (a, b) => a + (b - a) * next());
    expect(second[sampleRate / 2]).not.toBe(data[sampleRate / 2]);
  }
});
