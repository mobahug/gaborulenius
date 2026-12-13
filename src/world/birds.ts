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
import { Branches } from "./mesh";
import { animalMaterial } from "./animal-material";
import { approach, interest, newPress } from "./observe";
import { wood } from "./wood";
import { epiphytes } from "./flowers";
import { leaves } from "./leaves";
import { butterflies } from "./butterflies";
import { dragonflies } from "./fliers";
import { conures } from "./conures";

function macaw(
  scene: Scene,
  env: Environment,
  res: Resources,
  camera: PerspectiveCamera,
) {
  const tree = new Group();
  const limb = new Branches();
  const bark = new Color(1.256, 1.116, 0.847);
  const a = (x: number, y: number, z: number) => new Vector3(x, y, z);
  limb.limb(
    [
      a(2.62, 0.636, -0.88),
      a(1.71, 0.221, -0.46),
      a(1.04, -0.086, 0.16),
      a(0.62, 0.096, 0.491),
      a(0.289, 0.025, 0.338),
      a(0.116, 0.011, 0.182),
      a(0, 0, 0),
      a(-0.145, -0.015, -0.167),
      a(-0.236, -0.038, -0.206),
      a(-0.385, -0.082, -0.258),
      a(-0.61, 0.066, -0.326),
    ],
    [
      0.187, 0.165, 0.117, 0.086, 0.073, 0.06, 0.053, 0.041, 0.039, 0.025,
      0.004,
    ],
    11,
    bark,
    1.333,
  );
  limb.limb(
    [
      a(-0.228, -0.028, -0.193),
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
  perch.rosette(a(-0.274, 0.027, -0.224), 0.135);
  perch.spray(a(0.896, -0.007, 0.242), 0.453, -1, 5, 0.573);
  foliage.locate("spear").add(tree);
  foliage.locate("petal").add(tree);
  tree.add(new Mesh(limb.geometry(), wood(env, res)));
  const pivot = new Group();
  tree.add(pivot);
  scene.add(tree);
  let bird: Mesh<Specimen["geometry"], ShaderMaterial> | undefined;
  res.load("macaw", (skin) => {
    bird = new Mesh(skin.geometry, animalMaterial(skin, "macaw", env));
    bird.position.set(0.007, 0.278, -0.32);
    pivot.add(bird);
  });
  let last = 0,
    noticed = 0,
    press = 0;
  return (f: Frame) => {
    const { time, p, pointerX } = f;
    tree.visible = p < 0.41;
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
    pivot.scale.x = scale / tree.scale.x;
    const breathe = time * 1.34 + 0.421;
    pivot.rotation.set(
      0.019 * Math.cos(breathe),
      -2.239 + 0.014 * Math.sin(breathe * 0.44),
      -0.024 + 0.011 * Math.sin(breathe),
      "YXZ",
    );
    if (bird) {
      if (newPress(f, press)) {
        press = f.press!;
        if (interest(camera, f, tree.position, 0.287, true) > 0.02)
          f.sound?.("bird", f.hitX ?? 0);
      }
      noticed = approach(
        noticed,
        interest(camera, f, tree.position, 0.282),
        time - last,
        5,
      );
      bird.material.uniforms.beat.value = time + pointerX * 0.871;
      bird.material.uniforms.attention.value = -noticed;
      pivot.rotation.x += 0.083 * noticed;
    }
    last = time;
  };
}

function toucan(
  scene: Scene,
  env: Environment,
  res: Resources,
  camera: PerspectiveCamera,
) {
  const twig = new Branches();
  const color = new Color(0.946, 0.866, 0.603);
  const position = new Vector3(2.42, 0.408, -17.832);
  const b = (dx: number, dy: number, dz: number) =>
    new Vector3(dx, dy, dz).add(position);
  twig.limb(
    [
      b(5.62, 1.312, -1.16),
      b(4.09, 0.39, -1.16),
      b(2.52, 0.146, -1.03),
      b(1.47, -0.242, -0.816),
      b(0.666, -0.106, -0.762),
      b(0.13, 0.01, -0.181),
      position,
      b(-0.227, 0.061, 0.326),
      b(-0.492, 0.264, 0.441),
    ],
    [0.31, 0.259, 0.191, 0.132, 0.093, 0.062, 0.054, 0.039, 0.005],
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
  const limb = new Group();
  const foliage = leaves(env, res);
  const growth = epiphytes(foliage, twig, 167);
  growth.spray(b(0.795, -0.064, -0.775), 0.381, 1, 5, 0.741);
  growth.rosette(b(0.124, -0.416, -0.713), 0.219);
  growth.rosette(b(1.47, -0.177, -0.801), 0.521, true);
  growth.rosette(b(-0.42, 0.235, 0.418), 0.114);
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
  limb.add(new Mesh(twig.geometry(), wood(env, res)));
  scene.add(limb);
  const pivot = new Group();
  scene.add(pivot);
  pivot.position.copy(position);
  let animal: Mesh<Specimen["geometry"], ShaderMaterial> | undefined;
  res.load("toucan", (skin) => {
    animal = new Mesh(skin.geometry, animalMaterial(skin, "toucan", env));
    animal.position.set(0.007, 0.401, 0.168);
    pivot.add(animal);
  });
  let time = 0,
    look = 0,
    seen = 0;
  const face = position.clone();
  return (f: Frame) => {
    if (!animal) return;
    const narrow = 1 - smooth(0.56, 1.261, camera.aspect);
    const dx = narrow * 0.463;
    limb.position.set(-dx, narrow * 0.367, 0);
    pivot.position.copy(position).add(limb.position);
    face.copy(pivot.position);
    face.x -= 0.113;
    face.y += 0.392;
    const strength = interest(camera, f, face, 0.279);
    look = approach(look, strength, f.time - time, 4.1);
    time = f.time;
    if (newPress(f, seen)) {
      seen = f.press!;
      if (interest(camera, f, face, 0.162, true) > 0.092)
        f.sound?.("bird", f.hitX ?? 0);
    }
    const t = time * 0.743;
    pivot.scale.setScalar(0.874 + narrow * 0.135);
    pivot.rotation.set(
      0.033 * Math.sin(t * 2.35) - 0.085 * look,
      -1.155 + 0.103 * Math.sin(t) + 0.346 * look,
      0.039 * Math.sin(t * 2),
      "YXZ",
    );
    animal.material.uniforms.attention.value = look * 0.857;
    animal.material.uniforms.beat.value = time;
    pivot.visible = f.p < 1.285;
  };
}

function frog(
  scene: Scene,
  env: Environment,
  res: Resources,
  camera: PerspectiveCamera,
) {
  let animal: Mesh<Specimen["geometry"], ShaderMaterial> | undefined;
  res.load("frog", (skin) => {
    animal = new Mesh(skin.geometry, animalMaterial(skin, "frog", env));
    scene.add(animal);
  });
  const point = new Vector3(-0.94, 1.572, 0.0);
  let stamp = 0,
    alert = 0,
    hop = -3,
    press = 0,
    side = 1;
  return (f: Frame) => {
    if (!animal) return;
    animal.visible = f.p < 0.61;
    if (!animal.visible) return;
    const reverse = camera.aspect < 0.932;
    point.x = reverse ? 0.948 : -0.948;
    const nearby = interest(camera, f, point, 0.154);
    if (newPress(f, press)) {
      press = f.press!;
      if (
        f.time - hop > 1.3 &&
        interest(camera, f, point, 0.189, true) > 0.03
      ) {
        hop = f.time;
        side = -side;
        f.sound?.("frog", f.hitX ?? 0);
      }
    }
    alert = approach(alert, nearby, f.time - stamp, 7.2);
    stamp = f.time;
    const progress = smooth(0.064, 0.612, stamp - hop);
    const air = Math.sin(progress * Math.PI);
    const squat =
      smooth(0, 0.068, stamp - hop) * (1 - smooth(0.068, 0.148, stamp - hop));
    animal.position.copy(point);
    animal.position.y += air * 0.174 - 0.018 * squat + 0.009 * alert;
    animal.position.x += side * (progress - 0.5) * 0.064;
    animal.scale.set(0.173, 0.172 - 0.034 * squat + 0.02 * air, 0.173);
    animal.rotation.set(
      0.058 - 0.109 * alert + 0.302 * air * (progress - 0.5),
      0.496 * (reverse ? -1 : 1) +
        0.12 * Math.sin(stamp * 0.85) +
        side * 0.235 * (2 * progress - 1),
      0,
      "YXZ",
    );
    animal.material.uniforms.attention.value = alert;
    animal.material.uniforms.beat.value = stamp;
  };
}

function hummingbirds(
  scene: Scene,
  env: Environment,
  res: Resources,
  camera: PerspectiveCamera,
) {
  const bases = [
    [-1.657, 3.084, 12.148, 0.211],
    [-1.936, 2.59, 9.73, 0.192],
    [1.046, 2.321, 5.142, 0.232],
    [1.458, 1.479, -6.431, 0.224],
    [-1.633, 1.248, -20.49, 0.25],
    [1.652, 0.718, -32.276, 0.216],
    [-1.074, -1.856, -38.746, 0.221],
  ];
  const group: Mesh<Specimen["geometry"], ShaderMaterial>[] = [];
  const aware = bases.map(() => 0),
    focus = new Vector3(),
    fix = new Vector3();
  res.load("hummingbird", (skin) =>
    bases.forEach(() => {
      const m = new Mesh(
        skin.geometry,
        animalMaterial(skin, "hummingbird", env),
      );
      scene.add(m);
      group.push(m);
    }),
  );
  let stamp = 0;
  return (f: Frame) => {
    const dt = f.time - stamp;
    stamp = f.time;
    const narrow = 1 - smooth(0.62, 1.32, camera.aspect);
    group.forEach((bird, i) => {
      const [x, y, z, scale] = bases[i],
        dir = Math.sign(x);
      const distance = camera.position.z - z;
      bird.visible = distance > -1.35 && distance < 31;
      if (!bird.visible) return;
      const t = stamp * (1.214 + i * 0.038) + i * 2.71;
      const dart =
        smooth(-0.273, 0.72, Math.sin(0.768 * t + 1.618)) *
        smooth(-0.747, 0.426, Math.sin(t * 1.17 - 0.562));
      const stance = 1 - smooth(0.421, 1.767, Math.abs(distance));
      focus.set(x * (1 - narrow * 0.42), y, z);
      const hover = interest(camera, f, focus, 0.336);
      aware[i] = approach(aware[i], hover, dt, 4.419);
      const noticed = aware[i];
      const ripple = Math.sin(9.274 * t + i);
      bird.position.set(
        focus.x -
          dir * dart * 0.413 +
          dir * 0.083 * Math.cos(2.51 * t) +
          dir * 0.486 * stance,
        y +
          0.107 * Math.sin(2.328 * t) +
          0.41 * dart +
          0.016 * ripple +
          0.62 * stance +
          0.159 * noticed,
        z + 0.172 * Math.sin(t * 2.101) - 0.438 * dart,
      );
      if (noticed > 0.002) {
        fix
          .set(f.pointerX, -f.pointerY, 0.36)
          .unproject(camera)
          .sub(camera.position)
          .normalize()
          .multiplyScalar(distance)
          .add(camera.position);
        fix.sub(bird.position).clampLength(0, 0.413);
        bird.position.addScaledVector(fix, noticed * 0.634);
      }
      bird.scale.setScalar(scale * 0.849 * (1 - smooth(21.3, 31, distance)));
      bird.rotation.set(
        0.449 + 0.188 * Math.sin(2.369 * t) + dart * 0.143,
        dir * (1.284 + 0.319 * Math.sin(t * 1.85)) - dir * 0.596 * noticed,
        -dir * 0.186 * Math.sin(0.911 * t),
        "YXZ",
      );
      bird.material.uniforms.beat.value =
        t * 51.31 + Math.sin(7.43 * t) * 0.789;
    });
  };
}

export function birds(
  scene: Scene,
  env: Environment,
  res: Resources,
  camera: PerspectiveCamera,
) {
  const conurePair = conures(scene, res, env, camera);
  const perch = macaw(scene, env, res, camera),
    swarm = butterflies(scene, res, camera, env);
  const frogs = frog(scene, env, res, camera),
    humming = hummingbirds(scene, env, res, camera);
  const visitor = toucan(scene, env, res, camera),
    darters = dragonflies(scene, camera, env);
  return (f: Frame) => {
    perch(f);
    conurePair(f);
    swarm(f);
    frogs(f);
    humming(f);
    visitor(f);
    darters(f);
  };
}
