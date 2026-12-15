import { test, expect } from "@playwright/test";
import {
  InstancedMesh,
  Matrix4,
  type Mesh,
  ShaderMaterial,
  Scene,
  PerspectiveCamera,
  Color,
  Vector3,
  Texture,
} from "three";
import { foraging } from "../../src/world/foraging";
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
  return { scene, env, f, camera, move, at, lobes, bodies };
}

test("a near wingbeat scatters a butterfly and it rejoins its own circuit", () => {
  const moving = flight(),
    calm = flight();
  const here = calm.at().position;
  const gust = moving.env.downwash.value;
  gust.set(here.x + 0.26, here.y + 0.27, here.z + 0.04, 0.82);
  moving.move(0.01);
  gust.w = 0;
  let gap = 0,
    unaffected = 0;
  for (let i = 1; i <= 180; i++) {
    moving.move(i / 60);
    calm.move(i / 60);
    gap = Math.max(gap, moving.at().position.distanceTo(calm.at().position));
    unaffected = Math.max(
      unaffected,
      moving.at(2).position.distanceTo(calm.at(2).position),
    );
  }
  expect(gap).toBeGreaterThan(0.27);
  expect(unaffected).toBeLessThan(0.0001);
  expect(moving.at().position.distanceTo(calm.at().position)).toBeLessThan(
    0.001,
  );
});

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

test("an orchid visit includes a long pause and an unhurried opening and closing of the wings", () => {
  const flower = new Vector3(0.84, 3.349, 11.548);
  const { move, at, bodies } = flight(1.6, [flower]);
  let still = 0,
    longest = 0,
    opens = false,
    closes = false;
  let previous = 0,
    change = 0;
  for (let i = 0; i < 60 * 20; i++) {
    move(i / 60);
    const visitor = at(bodies.count - 1);
    if (visitor.position.distanceTo(flower) > 0.012) {
      still = 0;
      continue;
    }
    if (still > 12) {
      change = Math.max(change, Math.abs(visitor.fold - previous));
      if (visitor.fold < 0.39) opens = true;
      if (opens && visitor.fold > 1.17) closes = true;
    }
    previous = visitor.fold;
    longest = Math.max(longest, ++still);
  }
  expect(longest / 60).toBeGreaterThan(4.5);
  expect(opens && closes).toBe(true);
  expect(change).toBeLessThan(0.083);
});

test("a startled butterfly banks around its flower and comes back head first", () => {
  const flower = new Vector3(0.84, 3.349, 11.548);
  const { move, at, bodies, camera, f } = flight(1.6, [flower]);
  move(6.88);
  const here = at(bodies.count - 1);
  const hit = here.position.clone().project(camera);
  let prev = here,
    run = 0,
    alignment = 0,
    angle = 0,
    farthest = 0;
  const direction = new Vector3(),
    heading = new Vector3();
  for (let i = 0; i < 200; i++) {
    const t = 6.88 + i / 60;
    if (i === 0 || i === 15)
      Object.assign(f, {
        press: i + 1,
        pressTime: t,
        hitX: hit.x,
        hitY: -hit.y,
      });
    move(t);
    const visitor = at(bodies.count - 1);
    direction.subVectors(visitor.position, prev.position).setY(0);
    const length = direction.length();
    heading.copy(visitor.head).setY(0).normalize();
    run += length;
    alignment += heading.dot(direction);
    angle = Math.max(angle, prev.head.angleTo(visitor.head));
    farthest = Math.max(farthest, visitor.position.distanceTo(flower));
    prev = visitor;
  }
  expect(farthest).toBeGreaterThan(0.38);
  expect(prev.position.distanceTo(here.position)).toBeLessThan(0.001);
  expect(alignment / run).toBeGreaterThan(0.89);
  expect(angle).toBeLessThan(0.18);
});

test("winged insects each have two curved compound eyes with outward normals", () => {
  const { camera, bodies } = flight();
  const pond = new Scene();
  const env = environment();
  dragonflies(pond, camera, env, () => 0);
  foraging(pond, env);
  const insects = ["Dragonflies", "Fruit fly"].map(
    (name) => pond.getObjectByName(name) as Mesh,
  );
  for (const body of [bodies, ...insects]) {
    const { position, normal, kind } = body.geometry.attributes;
    const samples = [0, 0];
    for (let i = 0; i < position.count; i++) {
      if (kind.getX(i) !== 1) continue;
      const side = Math.sign(position.getX(i));
      if (side * normal.getX(i) > 0.23) samples[side < 0 ? 0 : 1]++;
    }
    expect(Math.min(...samples)).toBeGreaterThan(18);
  }
});

test("the loading butterfly enters at the title's screen position and lands on the orchid", () => {
  const flower = new Vector3(0.7601, 3.1961, 12.3867);
  for (const aspect of [390 / 844, 1.67]) {
    const { f, move, bodies, camera, at } = flight(aspect, [flower]);
    const count = bodies.count;
    f.guide = {
      time: Infinity,
      x: -0.22,
      y: 0.217,
      span: 0.115,
      roll: 0.18,
      fold: 0.156,
    };
    move(10);
    expect(bodies.count).toBe(count - 1);
    f.guide.time = 11;
    let last = new Vector3(),
      maxStep = 0,
      turn = 0;
    let previous = new Vector3();
    for (let i = 0; i < 195; i++) {
      move(11 + i / 60);
      const wing = at(count - 1);
      if (!i) {
        const screen = wing.position.clone().project(camera);
        expect(screen.x).toBeCloseTo(f.guide.x, 4);
        expect(screen.y).toBeCloseTo(f.guide.y, 4);
        expect(
          wing.dorsal.dot(
            camera.position.clone().sub(wing.position).normalize(),
          ),
        ).toBeGreaterThan(0.85);
        expect(wing.fold).toBeCloseTo(f.guide.fold, 4);
      } else {
        maxStep = Math.max(maxStep, last.distanceTo(wing.position));
        turn = Math.max(turn, previous.angleTo(wing.head));
      }
      last.copy(wing.position);
      previous.copy(wing.head);
    }
    expect(maxStep).toBeLessThan(0.069);
    expect(turn).toBeLessThan(0.122);
    expect(last.distanceTo(flower)).toBeLessThan(0.016);
    expect(bodies.count).toBe(count);
  }
});

test("scrolling during the handoff does not delete the insect or pass it through the lens", () => {
  for (const aspect of [0.46, 1.777]) {
    const { f, move, bodies, camera, at } = flight(aspect, [
      new Vector3(0.76, 3.196, 12.387),
    ]);
    const count = bodies.count;
    f.guide = {
      time: 0,
      x: -0.386,
      y: 0.169,
      span: 0.106,
      roll: 0.072,
      fold: 1.034,
    };
    let minDepth = 100,
      lastX = f.guide.x;
    for (let i = 0; i < 104; i++) {
      f.p = (0.29 * i) / 104;
      move(i / 60);
      const v = at(bodies.count - 1);
      if (!i) expect(v.fold).toBeCloseTo(f.guide.fold, 4);
      const screen = v.position.clone().project(camera);
      minDepth = Math.min(minDepth, v.position.distanceTo(camera.position));
      if (i < 22) expect(Math.abs(screen.x - lastX)).toBeLessThan(0.113);
      lastX = screen.x;
    }
    expect(bodies.count).toBeGreaterThan(0);
    expect(count).toBeGreaterThan(1);
    expect(minDepth).toBeGreaterThan(0.761);
    expect(lastX).toBeGreaterThan(1.09);
  }
});
