import { clamp } from "../lib/math";

// The closed-form solution of a critically damped spring. Each wheel packet
// changes a target, without a sudden jump in the camera's speed or position.
export function follow() {
  let velocity = 0;
  return (
    value: number,
    goal: number,
    dt: number,
    rate: number,
    instant = false,
  ) => {
    if (instant || Math.abs(value - goal) < 0.00014) {
      velocity = 0;
      return goal;
    }
    const offset = value - goal;
    if (velocity * offset > 0) velocity = 0;
    const step = (velocity + rate * offset) * dt;
    const decay = Math.exp(-rate * dt);
    const next = goal + (offset + step) * decay;
    if ((next - goal) * offset <= 0) {
      velocity = 0;
      return goal;
    }
    velocity = (velocity - rate * step) * decay;
    return next;
  };
}

// A caption caught mid-fade settles to a readable state. Resume from that
// exact opacity on the next scroll, even when the visitor changes direction.
export function caption() {
  let value = 0,
    last = 0;
  return (raw: number, dt: number, rest: boolean, reset = false) => {
    if (reset || raw === 0 || raw === 1) value = raw;
    else if (raw > last) value += ((1 - value) * (raw - last)) / (1 - last);
    else if (raw < last) value *= raw / last;
    last = raw;
    if (rest) value += clamp(Math.round(raw) - value, -dt * 2.67, dt * 2.67);
    return value;
  };
}
