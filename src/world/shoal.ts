import {
  Color,
  Frustum,
  Matrix4,
  Sphere,
  InstancedMesh,
  Object3D,
  type PerspectiveCamera,
  type Scene,
  Vector3,
} from "three";
import { clamp, smooth } from "../lib/math";
import { animalMaterial } from "./animal-material";
import type { Environment } from "./core";
import { coverage, detailMix, visibility } from "./detail";
import { visibleVolume } from "./instances";
import { swimmerLayer } from "./reef-light";
import type { Specimen } from "./resources";

export type Fish =
  | "clownfish"
  | "sardine"
  | "idol"
  | "parrotfish"
  | "butterflyfish"
  | "fusilier";

// The fish can change detail or swim out of frame without changing the
// neighbours used by the school simulation. A shared phase follows each
// individual through both batches, including during the transition.
export function shoal(
  scene: Scene,
  env: Environment,
  camera: PerspectiveCamera,
  skin: Specimen,
  kind: Fish,
  n: number,
) {
  const small = kind === "sardine" || kind === "fusilier";
  const coat = animalMaterial(
    skin,
    kind === "fusilier" ? "sardine" : kind,
    env,
  );
  coat.uniforms.golden.value = kind === "fusilier" ? 1 : 0;
  const volume = new Frustum(),
    light = new Frustum(),
    matrix = new Matrix4(),
    body = new Sphere();
  const temp = new Object3D(),
    seed = new Color();
  function batch(g: Specimen["geometry"], silhouette = false) {
    const stack = new InstancedMesh(g, coat, n);
    stack.frustumCulled = false;
    if (silhouette) stack.layers.set(swimmerLayer);
    stack.setColorAt(0, seed);
    scene.add(stack);
    const weight = coverage(stack);
    return {
      clear() {
        stack.count = 0;
        stack.visible = false;
      },
      append(alpha: number) {
        if (!silhouette) weight?.setX(stack.count, alpha);
        stack.setMatrixAt(stack.count, temp.matrix);
        stack.setColorAt(stack.count++, seed);
      },
      commit() {
        stack.visible = stack.count > 0;
        if (!stack.visible) return;
        stack.instanceMatrix.needsUpdate = true;
        stack.instanceColor!.needsUpdate = true;
        if (weight && !silhouette) weight.needsUpdate = true;
      },
    };
  }
  // Both levels can be on screen together. The light sees just one
  // silhouette with the same tail phase, bank and body transform.
  const caster = batch(skin.distant ?? skin.geometry, true);
  const near = batch(skin.geometry),
    far = skin.distant ? batch(skin.distant) : undefined;
  const width =
    kind === "fusilier"
      ? 0.727
      : kind === "sardine"
        ? 0.742
        : kind === "clownfish"
          ? 0.854
          : 0.913;
  const height = kind === "fusilier" ? 0.92 : small ? 0.741 : 0.945;
  const target = new Vector3();
  return {
    start(water: number) {
      near.clear();
      far?.clear();
      caster.clear();
      if (water > 0) {
        visibleVolume(camera, water, matrix, volume);
        light.setFromProjectionMatrix(env.swimmerProjection.value);
      }
    },
    put(
      pos: Vector3,
      dir: Vector3,
      length: number,
      phase: number,
      stroke: number,
      bank: number,
      effort: number,
      time: number,
      presence = 1,
    ) {
      body.center.copy(pos);
      body.radius = length * 0.734;
      const casts = env.dark.value < 0.995 && light.intersectsSphere(body);
      const seen = volume.intersectsSphere(body);
      if (!casts && !seen) return;
      const d = seen ? pos.distanceTo(camera.position) : Infinity;
      // Fast scrolls can jump the entire steering range in a single frame.
      const close = smooth(0.617 * length, 1.645 * length, d);
      const alpha =
        close * presence * visibility(d, small ? 29.81 : 15.23, body.radius);
      if (!alpha && !casts) return;
      temp.position.copy(pos);
      temp.lookAt(target.copy(pos).add(dir));
      temp.rotateZ(0.084 * Math.sin(time * 1.87 + phase) - 0.282 * bank);
      temp.scale.set(width, height, 1).multiplyScalar(length);
      temp.updateMatrix();
      // The fraction is the individual's colour, the whole part its effort.
      seed.setRGB(
        Math.round(clamp(effort) * 63) + clamp(phase / 6.28, 0, 0.999),
        stroke,
        bank,
      );
      if (casts) caster.append(1);
      if (!alpha) return;
      const t = far ? detailMix(d, (small ? 16.8 : 18.24) * length, length) : 0;
      if (t < 1) near.append((1 - t) * alpha);
      if (t > 0) far?.append(-t * alpha);
    },
    commit() {
      near.commit();
      far?.commit();
      caster.commit();
    },
  };
}
