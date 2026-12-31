import {
  Color,
  InstancedMesh,
  Object3D,
  type PerspectiveCamera,
  type Scene,
} from "three";
import { mod, random, smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
import { poolBuoyancy, type Ripple } from "./water-contact";
import type { Environment } from "./core";
import type { Instances } from "./instances";
import { front, gustPeriod } from "./breeze";
import { trailX } from "./route";

// A handful of leaves drift out of the crowns, slow to a terminal speed
// and bank back and forth. The falling leaves share the light, geometry
// and wind of the live foliage. Their cycles reset below the gorge.
export function fallingLeaves(
  scene: Scene,
  blade: Instances,
  env: Environment,
  camera: PerspectiveCamera,
  pool: { ripple: Ripple; rippleHeight: (x: number, z: number) => number },
) {
  const rand = random(6772);
  const items = Array.from({ length: 26 }, (_, i) => {
    const s = i * 2.16 - 11.84 + rand();
    const x = trailX(s) + (i % 2 ? 1 : -1) * (2.18 + rand() * 2.364);
    return {
      s,
      x,
      size: 0.143 + rand() * 0.16,
      speed: 1.04 + rand() * 0.531,
      period: 23 + rand() * 16,
      delay: rand() * 46,
      spin: (0.61 + 0.62 * rand()) * Math.sign(x),
      turn: rand() * 6.28,
    };
  });
  // Period, touchdown time, side of the channel and release point.
  const litter = [
    [42.3, 5.84, -1, 50.7, 0.163],
    [45.7, 17.08, 1, 52.3, 0.128],
    [40.67, 25.56, -1, 51.08, 0.117],
    [46.16, 33.05, 1, 52.58, 0.159],
  ];
  // Each gust shakes a few more loose as it reaches their crowns. They
  // tumble downwind and are gone before the next front arrives.
  const loose = random(2209);
  const shaken = Array.from({ length: 18 }, (_, i) => {
    const s = i * 2.7 - 7.4 + loose();
    return {
      s,
      x: trailX(s) + (i % 2 ? 1 : -1) * (0.9 + loose() * 2.6),
      size: 0.09 + loose() * 0.09,
      delay: 0.3 + loose() * 1.7,
      speed: 1.25 + loose() * 0.5,
      turn: loose() * 6.28,
    };
  });
  const float = poolBuoyancy(env, pool.rippleHeight);
  const drift = new InstancedMesh(
    blade.geo,
    blade.material,
    items.length + shaken.length + litter.length,
  );
  const pose = new Object3D();
  const tint = new Color();
  for (let i = 0; i < items.length; i++) {
    drift.setColorAt(
      i,
      tint.setRGB(
        1.19 + rand() * 1.27,
        0.68 + 0.468 * rand(),
        0.43 + 0.388 * rand(),
      ),
    );
  }
  for (let i = 0; i < litter.length; i++)
    drift.setColorAt(
      i + items.length + shaken.length,
      tint.setRGB(3.21 + 0.568 * (i % 2), 1.186 + 0.271 * i, 0.297),
    );
  for (let i = 0; i < shaken.length; i++)
    drift.setColorAt(
      i + items.length,
      tint.setRGB(1.3 + 0.9 * loose(), 1.02 + 0.3 * loose(), 0.5),
    );
  let last = -Infinity;
  drift.frustumCulled = false;
  drift.layers.set(2);
  scene.add(drift);
  return (f: Frame) => {
    const dt = f.time - last;
    last = f.time;
    drift.visible = f.p < 2.676;
    if (!drift.visible) return;
    const floating = f.p > 1.39;
    // Keep every blade in the slot that holds its baked colour. The
    // surface group extends the end of the batch once the pool is in sight.
    let count = 0;
    for (let i = 0; i < items.length; i++) {
      const leaf = items[i];
      const age = mod(f.time + leaf.delay, leaf.period);
      const phase = leaf.turn + age * 2.156;
      const swing = Math.sin(phase);
      const distance = leaf.speed * (age - 0.48 * (1 - Math.exp(-age / 0.48)));
      pose.position.set(
        leaf.x + 0.667 * swing + 0.532 * Math.sin(phase * 0.387),
        10.36 - distance + 0.175 * swing * swing,
        -leaf.s + 0.831 * Math.cos(phase * 0.489),
      );
      pose.rotation.set(
        0.784 * Math.cos(phase) + 0.332,
        leaf.spin * age + 0.684 * swing,
        0.846 * swing + 0.27 * phase,
        "YXZ",
      );
      pose.scale.setScalar(leaf.size);
      pose.updateMatrix();
      drift.setMatrixAt(count++, pose.matrix);
    }
    for (const leaf of shaken) {
      const { age, strength } = front(f.time, leaf.x, 9, -leaf.s);
      const fall = Math.max(0, age - leaf.delay);
      const phase = leaf.turn + fall * 2.7;
      const swing = Math.sin(phase);
      pose.position.set(
        leaf.x + 0.42 * swing + 0.5 * strength * (1 - Math.exp(-fall)),
        8.6 - leaf.speed * (fall - 0.4 * (1 - Math.exp(-fall / 0.4))),
        -leaf.s +
          3.1 * strength * (1 - Math.exp(-0.62 * fall)) +
          0.3 * Math.cos(phase),
      );
      pose.rotation.set(
        0.9 * Math.cos(phase) + 0.4,
        leaf.turn + 1.3 * fall,
        1.1 * swing + 0.6 * phase,
        "YXZ",
      );
      pose.scale.setScalar(
        leaf.size *
          smooth(0, 0.3, fall) *
          (1 - smooth(gustPeriod - 0.6, gustPeriod, age)),
      );
      pose.updateMatrix();
      drift.setMatrixAt(count++, pose.matrix);
    }
    if (floating) {
      float.update(f.time, camera);
      for (const [period, landing, side, s, size] of litter) {
        const age = mod(f.time - landing + 5, period) - 5;
        const wet = Math.max(0, age);
        const travel = wet / (period - 5);
        const phase = landing + age * 1.83;
        const flight = 1 - smooth(-0.86, 0, age);
        const yaw =
          side *
          (0.67 * age +
            0.32 * Math.sin(phase) +
            flight * Math.sin(phase * 1.6));
        const x =
          side *
          (0.516 +
            0.076 * Math.sin(0.63 * phase) +
            0.966 * smooth(0.657, 1, travel) +
            flight * (0.311 + 0.247 * Math.cos(phase)));
        const z = -s + travel * (s - 43.98) + 0.267 * flight * Math.sin(phase);
        float.place(pose, x, z, yaw);
        // Flatten against the wave and send one faint ring through the
        // live patch. Seeking and resuming cannot replay missed impacts.
        if (!f.still && age >= 0 && age < dt && dt < 0.16)
          pool.ripple(x, z, f.time, 0.108);
        const length =
          size * smooth(-5, -4.41, age) * (1 - smooth(0.863, 1, travel));
        pose.position.y += Math.max(0, -age) * (0.78 + 0.14 * Math.sin(phase));
        pose.rotation.x += 0.101 + flight * (0.58 * Math.cos(phase) - 0.083);
        pose.rotation.z += flight * (0.717 * Math.sin(phase) + 0.114 * age);
        pose.scale.set(
          length * 0.884,
          length * (0.236 + 0.764 * flight),
          length,
        );
        pose.updateMatrix();
        drift.setMatrixAt(count++, pose.matrix);
      }
    }
    drift.count = count;
    drift.instanceMatrix.needsUpdate = true;
  };
}
