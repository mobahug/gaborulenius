import { Vector3 } from "three";
import { mix, mod, smooth } from "../lib/math";
import type { Environment } from "./core";
import { lipHeading, lipSlope } from "./flowers";
import type { Roost } from "./roosts";

export const firstArrival = 5.831;

// At rest the two hindwings come together. A long, warm spread is
// followed by a much smaller adjustment before the next flight.
function bask(age: number, seed: number) {
  const shift = 0.203 * Math.sin(seed);
  const spread =
    smooth(1.84 + shift, 2.52 + shift, age) *
    (1 - smooth(3.14 + shift, 4.115, age));
  const adjust = smooth(4.281, 4.574, age) * (1 - smooth(4.735, 5.18, age));
  return (
    1.401 +
    0.043 * Math.cos(3.374 * age + seed) -
    spread * (1.106 + 0.088 * Math.cos(seed)) -
    adjust * (0.556 + 0.136 * Math.sin(seed * 3.23))
  );
}

// An ellipse passes through both resting sites. Ease its clock to zero
// at each landing, keeping the tangent defined while the feet are down.
export function butterflyVisit(
  env: Environment,
  first: Vector3,
  id: number,
  leaf?: Roost,
) {
  const pair = !!leaf?.flower;
  const side = Math.sign(first.x);
  const far = pair
    ? leaf.p
    : first.clone().add(new Vector3(-side * 0.894, 0.086, 0.546));
  const reach = first.distanceTo(far);
  const duration =
    (pair ? 3.29 : 4.81) + 0.208 * (id % 4) + 0.875 * smooth(1.36, 3.2, reach);
  const period =
    (pair ? 11.784 + 2 * duration : 6.173 + duration) + 0.27 * Math.cos(id);
  const arrive = mod(firstArrival - 3.417 * id, 8.52);
  const across = new Vector3().subVectors(far, first).setY(0).normalize();
  const tangent = new Vector3(side * across.z, 0, -side * across.x)
    .multiplyScalar(pair ? 0.294 : 0.421)
    .addScaledVector(across, pair ? -0.446 : -0.272);
  const heading = lipHeading(first.x);
  const inward = new Vector3(-Math.sin(heading), 0, -Math.cos(heading));
  const lipNormal = inward
    .clone()
    .multiplyScalar(-Math.sin(lipSlope))
    .setY(Math.cos(lipSlope));
  const state = { rest: 0, fold: 0, rise: 0 };
  return (time: number, position: Vector3, forward: Vector3, up: Vector3) => {
    const lap = Math.floor((time - arrive) / period);
    const seed = lap * 2.452 + 1.86 * id;
    const clock = mod(time - arrive, period);
    const departure =
      (pair ? 6.125 : period - duration) + 0.409 * Math.sin(seed);
    const second = pair && clock >= departure + duration;
    const span = pair ? duration : period - departure;
    const age = second ? clock - departure - duration : clock;
    const flight = clock - (second ? period - span : departure);
    const part = smooth(0, span, flight);
    const a = pair ? Math.PI * (part + Number(second)) : 2 * Math.PI * part;
    const sin = Math.sin(a),
      cos = Math.cos(a);
    const travel = 0.5 - 0.5 * cos;
    const lift =
      smooth(0, 0.39, flight) * (1 - smooth(span - 0.39, span, flight));
    const height = pair ? Math.sin(Math.PI * part) : Math.sin(a * 0.5);
    const curve = 1 + 0.184 * Math.sin(seed);
    const contact = leaf?.follow(env);
    const from = !pair && contact ? contact : first;
    const to = pair && contact ? contact : far;
    position
      .lerpVectors(from, to, travel)
      .addScaledVector(tangent, sin * curve);
    state.rise =
      height *
      (0.343 + 0.123 * Math.sin(2 * a + seed) + 0.076 * Math.sin(5 * a + id));
    position.y += 0.093 * lift + state.rise;
    forward
      .subVectors(to, from)
      .setY(0)
      .multiplyScalar(0.5 * sin)
      .addScaledVector(tangent, curve * cos);
    state.rest = 1 - lift;
    const onLeaf = leaf && (!pair || travel > 0.5);
    if (onLeaf) up.lerp(leaf.up, state.rest).normalize();
    else {
      // Turn into the flower on approach. Match the petal's slope so the
      // insect sits on its feet with its antennae facing the throat.
      const turn =
        1 - smooth(0, 0.583, Math.max(0, Math.min(flight, span - flight)));
      const yaw = Math.atan2(forward.x, forward.z);
      const arc = Math.atan2(
        forward.z * inward.x - forward.x * inward.z,
        forward.dot(inward),
      );
      forward.set(Math.sin(yaw + turn * arc), 0, Math.cos(yaw + turn * arc));
      up.lerp(lipNormal, state.rest).normalize();
    }
    state.fold = mix(
      1.35,
      bask(age, seed),
      state.rest * smooth(0, 0.29, age) * (1 - smooth(-0.32, 0, flight)),
    );
    if (!onLeaf) {
      // The hindwings stay just apart around the flower's upright
      // petals. Spread fully on the longer feeding pause.
      state.fold = mix(
        state.fold,
        Math.max(0.13, 0.894 * state.fold - 0.064),
        state.rest,
      );
    }
    return state;
  };
}
