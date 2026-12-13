import { test, expect } from "@playwright/test";
import { Vector3 } from "three";
import { podRoute } from "../../src/world/pod-route";

for (const rising of [false, true]) {
  test(`dolphins keep moving forward on the ${rising ? "return" : "reef"} pass, including the loop boundary`, () => {
    const route = podRoute(rising);
    const previous = new Vector3(),
      point = new Vector3(),
      forward = new Vector3(),
      last = new Vector3(),
      delta = new Vector3();
    const step = route.length / 1000;
    let prior = route.sample(-step, previous, last);
    let drift = 0,
      angle = 0,
      turn = 0,
      acceleration = 0,
      highest = -Infinity,
      closest = Infinity;
    for (let i = 0; i < 1002; i++) {
      const bend = route.sample(i * step, point, forward);
      highest = Math.max(highest, point.y);
      closest = Math.min(closest, -point.z);
      delta.subVectors(point, previous);
      drift = Math.max(drift, Math.abs(delta.length() / step - 1));
      angle = Math.max(angle, forward.angleTo(delta));
      turn = Math.max(turn, Math.abs(bend));
      acceleration = Math.max(acceleration, Math.abs(bend - prior));
      previous.copy(point);
      last.copy(forward);
      prior = bend;
    }
    // A tangent reversal, jump in speed or sudden twist reads as skating.
    expect(drift).toBeLessThan(0.009);
    expect(angle).toBeLessThan(0.022);
    expect(turn).toBeLessThan(0.46);
    expect(acceleration).toBeLessThan(0.014);
    expect(highest).toBeLessThan(-1.75);
    expect(closest).toBeGreaterThan(rising ? 60 : 22);
    route.sample(0, point, forward);
    route.sample(3 * route.length, previous, last);
    expect(point.distanceTo(previous)).toBeLessThan(1e-8);
    expect(forward.distanceTo(last)).toBeLessThan(1e-8);
  });
}
