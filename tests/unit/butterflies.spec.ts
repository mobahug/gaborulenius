import { test, expect } from "@playwright/test";
import {
  InstancedMesh,
  Matrix4,
  ShaderMaterial,
  Scene,
  PerspectiveCamera,
  Color,
  Vector3,
  Texture,
} from "three";
import { dragonflies } from "../../src/world/fliers";
import { butterflies } from "../../src/world/butterflies";
import { environment } from "../../src/world/core";
import { walk } from "../../src/world/route";
import type { Frame } from "../../src/scene/timeline";

function flight(aspect = 1.66, flowers: Vector3[] = []) {
  const scene = new Scene(),
    env = environment(),
    camera = new PerspectiveCamera(65, aspect, 0.05, 110);
  const step = butterflies(
    scene,
    { get: () => new Texture() },
    camera,
    env,
    flowers,
  );
  const f: Frame = {
    p: 0,
    time: 0,
    still: false,
    activity: 0,
    pointerX: 0,
    pointerY: 0,
  };
  const move = (t: number) => {
    f.time = t;
    walk(camera, f, env);
    step(f);
  };
  move(0);
  const lobes = scene.getObjectByName("Morpho wings") as InstancedMesh;
  const bodies = scene.getObjectByName("Morpho bodies") as InstancedMesh;
  const at = (number = 0) => {
    const mat = new Matrix4(),
      wing = new Matrix4(),
      flap = new Color();
    bodies.getMatrixAt(number, mat);
    lobes.getMatrixAt(number, wing);
    lobes.getColorAt(number, flap);
    return {
      position: new Vector3().setFromMatrixPosition(mat),
      head: new Vector3(0, 1, 0).transformDirection(mat),
      dorsal: new Vector3(0, 0, 1).transformDirection(mat),
      fold: flap.r,
      match: mat.equals(wing),
    };
  };
  return { scene, f, camera, move, at, lobes, bodies };
}

test("morphos turn with their flight and show both faces of the wings from a stationary viewpoint", () => {
  for (const aspect of [390 / 844, 1.66]) {
    const { move, at, camera, scene, lobes, bodies } = flight(aspect);
    expect(lobes?.isInstancedMesh).toBe(true);
    expect(bodies?.isInstancedMesh).toBe(true);
    expect(scene.children.length).toBeLessThanOrEqual(3);
    const direction = new Vector3(),
      sight = new Vector3();
    let prev = at(),
      back = 0,
      belly = 0,
      worst = 0,
      alignment = 0,
      minFold = 2,
      maxFold = -2,
      overlap = true;
    for (let i = 1; i <= 720; i++) {
      move(i / 60);
      const frame = at();
      sight.copy(camera.position).sub(frame.position).normalize();
      const facing = frame.dorsal.dot(sight);
      if (facing > 0.38) back++;
      if (facing < -0.38) belly++;
      direction.subVectors(frame.position, prev.position).setY(0).normalize();
      alignment += direction.dot(frame.head.clone().setY(0).normalize());
      worst = Math.max(
        worst,
        frame.head.angleTo(prev.head),
        frame.dorsal.angleTo(prev.dorsal),
      );
      minFold = Math.min(minFold, frame.fold);
      maxFold = Math.max(maxFold, frame.fold);
      overlap &&= frame.match;
      prev = frame;
    }
    expect(worst, "a single frame cannot flip the body").toBeLessThan(0.21);
    expect(alignment / 720).toBeGreaterThan(0.85);
    expect(Math.min(back, belly)).toBeGreaterThan(50);
    expect(appearance(lobes)).toBe(true);
    expect(overlap).toBe(true);
    expect(minFold).toBeLessThan(-0.41);
    expect(maxFold).toBeGreaterThan(1.11);
  }
});
function appearance(lobes: InstancedMesh) {
  const mat = Array.isArray(lobes.material)
    ? lobes.material[0]
    : lobes.material;
  return (
    mat instanceof ShaderMaterial &&
    mat.uniforms.wing.value !== mat.uniforms.underside.value
  );
}

test("a morpho evades a touch, ignores a second touch in mid-turn and rejoins its flight", () => {
  const a = flight(),
    b = flight();
  let max = 0,
    step = 0,
    last = a.at().position;
  for (let i = 1; i < 290; i++) {
    if (i === 22 || i === 32) {
      const hit = last.clone().project(a.camera);
      Object.assign(a.f, {
        press: i,
        pressTime: i / 60,
        hitX: hit.x,
        hitY: -hit.y,
      });
    }
    a.move(i / 60);
    b.move(i / 60);
    const p = a.at().position;
    max = Math.max(max, p.distanceTo(b.at().position));
    step = Math.max(step, p.distanceTo(last));
    last = p;
  }
  expect(step).toBeLessThan(0.063);
  expect(max).toBeGreaterThan(0.384);
  expect(last.distanceTo(b.at().position)).toBeLessThan(0.002);
});
test("a visitor folds its wings at an actual bloom and lifts off again", () => {
  const bloom = new Vector3(0.84, 3.349, 11.548);
  const { move, at, bodies } = flight(1.6, [bloom]);
  let alighted = 0,
    away = 0,
    twist = 0;
  let last: Vector3 | undefined;
  for (let i = 0; i < 320; i++) {
    move(i / 20);
    const visitor = at(bodies.count - 1);
    const gap = visitor.position.distanceTo(bloom);
    if (gap < 0.017) {
      if (last) twist += last.angleTo(visitor.head);
      last = visitor.head;
      if (visitor.fold > 1.18) alighted++;
    } else last = undefined;
    if (gap > 0.39) away++;
  }
  expect(twist, "a butterfly cannot spin on its feet").toBeLessThan(1.37);
  expect(alighted).toBeGreaterThan(12);
  expect(away).toBeGreaterThan(30);
});

test("butterflies and dragonflies each have two curved compound eyes with outward normals", () => {
  const { camera, bodies } = flight();
  const pond = new Scene();
  dragonflies(pond, camera, environment(), () => 0);
  for (const body of [bodies, pond.children[0] as InstancedMesh]) {
    const { position, normal, kind } = body.geometry.attributes;
    const samples = [0, 0];
    for (let i = 0; i < position.count; i++) {
      if (kind.getX(i) < 0.5) continue;
      const side = Math.sign(position.getX(i));
      if (side * normal.getX(i) > 0.23) samples[side < 0 ? 0 : 1]++;
    }
    expect(Math.min(...samples)).toBeGreaterThan(18);
  }
});
