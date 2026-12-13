import { swimmerLayer } from "./reef-light";
import {
  Vector3,
  Sphere,
  type AnimationClip,
  AnimationMixer,
  Group,
  Object3D,
  type Scene,
  type ShaderMaterial,
  type SkinnedMesh,
} from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { mod } from "../lib/math";
import type { Environment } from "./core";
import type { Frame } from "../scene/timeline";
import type { Resources, Rigged } from "./resources";
import { animalMaterial } from "./animal-material";

// A responding animal can return an animated point for a bubble trail.
export type Responses = WeakMap<Object3D, (frame: Frame) => Object3D | void>;
export type SwimmingRig = ReturnType<typeof instance>;

function instance(
  name: Rigged,
  source: Group,
  clip: AnimationClip,
  material: ShaderMaterial,
) {
  const skeleton = clone(source);
  const model = skeleton.getObjectByProperty(
    "isSkinnedMesh",
    true,
  ) as SkinnedMesh;
  // Bind-space bounds are quantised. Use the full swim envelope in
  // metres so both cameras can cull a rig, even on a full downstroke.
  model.boundingSphere =
    name === "humpback"
      ? new Sphere(new Vector3(0, 2.08, 0), 8.163)
      : new Sphere(new Vector3(), 0.614);
  model.layers.enable(swimmerLayer);
  model.material = material;
  const animal = new Group();
  animal.add(skeleton);
  // Bind the outlet to the head bone at the measured dorsal surface of
  // the source mesh. Its world position will follow the entire rig.
  const head = skeleton.getObjectByName("Head")!;
  const outlet = new Object3D();
  if (name === "humpback") outlet.position.set(0, 3.933, 4.369);
  else outlet.position.set(0, 0.091, 0.331);
  // Scale carries the relative size of a plume at authoring scale.
  // The calf inherits the smaller instance transform automatically.
  outlet.scale.setScalar(name === "humpback" ? 2.18 : 0.446);
  head.worldToLocal(outlet.position);
  head.add(outlet);
  const mixer = new AnimationMixer(skeleton);
  mixer.clipAction(clip).play();
  const start = 1 / 24; // the first Blender key is at frame one
  const swim = (seconds: number) =>
    mixer.setTime(start + mod(seconds, clip.duration - start));
  return { animal, skeleton, swim, outlet };
}

export function riggedAnimals(
  scene: Scene,
  res: Pick<Resources, "rig">,
  env: Environment,
  name: Rigged,
  count: number,
  attach: (rig: SwimmingRig, index: number) => void,
) {
  res.rig(name, ({ scene: source, skin, clip }) => {
    const material = animalMaterial(skin, name, env);
    for (let i = 0; i < count; i++) {
      const rig = instance(name, source, clip, material);
      scene.add(rig.animal);
      attach(rig, i);
    }
  });
}
