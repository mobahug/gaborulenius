import {
  Color,
  Matrix3,
  Vector3,
  Vector4,
  type BufferGeometry,
  type Matrix4,
} from "three";
import { smooth } from "../lib/math";
import { gust } from "./breeze";
import { handrail } from "./bridge";
import type { Environment } from "./core";
import { epiphytes } from "./flowers";
import type { leaves } from "./leaves";
import type { Branches } from "./mesh";
import { bank } from "./terrain";

// Find the actual vertex on the central rib nearest two thirds of the
// length. Sample the high detail plant because these are near-camera visits.
function roost(leaf: BufferGeometry, placement: Matrix4, flower?: Vector3) {
  const { position, normal, info } = leaf.attributes;
  const root = new Vector3().setFromMatrixPosition(placement);
  const mid = new Vector3(0, 0.244, 0.312).applyMatrix4(placement);
  const clip = new Vector4();
  const point = new Vector3();
  let closest = Infinity,
    at = 0;
  for (let i = 0; i < position.count; i++) {
    const d = Math.abs(position.getX(i)) + Math.abs(info.getX(i) - 2 / 3);
    if (d < closest) {
      closest = d;
      at = i;
    }
  }
  const p = new Vector3()
    .fromBufferAttribute(position, at)
    .applyMatrix4(placement);
  const up = new Vector3()
    .fromBufferAttribute(normal, at)
    .applyNormalMatrix(new Matrix3().getNormalMatrix(placement));
  const flex = info.getX(at),
    arm = root.distanceTo(p);
  const phase = root.x * 0.932 + root.z * 0.763 + root.y * 0.539;

  // Match the flex and hand displacement in leaf-material.ts. A single
  // vertex on each occupied leaf is sufficient and needs no GPU readback.
  function follow(env: Environment) {
    const t = env.seconds.value,
      angle = phase + t * 1.092;
    const wind = Math.sin(angle) + 0.463 * Math.sin(1.63 * angle + t * 0.788);
    const lever = 0.017 * arm * flex;
    point.copy(p);
    point.x += lever * wind;
    point.y += 0.67 * lever * Math.sin(angle + flex * 2.2);
    point.z += lever * 0.38 * Math.cos(angle + point.y);
    const blow = arm * flex * gust(t, root.x, root.y, root.z);
    const flutter = Math.sin(t * 6.1 + angle * 2.7);
    point.x += blow * (0.102 + 0.031 * flutter);
    point.y -= blow * 0.043;
    point.z += blow * (0.088 + 0.027 * flutter);
    const mouse = env.pointer.value;
    if (mouse.z > 0.008 && root.distanceTo(env.visitorPosition.value) < 5.4) {
      clip
        .set(mid.x, mid.y, mid.z, 1)
        .applyMatrix4(env.visitorProjection.value);
      if (clip.w > 0.136) {
        const lens = env.lens.value;
        const x = ((clip.x / clip.w - mouse.x) * lens.x) / lens.y,
          y = clip.y / clip.w - mouse.y;
        const near = 1 - smooth(0.19, 0.686, Math.hypot(x, y));
        const force =
          (0.711 * mouse.z + 0.29 * mouse.w) *
          near *
          arm *
          flex *
          (1 - smooth(2.346, 5.4, clip.w));
        point.x += 0.229 * force * x;
        point.y -= 0.058 * force;
      }
    }
    return point;
  }
  return { p, up, flower, follow };
}
export type Roost = ReturnType<typeof roost>;

export function baskingLeaves(
  set: ReturnType<typeof leaves>,
  branches: Branches,
  flowers: Vector3[],
) {
  const leaves = set.locate("heliconia");
  const { rosette } = epiphytes(set, branches, 638);
  const green = new Color(0.396, 0.687, 0.244);
  const sites: Roost[] = [];
  function cluster(
    root: Vector3,
    stem: Vector3,
    size: number,
    yaw: number,
    flower?: Vector3,
  ) {
    const bend = root.clone().lerp(stem, 0.61);
    bend.x += (root.x - stem.x) * 0.26;
    branches.tube(
      [root, bend, stem],
      [0.026 * size, 0.019 * size, 0.012 * size],
      6,
      green,
      1.56,
      2,
    );
    const { x, y, z } = stem;
    const blade = leaves.put(
      x,
      y,
      z,
      0.537 * size,
      0.528 * size,
      size,
      yaw,
      0.042,
      0.098,
      0.892,
      1.154,
      0.877,
    );
    sites.push(roost(leaves.geo, blade, flower));
    for (const side of [-1, 1]) {
      const w = size * (side === 1 ? 0.632 : 0.717);
      leaves.put(
        x,
        y,
        z,
        0.51 * w,
        0.54 * w,
        w,
        yaw + side * 1.367,
        side * 0.217,
        0.576,
        0.731,
        0.92,
        0.758,
      );
    }
  }
  // Bank plants emerge beneath the surrounding broad leaves.
  for (const [x, z, height, reach, width, angle, to] of [
    [-1.648, 12.432, 2.52, 0.41, 0.88, 1.917, 0],
    [1.743, 4.264, 1.272, -0.31, 0.952, -1.874, 1],
    [-1.79, -32.335, 0.74, 0.38, 0.852, 1.56, 2],
    [2.132, -38.875, -3.238, -0.43, 0.931, -1.538, 3],
  ]) {
    const root = new Vector3(x, bank(x, -z) - 0.064, z);
    cluster(root, new Vector3(x + reach, height, z), width, angle, flowers[to]);
  }
  // These small epiphytes are rooted at a rope lashing. Keep the leaf
  // outside the space a walker needs between the two rails.
  for (const [side, s, size] of [
    [-1, 3.713, 0.416],
    [1, 15.951, 0.514],
    [-1, 23.545, 0.446],
  ]) {
    const root = handrail(side, s);
    const stem = root.clone().add(new Vector3(0.093 * side, 0.043, -0.055));
    rosette(root.clone().lerp(stem, 0.648), size * 0.468, side > 0);
    cluster(root, stem, size, -side * 1.192);
  }
  return sites;
}
