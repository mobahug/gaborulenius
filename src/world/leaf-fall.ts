import { Color, InstancedMesh, Object3D, type Scene } from "three";
import { mod, random, smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
import type { Instances } from "./instances";
import { trailX } from "./route";

// A handful of leaves drift out of the crowns, slow to a terminal speed
// and bank back and forth. The falling leaves share the light, geometry
// and wind of the live foliage. Their cycles reset below the gorge.
export function fallingLeaves(scene: Scene, blade: Instances) {
  const rand = random(6772);
  const items = Array.from({ length: 26 }, (_, i) => {
    const s = i * 2.39 - 11.84 + rand();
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
  const drift = new InstancedMesh(blade.geo, blade.material, items.length);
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
  drift.frustumCulled = false;
  drift.layers.set(2);
  scene.add(drift);
  return (f: Frame) => {
    drift.visible = f.p < 2.28;
    if (!drift.visible) return;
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
      pose.scale.setScalar(leaf.size * (1 - smooth(2.07, 2.28, f.p)));
      pose.updateMatrix();
      drift.setMatrixAt(i, pose.matrix);
    }
    drift.instanceMatrix.needsUpdate = true;
  };
}
