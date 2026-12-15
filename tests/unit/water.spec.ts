import { expect, test } from "@playwright/test";
import { dragonflies } from "../../src/world/fliers";
import {
  InstancedMesh,
  MeshBasicMaterial,
  Matrix4,
  Scene,
  PerspectiveCamera,
  Vector3,
} from "three";
import type { Frame } from "../../src/scene/timeline";
import { environment } from "../../src/world/core";
import { WavePatch } from "../../src/world/wave-patch";
import { fallingLeaves } from "../../src/world/leaf-fall";
import { blade } from "../../src/world/leaves";
import { Instances } from "../../src/world/instances";
import { walk, waterY } from "../../src/world/route";
import { disturbances, surfaceHeight } from "../../src/world/water-contact";

const env = environment();

test("leaves touch down once and ride the same crests as the lily pads", () => {
  const view = new PerspectiveCamera(65, 1.6);
  const scene = new Scene();
  const leaf = new Instances(blade("heliconia"), new MeshBasicMaterial());
  const impacts: number[][] = [];
  const draw = fallingLeaves(scene, leaf, env, view, {
    ripple: (...hit) => impacts.push(hit),
    rippleHeight: () => 0,
  });
  const drift = scene.children[0] as InstancedMesh;
  const location = new Vector3(),
    pose = new Matrix4();
  const wave = surfaceHeight(env);
  const f: Frame = {
    time: 0,
    p: 2.19,
    pointerX: 0,
    pointerY: 0,
    activity: 0,
    still: false,
  };
  walk(view, f, env);
  // A falling leaf is briefly close to the wave before it touches down.
  // Compare sustained contact, including the subsequent drift.
  const wetFrames = new Uint16Array(drift.count);
  let onPool = 0,
    gap = 0,
    nearest = Infinity;
  for (let i = 0; i < 60 * 30; i++) {
    f.time = i / 30;
    draw(f);
    for (let n = 0; n < drift.count; n++) {
      drift.getMatrixAt(n, pose);
      location.setFromMatrixPosition(pose);
      if (location.z > -45 || Math.abs(location.y - waterY) > 0.06) {
        wetFrames[n] = 0;
        continue;
      }
      if (++wetFrames[n] < 5) continue;
      onPool++;
      nearest = Math.min(nearest, Math.abs(location.x));
      gap = Math.max(
        gap,
        Math.abs(
          location.y - waterY - wave(location.x, location.z, f.time, false),
        ),
      );
    }
  }
  expect(onPool).toBeGreaterThan(1800);
  expect(gap).toBeLessThan(0.027);
  expect(nearest).toBeGreaterThan(0.31);
  expect(impacts.length).toBeGreaterThan(2);
  expect(impacts.length).toBeLessThan(9);
  // Crossing the lip of the gorge adds floating leaves to the same
  // draw call. It must not reassign the colours of falling leaves.
  draw({ ...f, p: 1.389 });
  const canopySlots = drift.instanceMatrix.array.slice(0, drift.count * 16);
  draw({ ...f, p: 1.391 });
  expect(drift.instanceMatrix.array.slice(0, canopySlots.length)).toEqual(
    canopySlots,
  );
  const heard = impacts.length;
  for (const time of [127.4, 308.7, 555, 822]) {
    draw({ ...f, time });
    draw({ ...f, time, still: true });
  }
  expect(impacts).toHaveLength(heard);
});

function observer() {
  const view = new PerspectiveCamera(65, 1.6, 0.01, 170);
  const hits: number[][] = [],
    strokes: number[][] = [];
  const point = disturbances(
    (...values) => hits.push(values),
    (...values) => strokes.push(values),
    env,
  );
  const f: Frame = {
    time: 30,
    p: 2.036,
    cursor: true,
    pointerX: 0.045,
    pointerY: 0.573,
    activity: 1,
    still: false,
  };
  function next(changes: Partial<Frame> = {}) {
    f.time += 1 / 60;
    Object.assign(f, changes);
    walk(view, f, env);
    point(view, f);
  }
  return { hits, strokes, f, next };
}
test("a stationary cursor, a camera move and crossing the surface never paint on the water", () => {
  const { next, hits, strokes } = observer();
  next();
  for (let i = 0; i < 60; i++) next({ p: 2.036 + (0.57 * i) / 60 });
  next({ pointerX: 0.073, wetPress: true, pressTime: 31, press: 1 });
  next({ p: 6, pointerX: 0.733 });
  expect(hits).toHaveLength(0);
  expect(strokes).toHaveLength(0);
});
test("a moving hand cuts a continuous wake, distinct from a single tap", () => {
  const { next, hits, strokes, f } = observer();
  next();
  for (let i = 1; i <= 27; i++) next({ pointerX: 0.045 + 0.021 * i });
  expect(strokes.length).toBeGreaterThan(23);
  expect(hits).toHaveLength(0);
  next({ press: 1, hitX: 0.64, hitY: 0.48, pressTime: f.time });
  next();
  expect(hits).toHaveLength(1);
  next({ press: 2, hitY: -0.86, pressTime: f.time });
  next({ press: 3, p: 1, hitX: 0, hitY: 0.84, pressTime: f.time });
  next({ press: 4, p: 2, hitY: 0.54, pressTime: f.time, still: true });
  expect(hits).toHaveLength(1);
});

test("a depression rebounds, travels out from the hit and settles without edge echoes", () => {
  const pond = new WavePatch();
  pond.press(0.25, -47, 0.09, 0.024);
  const center = () => pond.height(0.25, -47);
  expect(center()).toBeLessThan(-0.018);
  let rebound = 0,
    early = 0,
    crest = 0,
    late = 0;
  for (let i = 1; i <= 180; i++) {
    pond.step();
    rebound = Math.max(rebound, center());
    const wave = Math.abs(pond.height(0.875, -47));
    if (i < 11) early = Math.max(early, wave);
    else if (i < 43) crest = Math.max(crest, wave);
    if (i > 152) late = Math.max(late, wave, Math.abs(center()));
  }
  expect(rebound).toBeGreaterThan(0.005);
  expect(early).toBeLessThan(0.0001);
  expect(crest).toBeGreaterThan(0.001);
  expect(late).toBeLessThan(crest * 0.115);
});
test("overlapping waves stay in world space while following the cursor across the pool", () => {
  const both = new WavePatch(),
    left = new WavePatch(),
    right = new WavePatch();
  for (const pond of [left, both]) pond.press(-1.25, 4, 0.09, 0.026);
  for (const pond of [right, both]) pond.press(0.25, 4, 0.09, 0.026);
  for (let i = 0; i < 36; i++)
    for (const pond of [both, left, right]) pond.step();
  const sample = both.height(-0.5, 4);
  expect(Math.abs(sample)).toBeGreaterThan(0.001);
  expect(sample).toBeCloseTo(left.height(-0.5, 4) + right.height(-0.5, 4), 6);
  both.press(1.75, 4, 0.09, 0.026);
  expect(both.height(-0.5, 4)).toBeCloseTo(sample, 6);
  both.press(-6, -56, 0.09, 0.026);
  expect(both.height(-0.5, 4)).toBe(0);
});

test("a strong first tap keeps its round profile and fractional leaf positions follow the same wave", () => {
  const pond = new WavePatch();
  const x = 0.25,
    z = -47;
  pond.impact(x, z, 1.42);
  for (let i = 0; i < 8; i++) {
    pond.step();
    pond.upload();
    const { data, width } = pond.uniforms.waveField.value.image;
    const red = data![4 * ((width / 2) * width + width / 2)];
    expect(red).toBeGreaterThan(0);
    expect(red).toBeLessThan(255);
    expect(pond.height(x, z + 3.471)).toBe(0);
    const left = pond.height(x, z),
      right = pond.height(x + 1 / 32, z);
    expect(pond.height(x + 1 / 64, z)).toBeCloseTo((left + right) * 0.5, 6);
  }
});

test("a tap in a moving wake has room for both displacements in the uploaded heights", () => {
  const pond = new WavePatch();
  const travel = 0.08;
  // A fast sweep through the impact continues as the cavity closes.
  for (let i = -2; i < 8; i++) {
    if (i === 0) pond.impact(0, 0, 1.42);
    else pond.stroke((i - 1) * travel, 0, i * travel, 0, 1 / 60);
    pond.step();
    pond.upload();
    const { data, width } = pond.uniforms.waveField.value.image;
    const red = data![4 * ((width / 2) * width + width / 2)];
    expect(red).toBeGreaterThan(0);
    expect(red).toBeLessThan(255);
  }
});

test("a wake near the moving edge dissipates without a square of foam", () => {
  const pond = new WavePatch();
  pond.press(0.25, -47, 0.094, 0.035);
  for (let frame = 1; frame <= 165; frame++) {
    // A second touch moves the previous wave into the absorbing border.
    if (frame === 25) pond.press(2.556, -47, 0.093, 0.027);
    pond.step();
  }

  pond.upload();
  const { data, width } = pond.uniforms.waveField.value.image;
  const centre = pond.uniforms.waveCentre.value;
  let crest = 0,
    foam = 0;
  for (let row = 1; row < width - 1; row++) {
    for (let col = 1; col < width - 1; col++) {
      const x = centre.x + (col / width - 0.5) * 7;
      const z = centre.y + (row / width - 0.5) * 7;
      crest = Math.max(crest, Math.abs(pond.height(x, z)));
      foam = Math.max(foam, data![(row * width + col) * 4 + 3]);
    }
  }
  expect(crest).toBeLessThan(0.002);
  expect(foam).toBeLessThan(0.35 * 255);
});

test("low dragonflies lift when a ripple passes underneath, other insects stay on course", () => {
  const view = new PerspectiveCamera(65, 1.6, 0.01, 170),
    scene = new Scene();
  let crest = false;
  const animate = dragonflies(scene, view, env, (x, z) =>
    crest && x < 0 && z < -45 ? 0.021 : 0,
  );
  const frame: Frame = {
    time: 0,
    p: 2,
    pointerX: 0,
    pointerY: 0,
    activity: 0,
    still: false,
  };
  function rise(time: number) {
    const f = { ...frame, time };
    walk(view, f, env);
    animate(f);
    const bodies = scene.getObjectByName("Dragonflies") as InstancedMesh;
    const matrix = new Matrix4();
    return Array.from({ length: bodies.count }, (_, i) => {
      bodies.getMatrixAt(i, matrix);
      return matrix.elements[13];
    });
  }
  const before = rise(9.86);
  crest = true;
  const after = rise(9.92);
  const delta = before.map((y, i) => after[i] - y);
  expect(Math.max(...delta)).toBeGreaterThan(0.1);
  expect(Math.max(...delta.slice(0, 2))).toBeLessThan(0.045);
});

test("a dragonfly settles with still wings, rides its leaf and leaves it when disturbed", () => {
  const view = new PerspectiveCamera(65, 1.6, 0.01, 170),
    scene = new Scene();
  let crest = 0;
  const animate = dragonflies(scene, view, env, (x, z) =>
    x < 0 && z < -45 ? crest : 0,
  );
  const bodies = scene.getObjectByName("Dragonflies") as InstancedMesh;
  const wings = scene.getObjectByName("Dragonfly wings") as InstancedMesh;
  const leaves = scene.getObjectByName("Water lily pads") as InstancedMesh;
  expect(leaves).toBeDefined();
  const flight = wings.geometry.attributes.flight;
  const body = new Matrix4(),
    leaf = new Matrix4();
  const feet = new Vector3(),
    perch = new Vector3();
  let resting = 0,
    highest = -Infinity,
    lowest = Infinity;
  let left = false,
    returned = false;
  for (let i = 0; i < 60 * 28; i++) {
    const f = {
      time: i / 60,
      p: 2.16,
      pointerX: 0,
      pointerY: 0,
      activity: 0,
      still: false,
    };
    walk(view, f, env);
    animate(f);
    leaves.getMatrixAt(0, leaf);
    bodies.getMatrixAt(2, body);
    feet.set(0, -0.107, 0.159).applyMatrix4(body);
    perch.setFromMatrixPosition(leaf);
    const spread = flight.getX(8);
    if (crest) {
      if (feet.y - perch.y > 0.13 && spread > 0.8) {
        left = true;
        crest = 0;
      }
    } else if (spread < 0.001) {
      expect(feet.distanceTo(perch)).toBeLessThan(0.003);
      if (left) {
        returned = true;
        break;
      }
      lowest = Math.min(lowest, feet.y);
      highest = Math.max(highest, feet.y);
      if (++resting > 150) crest = 0.02;
    } else if (!left) resting = 0;
  }
  expect(highest - lowest).toBeGreaterThan(0.012);
  expect(left).toBe(true);
  expect(returned).toBe(true);
});
