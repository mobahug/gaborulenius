import { test, expect } from "@playwright/test";
import { Object3D, Vector3 } from "three";
import { FinMotion } from "../../src/world/fin-motion";

test("a camera move or a change of heading cannot create a tail stroke", () => {
  const rig = new Object3D(),
    tip = new Vector3(),
    arm = new Vector3(0.3, 0, -0.75);
  const motion = new FinMotion(rig, tip, "dolphin");
  let power = 0;
  for (let i = 0; i < 60; i++) {
    rig.position.set(1 + 0.058 * i, 2 + i * 0.61, 3 - i * 0.282);
    rig.rotation.set(0.24 * i, 0.41 * i, 0.073 * i);
    rig.scale.setScalar(1.1 + 0.012 * i);
    tip
      .copy(arm)
      .applyQuaternion(rig.quaternion)
      .multiplyScalar(rig.scale.x)
      .add(rig.position);
    power = Math.max(power, motion.sample(1 / 60));
  }
  expect(power).toBeLessThan(0.0001);
  tip.y += 0.024;
  expect(motion.sample(1 / 60)).toBeGreaterThan(0.005);
  expect(motion.sample(1.283)).toBe(0);
});

test("a larger fluke displaces a broader, slower settling patch of water", () => {
  function stroke(name: "dolphin" | "humpback") {
    const animal = new Object3D(),
      tip = new Vector3();
    animal.scale.setScalar(name === "dolphin" ? 2.48 : 0.951);
    const fin = new FinMotion(animal, tip, name);
    for (let i = 0; i < 48; i++) {
      tip.y = i / 42;
      fin.sample(1 / 60);
    }
    const peak = fin.energy;
    for (let i = 0; i < 18; i++) fin.sample(1 / 60);
    return { radius: fin.radius, residual: fin.energy / peak };
  }
  const whale = stroke("humpback"),
    dolphin = stroke("dolphin");
  expect(whale.radius).toBeGreaterThan(2 * dolphin.radius);
  expect(whale.residual).toBeGreaterThan(dolphin.residual + 0.17);
});
