import { test, expect } from "@playwright/test";
import {
  Matrix4,
  Vector3,
  PerspectiveCamera,
  Scene,
  type SkinnedMesh,
} from "three";
import { rigFixture } from "./rig-fixture";
import { humpbacks } from "../../src/world/humpbacks";
import { dive } from "../../src/world/sea";
import { FeedingPass } from "../../src/world/feeding";
import { baitBall } from "../../src/world/bait-ball";
import { Swimmers } from "../../src/world/avoidance";
import { environment } from "../../src/world/core";

test("the whale overtakes a drifting school and only takes fish between open lips", async () => {
  const { res } = await rigFixture("humpback");
  for (const width of [1440, 390]) {
    const pass = new FeedingPass(),
      scene = new Scene(),
      env = environment(),
      eye = new PerspectiveCamera();
    env.screen.value.set(width, 900);
    const swim = humpbacks(
      scene,
      res,
      env,
      eye,
      new Swimmers(),
      new WeakMap(),
      pass,
    );
    const fish = baitBall();
    const top = new Vector3(),
      bottom = new Vector3(),
      p = new Vector3(),
      v = new Vector3(),
      mean = new Vector3();
    const cohort = new Set<number>();
    let minGap = Infinity,
      worst = 0,
      farthest = 0,
      advance = 0,
      drift = 0,
      opening = 0;
    const prior = fish.map(() => new Vector3());
    for (let i = 0; i < 6 * 30; i++) {
      const time = i / 30;
      swim({ p: 4, still: false, time, activity: 0, pointerX: 0, pointerY: 0 });
      scene.updateMatrixWorld(true);
      pass.measure();
      top.setFromMatrixPosition(pass.upper.matrixWorld);
      bottom.setFromMatrixPosition(pass.lower.matrixWorld);
      mean.set(0, 0, 0);
      if (pass.gape > 0.007 && pass.gape < 0.997 && time < 3.6)
        opening += 1 / 30;
      for (const [k, f] of fish.entries()) {
        if (!f.sample(p, v, time, time)) continue;
        if (cohort.has(k)) throw new Error("a captured fish reappeared");
        mean.add(p);
        if (i) worst = Math.max(worst, p.distanceTo(prior[k]));
        prior[k].copy(p);
        farthest = Math.max(farthest, Math.abs(p.z));
        p.multiplyScalar(scene.children[0].scale.x).add(pass.station);
        if (pass.engulfed(p)) {
          f.capture(time);
          cohort.add(k);
          minGap = Math.min(minGap, top.distanceTo(bottom));
        }
      }
      if (i === 0 || i === 69) {
        advance += (i ? -1 : 1) * scene.children[0].position.x;
        drift += ((i ? -1 : 1) * mean.x) / fish.length;
      }
    }
    expect(advance).toBeGreaterThan(0.67);
    expect(Math.abs(drift)).toBeLessThan(advance);
    expect(cohort.size).toBeGreaterThan(fish.length * 0.1);
    expect(cohort.size).toBeLessThan(fish.length * 0.333);
    expect(minGap).toBeGreaterThan(0.726);
    expect(farthest).toBeGreaterThan(3.75);
    expect(opening).toBeGreaterThan(2);
    expect(worst).toBeLessThan(0.208);
  }
});
test("the throat curves smoothly from the chin to the chest throughout the gulp", async () => {
  const { res } = await rigFixture("humpback");
  const scene = new Scene(),
    env = environment(),
    eye = new PerspectiveCamera();
  env.screen.value.set(1440, 900);
  const swim = humpbacks(scene, res, env, eye, new Swimmers(), new WeakMap());
  const [adult] = scene.children;
  const mesh = adult.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh;
  const { color, position } = mesh.geometry.attributes;
  // Sample the lower contour in the rig's own frame. A local dip or
  // peak midway between cross-sections exposes a kink in the skin weights.
  const points: number[] = [],
    v = new Vector3(),
    local = new Matrix4();
  for (let i = 0; i < position.count; i++) {
    mesh.getVertexPosition(i, v);
    if (color.getX(i) > 0.95 && v.z > -1.29 && Math.abs(v.x) < 0.276)
      points.push(i);
  }
  expect(points.length).toBeGreaterThan(600);
  let notch = 0,
    ridge = 0;
  for (let time = 0; time <= 10; time += 0.15) {
    swim({ p: 4, still: false, time, activity: 0, pointerX: 0, pointerY: 0 });
    scene.updateMatrixWorld(true);
    local.copy(adult.matrixWorld).invert().multiply(mesh.matrixWorld);
    const h = Array<number>(28).fill(Infinity);
    for (const i of points) {
      mesh.getVertexPosition(i, v).applyMatrix4(local);
      const k = Math.round(4 * v.z);
      if (k >= 0 && k < h.length) h[k] = Math.min(h[k], v.y);
    }
    for (let j = 7; j <= 20; j++) {
      notch = Math.max(notch, h[j] - (h[j - 3] + h[j + 3]) * 0.5);
      ridge = Math.max(ridge, (h[j - 2] + h[j + 2]) * 0.5 - h[j]);
    }
  }
  expect(notch).toBeLessThan(0.158);
  expect(ridge).toBeLessThan(0.129);
});

test("the throat gains width as well as depth, then empties from the chin back", async () => {
  const { res } = await rigFixture("humpback");
  const scene = new Scene(),
    env = environment(),
    eye = new PerspectiveCamera();
  env.screen.value.set(1440, 900);
  const pass = new FeedingPass();
  const swim = humpbacks(
    scene,
    res,
    env,
    eye,
    new Swimmers(),
    new WeakMap(),
    pass,
  );
  const mesh = scene.children[0].getObjectByProperty(
    "isSkinnedMesh",
    true,
  ) as SkinnedMesh;
  const point = new Vector3();
  const { color, position } = mesh.geometry.attributes;
  const chest = mesh.skeleton.getBoneByName("Chest")!;
  const cheek: number[] = [],
    chestWall: number[] = [];
  for (let k = 0; k < position.count; k++) {
    if (color.getX(k) < 0.95) continue;
    mesh.getVertexPosition(k, point);
    const x = Math.abs(point.x);
    if (x < 0.62 || x > 0.89) continue;
    if (point.z > 4.1 && point.z < 4.64 && point.y < 2.61) cheek.push(k);
    if (point.z > 2.36 && point.z < 2.87 && point.y < 1.891) chestWall.push(k);
  }
  const local = new Matrix4();
  function section(ids: number[]) {
    let width = 0;
    for (const k of ids)
      width += Math.abs(mesh.getVertexPosition(k, point).applyMatrix4(local).x);
    return width / ids.length;
  }
  function sample(time: number) {
    swim({ p: 4, still: false, time, activity: 0, pointerX: 0, pointerY: 0 });
    scene.updateMatrixWorld(true);
    local.copy(chest.matrixWorld).invert().multiply(mesh.matrixWorld);
    return [section(cheek), section(chestWall)];
  }
  const start = sample(0),
    full = sample(4.836),
    later = sample(12.73),
    end = sample(22);
  for (let i = 0; i < 2; i++) {
    const swell = full[i] - start[i];
    expect(swell).toBeGreaterThan(0.115);
    expect(swell).toBeLessThan(0.386);
    expect(Math.abs(end[i] - start[i])).toBeLessThan(0.031);
  }
  const fraction = (i: number) => (later[i] - start[i]) / (full[i] - start[i]);
  expect(fraction(0)).toBeLessThan(fraction(1) - 0.116);
});

test("the lips leave a narrow gap for filtration, then seal without a second bite", async () => {
  const { res } = await rigFixture("humpback");
  const pass = new FeedingPass(),
    scene = new Scene(),
    env = environment();
  env.screen.value.set(1440, 900);
  const move = humpbacks(
    scene,
    res,
    env,
    new PerspectiveCamera(),
    new Swimmers(),
    new WeakMap(),
    pass,
  );
  const a = new Vector3(),
    b = new Vector3();
  function opening(time: number) {
    move({ time, p: 4, activity: 0, still: false, pointerX: 0, pointerY: 0 });
    return pass.upper
      .getWorldPosition(a)
      .distanceTo(pass.lower.getWorldPosition(b));
  }
  expect(opening(0)).toBeLessThan(0.001);
  const peak = opening(3.63);
  expect(peak).toBeGreaterThan(1.95);
  const filtering = opening(5.47);
  expect(filtering).toBeGreaterThan(0.083);
  expect(filtering).toBeLessThan(0.24);
  const later = opening(12.54);
  expect(later).toBeGreaterThan(0.025);
  expect(later).toBeLessThan(filtering);
  expect(opening(21.3)).toBeLessThan(0.001);
});

test("sardines veer past the moving lips without a jump or instantaneous reversal", async () => {
  const { res } = await rigFixture("humpback");
  const pass = new FeedingPass(),
    scene = new Scene(),
    env = environment();
  env.screen.value.set(1440, 900);
  const swimmers = new Swimmers();
  const move = humpbacks(
    scene,
    res,
    env,
    new PerspectiveCamera(),
    swimmers,
    new WeakMap(),
    pass,
  );
  const fish = baitBall();
  const point = new Vector3(),
    facing = new Vector3();
  const prior = fish.map(() => new Vector3()),
    heading = fish.map(() => new Vector3());
  let jump = 0,
    turn = 0;
  for (let i = 0; i < 345; i++) {
    const t = i / 60;
    move({
      time: t,
      p: 4,
      activity: 0,
      still: false,
      pointerX: 0,
      pointerY: 0,
    });
    swimmers.update();
    pass.measure();
    for (const [k, f] of fish.entries()) {
      const pace = f.sample(point, facing, t, t);
      if (!pace) continue;
      point.multiplyScalar(scene.children[0].scale.x).add(pass.station);
      if (pass.engulfed(point)) {
        f.capture(t);
        continue;
      }
      f.avoid(point, facing, swimmers, t, pace);
      if (i) {
        jump = Math.max(jump, point.distanceTo(prior[k]));
        turn = Math.max(turn, facing.angleTo(heading[k]));
      }
      prior[k].copy(point);
      heading[k].copy(facing);
    }
  }
  expect(jump).toBeLessThan(0.119);
  expect(turn).toBeLessThan(0.411);
});

test("the calf gives the rising lower jaw and rostrum room before catching up", async () => {
  const { res } = await rigFixture("humpback");
  const pass = new FeedingPass(),
    env = environment(),
    scene = new Scene();
  const camera = new PerspectiveCamera(55, 1.6, 0.1, 80);
  const move = humpbacks(
    scene,
    res,
    env,
    camera,
    new Swimmers(),
    new WeakMap(),
    pass,
  );
  const [adult, calf] = scene.children;
  const skin = calf.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh;
  const crown = new Vector3(),
    chin = new Vector3(),
    p = new Vector3();
  const draw = (time: number, chapter = 4) => {
    const frame = {
      time,
      p: chapter,
      still: false,
      activity: 0,
      pointerX: 0,
      pointerY: 0,
    };
    dive(camera, frame, env);
    move(frame);
    scene.updateMatrixWorld(true);
  };
  let gap = Infinity,
    sightline = Infinity,
    gain = Infinity;
  for (const aspect of [0.46, 1.6]) {
    camera.aspect = aspect;
    env.screen.value.set(aspect * 900, 900);
    for (const start of [0, 5, 15, 25, 44, 55, 65, 84, 95]) {
      draw(start, 3.2);
      draw(start);
      // Check the moving mesh, including the much longer reach of a
      // flipper or a tail tip when the smaller animal is banking.
      for (let j = 0; j < 16; j++) {
        draw(start + 2.563 + j * 0.145);
        pass.upper.getWorldPosition(crown);
        pass.lower.getWorldPosition(chin);
        for (let i = j; i < skin.geometry.attributes.position.count; i += 157) {
          skin.getVertexPosition(i, p).applyMatrix4(skin.matrixWorld);
          gap = Math.min(gap, p.distanceTo(crown), p.distanceTo(chin));
        }
        // Keep the head of the calf out of the adult's open mouth in
        // projection too, including when seen from below on a phone.
        p.copy(calf.position).project(camera);
        crown.project(camera);
        sightline = Math.min(sightline, (p.x - crown.x) * aspect);
      }
      // Travel is toward decreasing X. Measure progress along the
      // swim, independent of how deep the calf happens to be diving.
      const lag = calf.position.x - adult.position.x;
      draw(start + 19);
      gain = Math.min(gain, lag - (calf.position.x - adult.position.x));
    }
  }
  expect(gap).toBeGreaterThan(1.7);
  expect(sightline).toBeGreaterThan(0.208);
  expect(gain).toBeGreaterThan(1.7);
});

test("the feeding pass leaves the dates clear and keeps the lips on a phone screen", async () => {
  const { res } = await rigFixture("humpback");
  const pass = new FeedingPass(),
    env = environment(),
    camera = new PerspectiveCamera();
  const move = humpbacks(
    new Scene(),
    res,
    env,
    camera,
    new Swimmers(),
    new WeakMap(),
    pass,
  );
  const a = new Vector3(),
    b = new Vector3();
  for (const aspect of [390 / 844, 1440 / 900]) {
    camera.aspect = aspect;
    env.screen.value.set(aspect * 900, 900);
    let left = 1,
      top = 1;
    const frame = (time: number, p: number) => ({
      time,
      p,
      still: false,
      activity: 0,
      pointerX: 0,
      pointerY: 0,
    });
    for (const p of [4, 4.09, 4.143, 4.17]) {
      for (const start of [0, 5, 11, 26, 33, 45, 56, 71]) {
        move(frame(start, 3.3));
        move(frame(start, p));
        for (let i = 0; i < 31; i++) {
          const f = frame(start + 2.25 + i * 0.098, p);
          dive(camera, f, env);
          move(f);
          pass.upper.getWorldPosition(a).project(camera);
          pass.lower.getWorldPosition(b).project(camera);
          left = Math.min(left, (1 + Math.min(a.x, b.x)) * 0.5);
          top = Math.min(top, (1 - Math.max(a.y, b.y)) * 0.5);
        }
      }
    }
    expect(left).toBeGreaterThan(aspect > 1 ? 0.46 : 0.067);
    expect(top).toBeGreaterThan(0.1);
  }
});
