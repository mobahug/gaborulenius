import type { Swimmers } from "./avoidance";
import { swimmerContact } from "./swimmer-contact";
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

type Swimmer = Exclude<Rigged, "frog">;

// Blender starts the clips at frame one. Sample them by time so that
// dropping frames changes neither the speed of a stroke nor a landing.
export function animateRig(skeleton: Object3D, clip: AnimationClip) {
  const mixer = new AnimationMixer(skeleton);
  mixer.clipAction(clip).play();
  const start = 1 / 24;
  return (seconds: number) =>
    mixer.setTime(start + mod(seconds, clip.duration - start));
}

// Three may skip writing a track whose keys have not changed. Restore
// the previous keyed pose before sampling or a steering adjustment will
// accumulate while a clip is held, especially in reduced motion.
export function articulated(
  skeleton: Object3D,
  sample: (time: number) => void,
  names: string[],
) {
  const joints = names.map((name) => {
    const bone = skeleton.getObjectByName(name)!;
    return {
      bone,
      bind: bone.quaternion.clone(),
      key: bone.quaternion.clone(),
    };
  });
  return (time: number) => {
    for (const { bone, key } of joints) bone.quaternion.copy(key);
    sample(time);
    for (const { bone, key } of joints) key.copy(bone.quaternion);
    return joints;
  };
}

// A responding animal can return an animated point for a bubble trail.
export type Responses = WeakMap<Object3D, (frame: Frame) => Object3D | void>;
export type SwimmingRig = ReturnType<typeof swimInstance>;

export function swimInstance(
  name: Swimmer,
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
  if (name === "turtle") {
    // Measured along the head joint to the nostrils above the beak.
    outlet.position.set(0, 0.179, -0.006);
    outlet.scale.setScalar(0.32);
  } else {
    if (name === "humpback") outlet.position.set(0, 3.933, 4.369);
    else outlet.position.set(0, 0.091, 0.331);
    // The calf inherits the smaller instance transform automatically.
    outlet.scale.setScalar(name === "humpback" ? 2.18 : 0.446);
    head.worldToLocal(outlet.position);
  }
  head.add(outlet);
  return {
    animal,
    skeleton,
    swim: animateRig(skeleton, clip),
    outlet,
    material,
  };
}

export function riggedAnimals(
  scene: Scene,
  res: Pick<Resources, "rig">,
  env: Environment,
  swimmers: Swimmers,
  name: Swimmer,
  count: number,
  attach: (rig: SwimmingRig, index: number) => void,
) {
  res.rig(name, ({ scene: source, skin, clip }) => {
    for (let i = 0; i < count; i++) {
      // The texture and shader program are shared. Each rig keeps a
      // constant ID so its markings survive cloning and changes of pose.
      const material = animalMaterial(skin, name, env, i);
      const rig = swimInstance(name, source, clip, material);
      swimmerContact(swimmers, rig.animal, name);
      scene.add(rig.animal);
      attach(rig, i);
    }
  });
}
