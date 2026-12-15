import {
  BufferGeometry,
  Mesh,
  Color,
  type Group,
  type ShaderMaterial,
  Vector3,
} from "three";
import { Branches } from "./mesh";

import type { PerchedBird } from "../scene/timeline";

// The outer fork on the opposite bank is built into the same trunk
// mesh as the trees. The last few inches are perpendicular to the toes.
export const farPerch = {
  macaw: {
    anchor: new Vector3(-1.628, 2.911, 4.173),
    yaw: 0.937,
    radius: 0.054,
  },
  toucan: {
    anchor: new Vector3(-2.187, 0.244, -24.34),
    yaw: 1.079,
    radius: 0.054,
  },
};

export function landingBranch(
  branches: Branches,
  trunk: Vector3,
  species: PerchedBird,
) {
  const { anchor, yaw, radius } = farPerch[species];
  const bark = new Color(0.941, 0.852, 0.701);
  const reach = anchor.distanceTo(trunk);
  const p = (u: number, y: number, z: number) =>
    trunk
      .clone()
      .lerp(anchor, u)
      .add(new Vector3(0, y, z));
  const tip = (t: number) =>
    anchor.clone().add(new Vector3(t * Math.cos(yaw), 0, -t * Math.sin(yaw)));
  const elbow = p(0.59, -0.193, -0.228);
  const fork = p(0.762, -0.024, 0.317);
  const end = tip(0.411).add(new Vector3(0.089, 0.078, 0.073));
  const knuckle = tip(-0.356).add(new Vector3(-0.11, 0.041, 0.09));
  branches.limb(
    [
      trunk,
      p(0.231, -0.139, 0.089),
      p(0.411, -0.075, -0.056),
      elbow,
      fork,
      knuckle,
      tip(-0.156),
      anchor,
      tip(0.169),
      end,
      tip(0.546).add(new Vector3(0.246, 0.161, 0.021)),
    ],
    [
      0.031 * reach,
      0.172,
      0.143,
      0.114,
      0.09,
      0.078,
      0.058,
      radius,
      0.047,
      0.021,
      0.005,
    ],
    12,
    bark,
    1.317,
  );
  branches.limb(
    [
      elbow,
      p(0.69, 0.091, -0.288),
      p(0.765, 0.338, -0.562),
      p(0.831, 0.373, -0.761),
    ],
    [0.081, 0.061, 0.038, 0.007],
    7,
    bark,
    1.33,
  );
  branches.limb(
    [
      knuckle,
      tip(-0.54).add(new Vector3(0.327, -0.119, 0.152)),
      tip(-0.668).add(new Vector3(0.627, -0.067, 0.324)),
    ],
    [0.038, 0.018, 0.004],
    6,
    bark,
    1.667,
  );
  return fork;
}

// The last part of the bough and its plants follow the responsive perch.
// Rebuild its tapered base only when that perch moves relative to its tree.
export function rootedBough(
  name: string,
  perch: Group,
  material: ShaderMaterial,
  trunk: Vector3,
  points: Vector3[],
  radii: number[],
  sides: number,
  bark: Color,
  repeat: number,
) {
  const branch = new Mesh(new BufferGeometry(), material);
  branch.name = name;
  perch.add(branch);
  const anchor = trunk.clone(),
    previous = trunk.clone().setScalar(Infinity);
  let aspect = -1;
  return (ratio: number) => {
    if (ratio === aspect) return;
    aspect = ratio;
    perch.worldToLocal(anchor.copy(trunk));
    // The socket is well inside the trunk. Small aspect changes as a
    // browser toolbar slides away should not recreate the GPU buffers.
    if (anchor.distanceToSquared(previous) < 0.052 ** 2) return;
    previous.copy(anchor);
    const fork = anchor.clone().lerp(points[0], 0.49);
    fork.y -= radii[0] * 1.35;
    fork.z -= radii[0] * 0.91;
    const growth = new Branches();
    growth.limb(
      [anchor, fork, ...points],
      [radii[0] * 1.59, radii[0] * 1.24, ...radii],
      sides,
      bark,
      repeat,
    );
    branch.geometry.dispose();
    branch.geometry = growth.geometry();
  };
}
