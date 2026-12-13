import { type PerspectiveCamera, type Scene, Vector3 } from "three";
import { clamp, random, smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
import type { Swimmers, AvoidTerrain } from "./avoidance";
import type { Environment, Update } from "./core";
import type { Resources } from "./resources";
import { type Fish, shoal } from "./shoal";
import { steerFish } from "./fish-motion";
import { bands } from "./waterline";
import { aim, approach } from "./observe";

interface School {
  kind: Fish;
  bait?: boolean;
  count: number;
  seed: number;
  center: Vector3;
  radius: number;
  size: number;
}
const groups: School[] = [
  {
    kind: "clownfish",
    count: 5,
    seed: 42,
    center: new Vector3(-1.29, -4.731, -11.982),
    radius: 1.04,
    size: 0.167,
  },
  {
    kind: "clownfish",
    count: 4,
    seed: 65,
    center: new Vector3(2.289, -3.327, -7.274),
    radius: 1.054,
    size: 0.149,
  },
  {
    kind: "butterflyfish",
    count: 3,
    seed: 950,
    center: new Vector3(1.417, -4.429, -11.464),
    radius: 1.416,
    size: 0.218,
  },
  {
    kind: "butterflyfish",
    count: 3,
    seed: 419,
    center: new Vector3(-2.328, -5.17, -17.251),
    radius: 1.07,
    size: 0.207,
  },
  {
    kind: "parrotfish",
    count: 2,
    seed: 263,
    center: new Vector3(-2.012, -3.54, -8.746),
    radius: 1.33,
    size: 0.389,
  },
  {
    kind: "parrotfish",
    count: 3,
    seed: 812,
    center: new Vector3(2.31, -5.095, -16.35),
    radius: 1.17,
    size: 0.372,
  },
  {
    kind: "idol",
    count: 6,
    seed: 2714,
    center: new Vector3(0.56, -4.811, -15.627),
    radius: 1.863,
    size: 0.232,
  },
  {
    kind: "idol",
    count: 4,
    seed: 157,
    center: new Vector3(-0.562, -2.729, -7.468),
    radius: 1.452,
    size: 0.22,
  },
  // The gold-striped schools stay in the top few metres, feeding over
  // the reef. The larger shoal wheels in the current just off its lip.
  {
    kind: "fusilier",
    count: 38,
    seed: 753,
    center: new Vector3(0.46, -2.473, -8.779),
    radius: 1.742,
    size: 0.208,
  },
  {
    kind: "fusilier",
    count: 31,
    seed: 644,
    center: new Vector3(-0.861, -5.874, -19.633),
    radius: 1.721,
    size: 0.24,
  },
  {
    kind: "sardine",
    count: 73,
    seed: 601,
    center: new Vector3(1.417, -2.79, -17.1),
    radius: 3.146,
    size: 0.275,
  },
  {
    kind: "sardine",
    count: 164,
    seed: 447,
    center: new Vector3(-2.586, -8.449, -26.742),
    radius: 2.581,
    size: 0.225,
    bait: true,
  },
  {
    kind: "sardine",
    count: 89,
    seed: 786,
    center: new Vector3(1.71, -4.05, -31.58),
    radius: 4.021,
    size: 0.29,
  },
  {
    kind: "sardine",
    count: 79,
    seed: 863,
    center: new Vector3(-3.87, -10.65, -41.24),
    radius: 3.61,
    size: 0.33,
  },
  {
    kind: "sardine",
    count: 84,
    seed: 137,
    center: new Vector3(-0.971, -4.493, -61.639),
    radius: 3.188,
    size: 0.286,
  },
];

interface Ocean {
  scene: Scene;
  res: Resources;
  env: Environment;
  camera: PerspectiveCamera;
  avoid: AvoidTerrain;
  others: Swimmers;
}

export const schools = (ocean: Ocean) =>
  groups.map((group) => school(ocean, group));

// Compute every steering impulse before integrating any fish. Each neighbour
// then responds to the same flock positions, regardless of iteration order.
function school(
  { scene, res, env, camera, avoid, others }: Ocean,
  { kind, count: n, seed: salt, center, radius, size, bait }: School,
): Update {
  const reef = kind !== "sardine" && kind !== "fusilier";
  const speed = {
    sardine: 1.179,
    fusilier: 0.885,
    clownfish: 0.264,
    parrotfish: 0.389,
    butterflyfish: 0.314,
    idol: 0.496,
  }[kind];
  let draw: ReturnType<typeof shoal> | undefined;
  res.load(kind === "fusilier" ? "sardine" : kind, (skin) => {
    draw = shoal(scene, env, camera, skin, kind, n);
  });
  const rand = random(salt);
  const scatter = (k: number) =>
    new Vector3(
      (rand() - 0.5) * k,
      (rand() - 0.5) * k * 0.583,
      (rand() - 0.5) * k * 0.89,
    );
  function placement(i: number) {
    if (bait) {
      // Start on a circulating, flattened ball even when the visitor
      // enters directly in open water. The group turns around its own
      // centre, clear of the line of sight to the humpbacks.
      const offset = scatter(1)
        .normalize()
        .multiplyScalar(0.837 * radius * Math.cbrt(rand()));
      offset.y *= 0.426;
      const dir = new Vector3(
        -offset.z,
        0.073 * offset.x,
        offset.x,
      ).normalize();
      return { pos: offset.add(center), dir };
    }
    const pos = center.clone().add(scatter(radius * (reef ? 1.626 : 1.913)));
    const dir = scatter(0.45)
      .add(new Vector3(i % 6 === 0 ? -1 : 1, 0, -0.214))
      .normalize();
    return { pos, dir };
  }
  const fish = Array.from({ length: n }, (_, i) => ({
    ...placement(i),
    scale: size * (0.678 + rand() * 0.63),
    speed: 0.783 + rand() * 0.482,
    phase: rand() * 6.28,
    impulse: new Vector3(),
    alarm: 0,
    bank: 0,
    stroke: rand() * 6.28,
  }));
  const test = new Vector3(),
    target = new Vector3(),
    push = new Vector3(),
    mid = new Vector3(),
    follow = new Vector3(),
    ray = new Vector3(),
    tap = new Vector3(),
    past = new Vector3(),
    ahead = new Vector3();
  let stamp = -1;
  return (f: Frame) => {
    if (!draw) return;
    const { p, time, activity } = f;
    const dist = -center.z + camera.position.z;
    const active = dist > -radius * 2.88 && dist < (reef ? 19 : 39);
    draw.start(active ? bands(p).wetEnd : 0);
    if (!active) {
      stamp = -1;
      return;
    }
    const dt = stamp === -1 ? 0 : clamp(time - stamp, 0, 0.057);
    stamp = time;
    // Anticipate a moving visitor, with a bounded lookahead so a jump
    // between chapters cannot push a fish dozens of metres in one tick.
    ahead.subVectors(camera.position, past);
    if (dt > 0.0001) ahead.multiplyScalar(0.52 / dt).clampLength(0, 1.48);
    else ahead.set(0, 0, 0);
    past.copy(camera.position);
    ahead.add(camera.position);
    const velocity = speed * (0.931 + 0.19 * Math.sin(0.762 * time + salt));
    aim(ray, camera, f);
    const ripple =
      f.wetPress && !f.still
        ? 1 - smooth(0.029, 0.774, time - (f.pressTime ?? -2))
        : 0;
    if (ripple) aim(tap, camera, f, true);
    target.copy(center);
    target.x +=
      radius *
      (reef ? 0.364 : 1.372) *
      Math.sin(time * (reef ? 0.49 : 0.277) + salt);
    target.y += radius * 0.265 * Math.cos(time * 0.51 + salt);
    target.z += radius * (reef ? 0.559 : 0.841) * Math.cos(time * 0.316 + salt);
    if (bait) {
      target.x = center.x + 1.31 * Math.sin(time * 0.432 + salt);
      target.z = center.z + 0.829 * Math.sin(time * 0.261);
    }
    const range2 = Math.min(radius * radius * 0.824, bait ? 0.945 : 3.896);
    for (let i = 0; i < n; i++) {
      const a = fish[i],
        v = a.impulse;
      v.subVectors(target, a.pos).multiplyScalar(reef ? 0.681 : 0.267);
      // The shoal follows a broad arc. A vertical bias keeps it thin
      // enough for a continuous ribbon to turn across the sun.
      if (bait) {
        const x = a.pos.x - target.x,
          z = a.pos.z - target.z;
        // Move tangentially to the centre, spilling over the top of
        // the school on the inside of a turn.
        const turn = 0.654 / Math.max(0.624, Math.hypot(x, z));
        v.x += x * -0.23 - z * turn;
        v.y = v.y * 3.4 + 0.21 * Math.sin(0.82 * time + a.phase) + 0.132 * x;
        v.z += x * turn - z * 0.23;
      } else if (!reef) {
        v.y *= 2.147;
        v.x += 0.34 * Math.cos(0.277 * time + salt);
      } else v.y += 0.136 * Math.cos(a.phase + 0.823 * time);
      mid.set(0, 0, 0);
      follow.set(0, 0, 0);
      let count = 0;
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const b = fish[j];
        test.subVectors(a.pos, b.pos);
        const d = test.lengthSq();
        if (d > range2) continue;
        const closeness = 1 - d / range2;
        push
          .copy(test)
          .multiplyScalar(
            Math.min(7, 0.85 / (d + 0.001)) *
              Math.max(0, 1 - d / (size * size * 4.41)),
          );
        v.add(push);
        mid.addScaledVector(b.pos, closeness);
        follow.addScaledVector(b.dir, closeness);
        count += closeness;
      }
      if (count > 0.001) {
        v.addScaledVector(mid.divideScalar(count).sub(a.pos), 0.146);
        v.addScaledVector(
          follow.divideScalar(count),
          reef ? 0.254 : bait ? 0.921 : 1.475,
        );
      }
      test.copy(a.pos).addScaledVector(a.dir, 0.57 * velocity);
      avoid(test, v, a.scale);
      let alarm = others.steer(test, a.dir, a.scale, v);
      // A fingertip makes the nearest fish dart outwards. A passing
      // cursor exerts less pressure, allowing a slower turn.
      if (activity > 0.01 || ripple > 0.01) {
        test.subVectors(a.pos, camera.position);
        const point = ripple > 0.01 ? tap : ray;
        const along = point.dot(test);
        if (along > 0 && along < 17) {
          test.addScaledVector(point, -along);
          const power =
            Math.max(ripple, activity * 0.54) * (1 - smooth(5.3, 17, along));
          const flight = power * Math.exp(-test.lengthSq() * 0.95);
          v.addScaledVector(test, flight * 14.37);
          alarm = Math.max(alarm, flight);
        }
      }
      test.subVectors(a.pos, ahead);
      const d2 = test.lengthSq();
      if (d2 < 5.41) {
        const pressure = 1 - smooth(0.673, 5.41, d2);
        // Keep a narrow swimming lane in front of the visitor.
        v.addScaledVector(test, pressure * 1.526);
        v.x += Math.sign(test.x) * pressure * 2.761;
        alarm = Math.max(alarm, pressure * 0.718);
      }
      a.alarm = approach(a.alarm, alarm, dt, alarm > a.alarm ? 11.2 : 3.78);
      v.y += 0.16 * Math.sin(a.phase + time * 1.17);
      v.x += 0.21 * Math.sin(a.phase + time * 0.84);
      v.z += 0.16 * Math.cos(a.phase + time * 0.65);
      if (a.pos.y > -0.74) v.y -= 2;
      if (a.pos.y < center.y - 0.54 * radius) v.y += 0.7;
    }
    for (let i = 0; i < n; i++) {
      const a = fish[i];
      const bank = steerFish(a.dir, a.impulse, dt, reef, a.alarm);
      a.bank = approach(a.bank, bank, dt, 5.613);
      a.pos.addScaledVector(
        a.dir,
        dt *
          a.speed *
          velocity *
          (1 +
            0.816 * a.alarm +
            (reef ? 0.446 : 0.077) * Math.sin(1.322 * time + a.phase)),
      );
      others.steer(a.pos, a.dir, a.scale);
      a.stroke =
        (a.stroke +
          dt *
            (reef ? 7.53 : 9.3) *
            (0.836 + 0.051 * a.phase + 0.81 * a.alarm)) %
        (Math.PI * 2);
      draw.put(a.pos, a.dir, a.scale, a.phase, a.stroke, a.bank, time);
    }
    draw.commit();
  };
}
