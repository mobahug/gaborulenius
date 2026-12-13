import { riggedAnimals, type Responses, type SwimmingRig } from "./rig";
import { swimmerLayer } from "./reef-light";
import { dolphins } from "./dolphins";
import { Ray, Mesh, PerspectiveCamera, Scene, ShaderMaterial } from "three";
import { smooth, spline } from "../lib/math";
import { type Frame } from "../scene/timeline";
import type { Resources, Specimen } from "./resources";
import { type Environment, type Update } from "./core";
import { animalMaterial } from "./animal-material";
import { Swimmers, type AvoidTerrain } from "./avoidance";
import { manta } from "./manta";
import { aim, approach, interest, newPress } from "./observe";
import { schools } from "./school";

const whalePath = spline([
  [3.15, 32, -6.66, -48, -1.23],
  [3.55, 18, -6.45, -46.6, -1.248],
  [3.9, 8.94, -6.85, -42.33, -1.141],
  [4.1, 5.63, -6.81, -41.43, -1.329],
  [4.39, -2.61, -6.515, -39.43, -1.78],
  [4.8, -19, -3.64, -44, -2.36],
  [5.36, -28, -1.89, -63, -2.59],
]);
function humpbacks(
  scene: Scene,
  res: Resources,
  env: Environment,
  eye: PerspectiveCamera,
  others: Swimmers,
  responses: Responses,
): Update {
  const answered = [-10, -10];
  const pod: SwimmingRig[] = [];
  riggedAnimals(scene, res, env, "humpback", 2, (rig, i) => {
    const { animal, skeleton } = rig;
    skeleton.position.y = -2.08;
    pod.push(rig);
    others.add(animal, 14, 1.63, true);
    responses.set(animal, (f) => {
      if (f.time - answered[i] < 4.7) return;
      answered[i] = f.time;
      f.sound?.(i ? "calf" : "whale", f.hitX ?? 0);
      return rig.outlet;
    });
  });
  let last = 0;
  const attention = [0, 0];
  return (f: Frame) => {
    if (!pod.length) return;
    const { p, time } = f;
    const dt = time - last;
    last = time;
    const [x, y, z, heading] = whalePath(p);
    const a = env.screen.value.x / env.screen.value.y;
    const slim = 1 - smooth(0.53, 1.34, a);
    const offset = slim * smooth(3.43, 3.98, p) * (1 - smooth(4.09, 4.51, p));
    for (let i = 0; i < 2; i++) {
      const { animal: m, swim } = pod[i];
      // Both bodies are beyond the visibility of the water until the
      // end of the coral shelf. Avoid skinning them during the crossing.
      m.visible = p > 3.04 && p < 5.77;
      if (!m.visible) continue;
      const t = time * 0.178 + p * 1.2 + i * 0.617;
      const stroke = time * (i ? 0.988 : 0.759) + 3.28 * p + i * 2.15;
      const viewpoint = x - (i ? 3.71 : 0) - offset * (i ? 4.92 : 6.065);
      const reach = z - i * 0.61 - offset * 3.59;
      m.position.set(
        viewpoint + Math.sin(t) * (1.193 - 0.533 * offset),
        y +
          Math.sin(t * 0.86 + i) * 0.391 +
          i * 4.48 -
          0.14 * Math.cos(stroke) +
          offset * 0.287,
        reach + Math.cos(t) * 0.91,
      );
      attention[i] = approach(
        attention[i],
        interest(eye, f, m.position, i ? 0.249 : 0.348),
        dt,
        1.91,
      );
      const since = time - answered[i];
      const roll = smooth(0, 1.15, since) * (1 - smooth(1.15, 4.7, since));
      // A call from one whale leads the other to bank in, a little later.
      const replyTime = time - answered[1 - i] - (i ? 0.692 : 1.381);
      const answer =
        smooth(0, 1.623, replyTime) * (1 - smooth(1.624, 5.421, replyTime));
      const turn = attention[i] + 0.67 * roll + answer * 0.382;
      m.position.y += turn * 0.371 - (i ? 0.75 : -0.17) * answer;
      m.position.x += (i ? 0.882 : -0.252) * answer;
      m.scale.setScalar(((i ? 6.79 : 13.74) * (1 - 0.163 * offset)) / 14);
      m.rotation.set(
        -0.002 + 0.062 * Math.cos(stroke * 0.83) - 0.052 * turn,
        heading + 0.215 * Math.cos(t) + 0.116 * i + 0.238 * turn,
        0.197 * Math.sin(t * 0.74) +
          0.06 * Math.sin(stroke * 0.6) -
          0.16 * turn -
          0.157 * roll +
          0.16 * answer,
        "YXZ",
      );
      // Only rotation keys are baked into the GLB. The two whales follow
      // independent world paths, with the calf taking quicker strokes.
      swim(time * (i ? 0.638 : 0.458) + p * 1.852 + i * 1.792);
    }
  };
}

function turtle(
  scene: Scene,
  res: Resources,
  env: Environment,
  eye: PerspectiveCamera,
  others: Swimmers,
  responses: Responses,
): Update {
  let answered = -10;
  let animal: Mesh<Specimen["geometry"], ShaderMaterial> | undefined;
  res.load("turtle", (skin) => {
    animal = new Mesh(skin.geometry, animalMaterial(skin, "turtle", env));
    animal.layers.enable(swimmerLayer);
    skin.geometry.computeBoundingSphere();
    skin.geometry.boundingSphere!.radius += 0.264;
    scene.add(animal);
    others.add(animal, 1, 0.314);
    responses.set(animal, (f) => {
      if (f.time - answered > 3.32) answered = f.time;
    });
  });
  const path = spline([
    [2.4, -5.82, -2.74, -14.5, 1.07],
    [2.87, -2.81, -3.31, -13.23, 1.159],
    [3, -1.417, -3.76, -13.847, 1.24],
    [3.24, 0.71, -4.08, -16.2, 1.9],
    [3.61, 3.8, -2.62, -20.4, 2.754],
    [4.22, 7.53, -2.05, -29, 2.84],
  ]);
  let look = 0,
    stamp = 0;
  return (f: Frame) => {
    const { time, p } = f;
    if (!animal) return;
    animal.visible = p > 2.35 && p < 4.41;
    if (!animal.visible) return;
    const [x, y, z, yaw] = path(p);
    const t = time * 0.421 + p * 4.1;
    const mobile =
      1 - smooth(0.516, 1.13, env.screen.value.x / env.screen.value.y);
    animal.position.set(
      x + Math.sin(t) * 0.433 + mobile * 1.718,
      y + 0.153 * Math.sin(t * 1.89) + mobile * 0.945,
      z + 0.46 * Math.cos(t) - mobile * 0.97,
    );
    look = approach(
      look,
      interest(eye, f, animal.position, 0.265),
      time - stamp,
      2.738,
    );
    stamp = time;
    const age = time - answered;
    const turn = smooth(0, 0.881, age) * (1 - smooth(0.882, 3.319, age));
    animal.position.y += 0.148 * look + 0.344 * turn;
    animal.position.z += 0.472 * turn;
    animal.scale.setScalar(1.43);
    animal.rotation.set(
      0.16 + 0.064 * Math.cos(t * 1.23),
      yaw + 0.38 * Math.cos(t),
      -0.31 + 0.18 * Math.cos(t * 0.69),
      "YXZ",
    );
    animal.rotation.z += 0.378 * turn;
    animal.rotation.y -= 0.53 * look + 0.319 * turn;
    animal.rotation.x -= 0.167 * look;
    animal.material.uniforms.beat.value =
      1.839 * time + 8.77 * p + 0.927 * look + 1.106 * turn;
  };
}

export function marineLife(
  scene: Scene,
  res: Resources,
  env: Environment,
  eye: PerspectiveCamera,
  avoid: AvoidTerrain,
) {
  const others = new Swimmers();
  const responses: Responses = new WeakMap();
  const ray = new Ray();
  let seen = 0;
  function interact(f: Frame) {
    others.update();
    if (!newPress(f, seen, true)) return;
    seen = f.press!;
    ray.origin.copy(eye.position);
    aim(ray.direction, eye, f, true);
    const animal = others.pick(ray);
    if (animal) return responses.get(animal)?.(f);
  }
  const members = [
    turtle(scene, res, env, eye, others, responses),
    humpbacks(scene, res, env, eye, others, responses),
    dolphins(scene, res, env, eye, others, responses),
    manta(scene, env, eye),
  ];
  const shoals = schools({ scene, res, env, camera: eye, avoid, others });
  return (f: Frame) => {
    members.forEach((move) => move(f));
    const outlet = interact(f);
    shoals.forEach((move) => move(f));
    return outlet;
  };
}
