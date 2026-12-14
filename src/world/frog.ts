import {
  Color,
  Group,
  Mesh,
  Quaternion,
  Sphere,
  type Vector2,
  Vector3,
  type PerspectiveCamera,
  type Scene,
  type SkinnedMesh,
} from "three";
import { clamp, mix, smooth } from "../lib/math";
import { frogCall, type Frame } from "../scene/timeline";
import { animalMaterial } from "./animal-material";
import { nearPost } from "./bridge";
import type { Environment } from "./core";
import { foraging, foragingYaw } from "./foraging";
import { leafShader } from "./leaf-material";
import { Branches, surface } from "./mesh";
import { approach, interest, newPress } from "./observe";
import type { Resources } from "./resources";
import { animateRig, articulated } from "./rig";
import { bank } from "./terrain";
import { wood } from "./wood";

const size = 0.163,
  sole = 0.422 * size;

// Grow a broad blade over the bank. Hinge the whole blade at its petiole
// so the toes and the midrib move together when the frog lands.
function landingPlant(scene: Scene, env: Environment, res: Resources) {
  const hinge = new Vector3(1.564, 1.148, -0.004);
  const stem = new Branches();
  stem.limb(
    [
      new Vector3(1.754, bank(1.754, -0.62) - 0.123, 0.62),
      new Vector3(1.596, 0.381, 0.484),
      new Vector3(1.531, 0.865, 0.248),
      hinge,
    ],
    [0.036, 0.025, 0.018, 0.011],
    7,
    new Color(0.884, 1.633, 0.271),
    1.83,
  );
  const stalk = new Mesh(stem.geometry(), wood(env, res));
  const contact = new Vector3(0, 0.054, -0.376);
  const blade = surface(10, 14, (u, v) => {
    const x = (0.5 - u) * 0.617;
    const rise =
      contact.y * 4 * v * (1 - v) - x * x * 0.327 - 0.035 * Math.abs(x) * v;
    return [
      x,
      rise,
      2 * v * contact.z,
      0.503 + 0.493 * u,
      0.006 + 0.487 * v,
      0,
    ];
  });
  const leaf = new Mesh(blade, leafShader("monstera", env, res));
  leaf.name = "Landing leaf";
  leaf.position.copy(hinge);
  scene.add(stalk, leaf);
  const pad = new Vector3();
  return (angle: number) => {
    leaf.rotation.x = angle;
    pad.copy(contact).applyQuaternion(leaf.quaternion).add(hinge);
    return pad;
  };
}

const prep = 0.247;
const landPhase = 0.658;
function leapPose(elapsed: number, flight: number) {
  if (elapsed < prep) return (0.207 * elapsed) / prep;
  const air = elapsed - prep;
  if (air < flight) return mix(0.207, landPhase, air / flight);
  return mix(landPhase, 1, clamp((air - flight) / 0.344));
}

export function frog(
  scene: Scene,
  env: Environment,
  res: Resources,
  camera: PerspectiveCamera,
) {
  const pad = landingPlant(scene, env, res);
  const hunt = foraging(scene, env);
  const animal = new Group();
  animal.name = "Dart frog";
  animal.scale.setScalar(size);
  const post = nearPost.clone();
  animal.position.copy(post);
  animal.position.y += sole;
  scene.add(animal);
  let pose:
    | ((
        t: number,
        gaze: number,
        pitch: number,
        swell: number,
        toes: Vector2,
      ) => void)
    | undefined;
  res.rig("frog", ({ scene: rig, clip, skin }) => {
    const model = rig.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh;
    const material = animalMaterial(skin, "frog", env);
    model.material = material;
    model.boundingSphere = new Sphere(new Vector3(), 1.18);
    animal.add(rig);
    const head = rig.getObjectByName("Head")!,
      throat = rig.getObjectByName("Throat")!;
    // The Blender body bone points along the back. Convert the upright
    // axis to its frame before yawing the neck, so the eyes stay level.
    const neck = new Quaternion();
    const vertical = new Vector3(0, 1, 0).applyQuaternion(
      head.parent!.quaternion.clone().invert(),
    );
    const sample = articulated(rig, animateRig(rig, clip), ["Head"]);
    pose = (phase, gaze, pitch, swell, toes) => {
      sample(phase === 1 ? 0 : phase);
      head.quaternion.premultiply(neck.setFromAxisAngle(vertical, gaze));
      head.rotateX(pitch);
      material.uniforms.toeLift.value.copy(toes);
      throat.scale.set(1 + 0.73 * swell, 1 + swell, 1 + 0.88 * swell);
    };
  });

  const projected = new Vector3();
  let stamp = 0,
    seen = 0,
    attention = 0,
    called = -Infinity,
    start = -Infinity;
  let home = true,
    heard = false,
    landed = true,
    ready = true;
  const pan = () =>
    clamp(projected.copy(animal.position).project(camera).x, -1, 1);
  return (f: Frame) => {
    if (!pose) return;
    animal.visible = f.p < 0.64;
    if (!animal.visible) {
      hunt(f.time, false, 0, 0);
      return;
    }
    const t = f.time;
    const dt = t - stamp;
    stamp = t;
    const distance = animal.position.distanceTo(camera.position);
    const close = distance < 6.2 && !f.still;
    const radius = clamp(0.171 / distance, 0.058, 0.132);
    const near = close
      ? interest(camera, f, animal.position, radius * 1.41)
      : 0;
    attention = approach(attention, near, dt, 9);
    const press = newPress(f, seen);
    if (press) seen = f.press!;
    const tap =
      press &&
      close &&
      interest(camera, f, animal.position, radius, true) > 0.035;
    // Ignore further taps until all four pads are planted. Waiting by the
    // bridge lets the animal venture back even without a second touch.
    if (!f.still && t - start > 1.49 && (tap || (!home && t - start > 8.46))) {
      start = t;
      home = !home;
      landed = false;
      if (close) f.sound?.("hop", pan());
    }
    const age = t - start,
      flight = home ? 0.403 : 0.471;
    const sinceTouch = age - prep - flight;
    const u = clamp((age - prep) / flight);
    if (!landed && sinceTouch >= 0) {
      landed = true;
      if (close && sinceTouch < 0.15) f.sound?.("land", pan());
    }
    const settled = sinceTouch > 0.533;
    if (attention < 0.071) ready = true;
    if (!close && distance > 8) heard = false;
    const greeting = !heard && distance < 3.86;
    if (
      close &&
      settled &&
      t - called > 4.42 &&
      (greeting || (ready && attention > 0.72))
    ) {
      called = t;
      ready = false;
      heard = true;
      f.sound?.("frog", pan());
    }

    const impact = home ? age - prep : sinceTouch;
    const recoil =
      impact > 0 && impact < 1.6
        ? (home ? 0.077 : -0.176) *
          Math.sin(impact * 19.7) *
          Math.exp(-impact * 4.85)
        : 0;
    const tilt =
      0.018 * Math.sin(t * 1.76) + 0.009 * Math.sin(t * 3.27) + recoil;
    const leaf = pad(tilt);
    const fraction = home ? 1 - u : u;
    animal.position.lerpVectors(post, leaf, fraction);
    // Horizontal momentum is constant. Gravity pulls the frog to the
    // actual height of the landing pad on the downward and upward leap.
    animal.position.y += sole + 4.905 * flight * flight * u * (1 - u);

    const outward = Math.atan2(leaf.x - post.x, leaf.z - post.z);
    const heading = home ? outward - Math.PI : outward;
    const resting = home ? foragingYaw : -foragingYaw;
    const turn = smooth(0.008, 0.225, age);
    const settle =
      0.52 * smooth(0.157, 0.468, sinceTouch) +
      0.48 * smooth(0.58, 0.894, sinceTouch);
    const yaw = mix(mix(-resting, heading, turn), resting, settle);
    const pitch = (home ? -0.43 : -0.252) + 0.757 * u;
    animal.rotation.set(tilt * fraction, yaw, 0, "XYZ");
    animal.rotateX(pitch * Math.sin(Math.PI * u));
    const calm =
      1 - smooth(0.024, 0.218, age) * (1 - smooth(0.057, 0.438, sinceTouch));
    const breathe = 0.035 + 0.024 * Math.sin(t * 5.93 + Math.sin(t * 1.46));
    const voice = t - called;
    const call =
      0.317 *
      frogCall(voice) *
      (0.668 + 0.332 * smooth(0, 0.098, Math.abs(voice - 0.326)));
    const onPost = home && settled && !f.still;
    const alarm = home
      ? 1 - smooth(0.41, 1.36, sinceTouch)
      : smooth(0, 0.28, age);
    const prey = hunt(
      t,
      true,
      onPost ? (1 - attention) * smooth(0.432, 0.899, voice) : 0,
      alarm,
    );
    const gaze =
      (home ? -1 : 1) * 0.295 * attention +
      prey.yaw +
      0.052 * Math.sin(0.873 * t) +
      0.019 * Math.sin(t * 3.6);
    pose(
      leapPose(age, flight),
      calm * gaze,
      calm * (prey.pitch + 0.102 * attention),
      calm * (breathe + call),
      prey.toes,
    );
  };
}
