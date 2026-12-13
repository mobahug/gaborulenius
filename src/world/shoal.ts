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
import { animalMaterial } from "./animal-material";
import type { Environment } from "./core";
import { coverage, detailMix, visibility } from "./detail";
import { visibleVolume } from "./instances";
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
    matrix = new Matrix4(),
    body = new Sphere();
  const temp = new Object3D(),
    seed = new Color();
  function batch(g: Specimen["geometry"]) {
    const stack = new InstancedMesh(g, coat, n);
    stack.frustumCulled = false;
    stack.setColorAt(0, seed);
    scene.add(stack);
    const weight = coverage(stack)!;
    return {
      clear() {
        stack.count = 0;
        stack.visible = false;
      },
      append(alpha: number) {
        weight.setX(stack.count, alpha);
        stack.setMatrixAt(stack.count, temp.matrix);
        stack.setColorAt(stack.count++, seed);
      },
      commit() {
        stack.visible = stack.count > 0;
        if (!stack.visible) return;
        stack.instanceMatrix.needsUpdate = true;
        stack.instanceColor!.needsUpdate = true;
        weight.needsUpdate = true;
      },
    };
  }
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
      if (water > 0) visibleVolume(camera, water, matrix, volume);
    },
    put(
      pos: Vector3,
      dir: Vector3,
      length: number,
      phase: number,
      stroke: number,
      bank: number,
      time: number,
    ) {
      body.center.copy(pos);
      body.radius = length * 0.734;
      if (!volume.intersectsSphere(body)) return;
      const d = pos.distanceTo(camera.position);
      const alpha = visibility(d, small ? 29.81 : 15.23, body.radius);
      if (!alpha) return;
      const t = far ? detailMix(d, (5.333 * length) / 0.269, length) : 0;
      temp.position.copy(pos);
      temp.lookAt(target.copy(pos).add(dir));
      temp.rotateZ(0.084 * Math.sin(time * 1.87 + phase) - 0.282 * bank);
      temp.scale.set(width, height, 1).multiplyScalar(length);
      temp.updateMatrix();
      seed.setRGB(phase / 6.28, stroke, bank);
      if (t < 1) near.append((1 - t) * alpha);
      if (t > 0) far?.append(-t * alpha);
    },
    commit() {
      near.commit();
      far?.commit();
    },
  };
}
