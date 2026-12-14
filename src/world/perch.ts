import {
  BufferGeometry,
  Mesh,
  type Color,
  type Group,
  type ShaderMaterial,
  type Vector3,
} from "three";
import { Branches } from "./mesh";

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
