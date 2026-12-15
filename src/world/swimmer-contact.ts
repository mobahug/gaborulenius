import { Vector3, type Object3D } from "three";
import type { Swimmers } from "./avoidance";
import type { Rigged } from "./resources";

// Local metres for the whale, body lengths for the dolphin and turtle.
// All points are measured in the unstroked Blender mesh. Convert into joint
// space before the first keyframe or any per-animal transforms are applied.
export function swimmerContact(
  swimmers: Swimmers,
  body: Object3D,
  species: Exclude<Rigged, "frog">,
) {
  function at(name: string, x: number, y: number, z: number) {
    const node = body.getObjectByName(name)!;
    return { node, local: node.worldToLocal(new Vector3(x, y, z)) };
  }
  const link = (
    a: ReturnType<typeof at>,
    b: ReturnType<typeof at>,
    radius: number,
    wake = false,
  ) => swimmers.segment(body, a, b, radius, wake ? species : undefined);
  const sides = [
    [-1, "L"],
    [1, "R"],
  ] as const;
  if (species === "turtle") {
    link(at("Shell", 0, 0.055, -0.192), at("Shell", 0, 0.051, 0.134), 0.228);
    link(at("Neck", 0, 0.067, 0.219), at("Head", 0, 0.177, 0.426), 0.101);
    for (const [sign, side] of sides) {
      const elbow = at("Forearm" + side, sign * 0.263, -0.102, 0.158);
      link(at("Shoulder" + side, sign * 0.157, -0.012, 0.17), elbow, 0.089);
      link(
        elbow,
        at("Paddle" + side, sign * 0.405, -0.211, 0.047),
        0.076,
        true,
      );
      link(
        at("Shell", sign * 0.091, 0.066, -0.26),
        at("Rudder" + side, sign * 0.175, 0.071, -0.445),
        0.083,
      );
    }
    return;
  }
  if (species === "dolphin") {
    const waist = at("TailA", 0, 0, -0.116);
    const stock = at("Peduncle", 0, 0, -0.394);
    link(waist, at("Head", 0, 0, 0.359), 0.12);
    link(at("Head", 0, -0.021, 0.37), at("Head", 0, -0.031, 0.47), 0.049);
    link(waist, stock, 0.071);
    for (const [sign, side] of sides) {
      link(stock, at("Flukes", sign * 0.138, -0.008, -0.477), 0.046, true);
      link(
        at("Chest", sign * 0.061, -0.053, 0.221),
        at("Pectoral" + side, sign * 0.137, -0.145, 0.168),
        0.048,
      );
    }
    return;
  }
  const lumbar = at("Lumbar", 0, 2.095, -0.788);
  const jaw = at("Head", 0, 2.76, 3.664);
  const tail = at("TailB", 0, 2.051, -3.427);
  const stock = at("Flukes", 0, 2.868, -6.129);
  link(lumbar, jaw, 1.495);
  link(jaw, at("Head", 0, 3.26, 6.09), 0.962);
  // Track the mouth floor below the rostrum as the pleats unfold.
  link(at("Gular", 0, 2.372, 4.218), at("Mandible", 0, 3.073, 6.341), 0.701);
  link(lumbar, tail, 0.978);
  link(tail, stock, 0.582);
  for (const [sign, side] of sides) {
    link(stock, at("Flukes", sign * 1.963, 3.712, -6.841), 0.467, true);
    const wrist = at("Wrist" + side, sign * 2.559, 1.045, 2.074);
    link(at("Pectoral" + side, sign * 1.233, 1.751, 2.04), wrist, 0.785);
    link(wrist, at("Wrist" + side, sign * 4.091, 0.139, 1.193), 0.647, true);
  }
}
