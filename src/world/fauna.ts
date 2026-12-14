import type { Responses } from "./rig";
import { humpbacks } from "./humpbacks";
import { turtle } from "./turtle";
import { dolphins } from "./dolphins";
import { Ray, PerspectiveCamera, Scene } from "three";
import { type Frame } from "../scene/timeline";
import type { Resources } from "./resources";
import { type Environment } from "./core";
import { Swimmers, type AvoidTerrain } from "./avoidance";
import { manta } from "./manta";
import { aim, newPress } from "./observe";
import { schools } from "./school";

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
    manta(scene, env, eye, others, responses),
  ];
  const shoals = schools({ scene, res, env, camera: eye, avoid, others });
  return (f: Frame) => {
    members.forEach((move) => move(f));
    const outlet = interact(f);
    shoals.forEach((move) => move(f));
    return outlet;
  };
}
