import {
  Color,
  Group,
  Mesh,
  Scene,
  ShaderMaterial,
  Vector3,
  type PerspectiveCamera,
} from "three";
import { mix, smooth } from "../lib/math";
import { type Frame } from "../scene/timeline";
import type { Resources, Specimen } from "./resources";
import { type Environment } from "./core";
import type { JungleSites } from "./jungle";
import { frog } from "./frog";
import { hummingbirds } from "./hummingbirds";
import { rootedBough } from "./perch";
import { Branches } from "./mesh";
import { animalMaterial } from "./animal-material";
import { birdFlight } from "./bird-flight";
import { wood } from "./wood";
import { epiphytes } from "./flowers";
import { leaves } from "./leaves";
import { butterflies } from "./butterflies";
import { conures } from "./conures";

function macaw(
  scene: Scene,
  env: Environment,
  res: Resources,
  camera: PerspectiveCamera,
  trunk: Vector3,
) {
  const tree = new Group();
  const limb = new Branches();
  const bark = new Color(1.256, 1.116, 0.847);
  const a = (x: number, y: number, z: number) => new Vector3(x, y, z);
  const timber = wood(env, res);
  const connect = rootedBough(
    "Macaw perch",
    tree,
    timber,
    trunk,
    [
      a(1.04, -0.086, 0.16),
      a(0.62, 0.096, 0.491),
      a(0.374, 0.088, 0.264),
      a(0.225, 0.053, -0.061),
      a(0.136, 0.024, -0.152),
      a(0.067, 0.009, -0.082),
      a(0, 0, 0),
      a(-0.083, -0.013, 0.105),
      a(-0.204, -0.021, 0.096),
      a(-0.385, -0.082, -0.258),
      a(-0.61, 0.066, -0.326),
    ],
    [
      0.131, 0.086, 0.076, 0.071, 0.061, 0.056, 0.053, 0.05, 0.039, 0.025,
      0.004,
    ],
    11,
    bark,
    1.333,
  );
  limb.limb(
    [
      a(-0.209, -0.024, 0.095),
      a(-0.371, 0.076, -0.217),
      a(-0.532, 0.111, -0.221),
    ],
    [0.024, 0.017, 0.002],
    7,
    bark,
    2.1,
  );
  limb.limb(
    [
      a(0.93, -0.079, 0.175),
      a(0.82, -0.091, 0.204),
      a(0.634, 0.121, 0.46),
      a(0.535, 0.19, 0.587),
      a(0.46, 0.13, 0.61),
    ],
    [0.054, 0.046, 0.032, 0.016, 0.004],
    8,
    bark,
    1.9,
  );
  const foliage = leaves(env, res);
  const perch = epiphytes(foliage, limb, 561);
  perch.rosette(a(0.662, 0.139, 0.421), 0.342);
  perch.rosette(a(-0.364, 0.086, -0.207), 0.135);
  perch.spray(a(0.896, -0.007, 0.242), 0.453, -1, 5, 0.573);
  foliage.locate("spear").add(tree);
  foliage.locate("petal").add(tree);
  tree.add(new Mesh(limb.geometry(), timber));
  const pivot = new Group();
  scene.add(tree, pivot);
  let bird: Mesh<Specimen["geometry"], ShaderMaterial> | undefined;
  res.load("macaw", (skin) => {
    bird = new Mesh(skin.geometry, animalMaterial(skin, "macaw", env));
    bird.name = "Macaw";
    bird.position.set(0.022, 0.255, -0.323);
    pivot.add(bird);
  });
  const travel = birdFlight(pivot, env, camera, "macaw");
  return (f: Frame) => {
    const { time, p } = f;
    tree.visible = p < 0.41;
    pivot.visible = tree.visible;
    if (!tree.visible) return;
    const narrow = 1 - smooth(0.53, 1.37, camera.aspect);
    const scale = mix(0.96, 0.827, narrow);
    const horizontal = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
    const distance = 2.959 + 0.896 * narrow;
    tree.position.set(
      Math.min(2.536, horizontal * distance * (0.728 - 0.402 * narrow) + 0.12),
      3.124 + narrow * 1.759,
      14.5 - distance,
    );
    tree.scale.set(scale + narrow * 0.18, scale, scale);
    connect(camera.aspect);
    pivot.position.copy(tree.position);
    pivot.scale.setScalar(scale);
    const breathe = time * 1.34 + 0.421;
    pivot.rotation.set(
      0.019 * Math.cos(breathe),
      -2.239 + 0.014 * Math.sin(breathe * 0.44),
      -0.024 + 0.011 * Math.sin(breathe),
      "YXZ",
    );
    if (bird) travel(bird, f);
  };
}

function toucan(
  scene: Scene,
  env: Environment,
  res: Resources,
  camera: PerspectiveCamera,
  trunk: Vector3,
) {
  const twig = new Branches();
  const color = new Color(0.946, 0.866, 0.603);
  const position = new Vector3(2.42, 0.408, -17.832);
  const b = (dx: number, dy: number, dz: number) =>
    new Vector3(dx, dy, dz).add(position);
  const limb = new Group();
  const timber = wood(env, res);
  const connect = rootedBough(
    "Toucan perch",
    limb,
    timber,
    trunk,
    [
      b(4.09, 0.39, -1.16),
      b(2.52, 0.146, -1.03),
      b(1.47, -0.242, -0.816),
      b(0.666, -0.106, -0.762),
      b(0.419, -0.098, -0.418),
      b(0.311, -0.061, 0.061),
      b(0.187, -0.019, 0.211),
      b(0.07, 0.001, 0.153),
      position,
      b(-0.075, -0.002, -0.176),
      b(-0.231, 0.043, -0.283),
      b(-0.446, 0.134, -0.197),
    ],
    [
      0.259, 0.191, 0.132, 0.093, 0.082, 0.071, 0.062, 0.054, 0.051, 0.05,
      0.033, 0.005,
    ],
    10,
    color,
    0.842,
  );
  twig.limb(
    [b(0.78, -0.127, -0.79), b(0.47, -0.55, -0.601), b(0.021, -0.389, -0.752)],
    [0.047, 0.023, 0.003],
    6,
    color,
    1.28,
  );
  const foliage = leaves(env, res);
  const growth = epiphytes(foliage, twig, 167);
  growth.spray(b(0.795, -0.064, -0.775), 0.381, 1, 5, 0.741);
  growth.rosette(b(0.124, -0.416, -0.713), 0.219);
  growth.rosette(b(1.47, -0.177, -0.801), 0.521, true);
  growth.rosette(b(-0.351, 0.11, -0.242), 0.114);
  const creepers = foliage.locate("elephant");
  const shoots = [b(0.97, -0.138, -0.845)];
  for (let i = 1; i <= 17; i++) {
    const p = b(
      0.974 + 0.047 * Math.sin(i * 0.65),
      -0.16 - i * 0.072,
      -0.842 + 0.047 * Math.sin(i * 0.721),
    );
    shoots.push(p);
    const w = 0.179 + 0.074 * Math.sin(i * 0.865);
    creepers.put(
      p.x,
      p.y,
      p.z,
      w,
      w,
      w,
      i * 2.398,
      0.116 * Math.cos(i),
      1.122 + 0.457 * Math.sin(i),
      0.693,
      1.04,
      0.691,
    );
  }
  twig.tube(
    shoots,
    shoots.map((_, i) => 0.0149 - 0.00071 * i),
    5,
    color,
    3,
    2,
  );
  creepers.add(limb);
  foliage.locate("spear").add(limb);
  foliage.locate("petal").add(limb);
  limb.add(new Mesh(twig.geometry(), timber));
  scene.add(limb);
  const pivot = new Group();
  scene.add(pivot);
  pivot.position.copy(position);
  let animal: Mesh<Specimen["geometry"], ShaderMaterial> | undefined;
  res.load("toucan", (skin) => {
    animal = new Mesh(skin.geometry, animalMaterial(skin, "toucan", env));
    animal.name = "Toucan";
    animal.position.set(0, 0.361, 0.238);
    pivot.add(animal);
  });
  const travel = birdFlight(pivot, env, camera, "toucan");
  return (f: Frame) => {
    const narrow = 1 - smooth(0.56, 1.261, camera.aspect);
    const dx = narrow * 0.463;
    limb.position.set(-dx, narrow * 0.367, 0);
    connect(camera.aspect);
    if (!animal) return;
    pivot.position.copy(position).add(limb.position);
    const t = f.time * 0.743;
    pivot.scale.setScalar(0.874 + narrow * 0.135);
    pivot.rotation.set(
      0.033 * Math.sin(t * 2.35),
      -1.155 + 0.054 * Math.sin(t),
      0.039 * Math.sin(t * 2),
      "YXZ",
    );
    pivot.visible = f.p < 1.423;
    if (pivot.visible) travel(animal, f);
  };
}

export function birds(
  scene: Scene,
  env: Environment,
  res: Resources,
  camera: PerspectiveCamera,
  trees: JungleSites,
) {
  const conurePair = conures(scene, res, env, camera);
  const perch = macaw(scene, env, res, camera, trees.macaw),
    swarm = butterflies(scene, res, camera, env, trees.perches, trees.roosts);
  const frogs = frog(scene, env, res, camera),
    humming = hummingbirds(scene, env, res, camera, trees.nectar);
  const visitor = toucan(scene, env, res, camera, trees.toucan);
  return (f: Frame) => {
    env.downwash.value.w = 0;
    perch(f);
    visitor(f);
    conurePair(f);
    swarm(f);
    frogs(f);
    humming(f);
  };
}
