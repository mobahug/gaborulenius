import { Vector3, type PerspectiveCamera, type Scene } from "three";
import { random, smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
import type { Environment } from "./core";
import type { FeedingPass } from "./feeding";
import type { Resources } from "./resources";
import { shoal } from "./shoal";
import type { Swimmers } from "./avoidance";

// A shoal of sardines drifts across the path of the whale. The outer
// fish turn away first. Only the fish overtaken between the lips leave
// the simulation. No trajectory has the whale's mouth as a destination.
export function baitBall() {
  const rand = random(72156);
  const ideal = new Vector3(),
    axis = new Vector3();
  return Array.from({ length: 246 }, () => {
    const r = 0.076 + Math.pow(rand(), 0.544) * 1.063;
    const phase = rand() * 6.283;
    const speed = 0.673 + 0.241 * rand();
    const depth = (rand() * 2 - 1) * Math.sqrt(1 - 0.691 * r * r);
    const length = 0.196 + 0.101 * rand();
    const sense = rand();
    const drift = rand();
    const side = depth < 0 ? -1 : 1;
    let caught = Infinity;
    let last = -Infinity;
    const heading = new Vector3(),
      correction = new Vector3();

    function sample(
      point: Vector3,
      direction: Vector3,
      age: number,
      time: number,
    ) {
      if (age <= 0.001) caught = Infinity;
      if (age >= caught) return 0;
      // The alarm spreads inwards from the leading edge. Estimate
      // where on the wheel this fish is when its neighbours turn.
      const angle = phase - time * speed;
      const before = angle + speed * (age - 3.041);
      const front = Math.cos(before) * r;
      const edge = Math.abs(depth) + 0.356 * Math.abs(Math.sin(before) * r);
      const hesitation = 1 - smooth(0.22, 0.62, edge + 0.193 * sense);
      const start = 2.67 - 0.557 * front + 0.556 * sense + 1.017 * hesitation;
      const turn = Math.max(0, age - start);
      const dash = (turn * turn) / (turn + 0.397);
      const rate = 1 - (0.397 / (turn + 0.397)) ** 2;
      const panic = smooth(0, 0.873, turn);
      // The current carries the observer past the ball. Depth separates
      // the two escape ribbons. Both keep moving away from the head.
      const escapeX = -0.947 - 1.024 * drift;
      const escapeY = (side > 0 ? -1.017 : 0.492) + 0.553 * (sense - 0.5);
      const escapeZ = side * (1.758 + 0.692 * sense);
      const clock = angle + 0.474 * speed * dash;
      // Neighbouring strata roll past each other at different depths.
      // Keep the shears coherent so this reads as one compressing school.
      const hx = r * Math.cos(clock),
        hy = r * Math.sin(clock);
      const eddy = 0.86 * time + depth * 2.351;
      const rise = 0.913 * time + 3.717 * depth;
      const slide = 1.583 * time + phase;
      const x = 1.173 * hx + 0.34 * depth + 0.246 * Math.sin(eddy) + 0.14 * hy;
      const y = 0.927 * hy - 0.351 * depth + 0.25 * Math.cos(rise) - 0.18 * hx;
      const z = 1.23 * depth + 0.255 * Math.sin(slide) + 0.232 * hx;
      const dt = age - 3.449;
      const driftX = 0.243 * dt;
      point.set(
        x + driftX + escapeX * dash,
        y + 0.118 * dt + escapeY * dash,
        z + 0.147 * dt + escapeZ * dash,
      );
      // Heading is through the water, with a fast C-turn before the burst.
      const spin = speed * (1 - 0.474 * rate);
      const bend = rate + 0.823 * panic * (1 - panic);
      direction
        .set(
          (1.173 * hy - 0.14 * hx) * spin +
            0.212 * Math.cos(eddy) -
            0.437 +
            bend * escapeX,
          (-0.927 * hx - 0.18 * hy) * spin -
            0.228 * Math.sin(rise) +
            0.118 +
            bend * escapeY,
          0.404 * Math.cos(slide) + 0.232 * hy * spin + 0.24 + bend * escapeZ,
        )
        .normalize();
      return 1 + panic;
    }
    function capture(age: number) {
      caught = age;
    }
    // The hull gives an escape target. Limit the sideways kick and
    // turn rate in real time, independently of the observer scrolling.
    function avoid(
      point: Vector3,
      direction: Vector3,
      others: Swimmers,
      time: number,
      pace: number,
    ) {
      const dt = time - last;
      last = time;
      ideal.copy(point);
      if (pace > 1.27) others.steer(point, direction, length);
      point.sub(ideal);
      if (dt >= 0 && dt <= 0.142) {
        axis.subVectors(point, correction).clampLength(0, 1.846 * dt);
        correction.add(axis);
        const turn = 17.27 * dt;
        if (heading.dot(direction) < Math.cos(turn)) {
          axis.crossVectors(heading, direction);
          if (axis.lengthSq() < 1e-10) axis.set(-heading.z, 0, heading.x);
          direction.copy(heading).applyAxisAngle(axis.normalize(), turn);
        }
      } else correction.copy(point);
      point.copy(ideal).add(correction);
      heading.copy(direction);
    }
    return { sample, capture, avoid, length, phase, side };
  });
}

export function feedingSchool(
  scene: Scene,
  res: Resources,
  env: Environment,
  camera: PerspectiveCamera,
  pass: FeedingPass,
  others: Swimmers,
) {
  const fish = baitBall();
  let batch: ReturnType<typeof shoal> | undefined;
  res.load("sardine", (skin) => {
    batch = shoal(scene, env, camera, skin, "sardine", fish.length);
  });
  const point = new Vector3(),
    direction = new Vector3();
  return ({ time, p, still }: Frame) => {
    if (!batch) return;
    const age = Number.isFinite(pass.age)
      ? pass.age
      : Math.min(0, (p - 3.9) * 36);
    const visible =
      !still && pass.body?.visible && p > 3.44 && p < 4.739 && age < 14.5;
    batch.start(visible ? 1 : 0);
    if (!visible) return;
    pass.measure();
    const fade =
      smooth(3.44, 3.737, p) *
      (1 - smooth(4.414, 4.739, p)) *
      (1 - smooth(11.98, 14.5, age));
    const scale = pass.body!.scale.x;
    for (const f of fish) {
      const beat = f.sample(point, direction, age, time);
      if (!beat) continue;
      point.multiplyScalar(scale).add(pass.station);
      if (pass.engulfed(point)) {
        f.capture(age);
        continue;
      }
      f.avoid(point, direction, others, time, beat);
      const turn = beat - 1;
      batch.put(
        point,
        direction,
        f.length,
        f.phase,
        9.183 * time + f.phase + turn * 5.073,
        f.side * turn * (1 - turn) * 2.65,
        0.58 + 0.42 * turn + 0.14 * Math.sin(2.3 * time + 5 * f.phase),
        time,
        fade,
      );
    }
    batch.commit();
  };
}
