import { type Object3D, type PerspectiveCamera, Vector3 } from "three";
import { mix, mod, smooth } from "../lib/math";
import { underWater, type Frame } from "../scene/timeline";
import { height, length } from "./bridge";
import type { Environment } from "./core";
import { newPress, sightline } from "./observe";
import { surgeHeight } from "./plunge-waves";
import { waterY } from "./route";
import { bank, coastline } from "./terrain";

export type Ripple = (
  x: number,
  z: number,
  time: number,
  strength: number,
) => void;
type Stroke = (
  x: number,
  z: number,
  endX: number,
  endZ: number,
  dt: number,
) => void;

// Match the red channel of the two repeating wave textures in wake().
// Sampling CPU data here avoids a synchronous GPU read for each mouse move.
export function surfaceHeight(env: Environment) {
  const { data, width: n } = env.swell.value.image;
  const sample = (x: number, y: number) =>
    data![(mod(y, n) * n + mod(x, n)) * 4];
  function swell(u: number, v: number) {
    const x = u * n - 0.5,
      z = v * n - 0.5;
    const i = Math.floor(x),
      j = Math.floor(z);
    return (
      mix(
        mix(sample(i, j), sample(i + 1, j), x - i),
        mix(sample(i, j + 1), sample(i + 1, j + 1), x - i),
        z - j,
      ) /
        255 -
      0.5
    );
  }
  return (x: number, z: number, t: number, dusk: boolean) => {
    const a = swell(0.048 * x + 0.014 * t, 0.048 * z + 0.007 * t);
    const b = swell(0.112 * z + 0.01 * t, 0.112 * x - 0.015 * t);
    const surge = Math.sin(-1.026 * x + 2.447 * z - 5.13 * t);
    const sea = dusk
      ? 0.059 * Math.sin(0.394 * x + 1.307 * z - 3.66 * t) +
        0.014 * surge +
        0.039 * a
      : surgeHeight(x, z, t);
    return 0.061 * a + 0.039 * b + 0.012 * surge + sea;
  };
}

// Floating litter, rooted pads and nectar stems share the swell and
// the visitor's wake, including the attenuation at the waterline.
export function poolBuoyancy(
  env: Environment,
  ripple: (x: number, z: number) => number,
) {
  const wave = surfaceHeight(env);
  let time = 0,
    lift = 1;
  function height(x: number, z: number) {
    return waterY + wave(x, z, time, false) * lift + 0.68 * ripple(x, z);
  }
  return {
    update(t: number, camera: PerspectiveCamera) {
      time = t;
      lift = 0.42 + 0.58 * smooth(0.058, 0.367, camera.position.y - waterY);
    },
    place(pose: Object3D, x: number, z: number, yaw: number, stem = false) {
      const roll = (height(x + 0.118, z) - height(x - 0.118, z)) / 0.236;
      const pitch = (height(x, z - 0.118) - height(x, z + 0.118)) / 0.236;
      pose.position.set(x, height(x, z) + 0.005, z);
      pose.rotation.set(
        stem ? 0.29 * pitch + 0.284 + 0.183 * Math.cos(yaw) : pitch,
        yaw,
        stem ? 0.29 * roll + 0.18 * Math.sin(yaw * 2) : roll,
        "ZXY",
      );
    },
  };
}

export function disturbances(ripple: Ripple, stroke: Stroke, env: Environment) {
  let seen = 0,
    previousX = 0,
    previousY = 0,
    last = -1,
    place = -1;
  const ray = new Vector3(),
    from = new Vector3(),
    to = new Vector3();
  const wave = surfaceHeight(env);
  function project(
    cam: PerspectiveCamera,
    f: Frame,
    u: number,
    v: number,
    out: Vector3,
  ) {
    if (underWater(f.p, f.time, cam.aspect, u, v)) return false;
    sightline(ray, cam, u, v);
    if (ray.y > -0.011) return false;
    const eye = cam.position,
      dusk = f.p > 4;
    const lift = 0.42 + 0.58 * smooth(0.058, 0.367, eye.y - waterY);
    let distance = (waterY - eye.y) / ray.y;
    if (distance < 0.03 || distance > 21) return false;
    if (!dusk && -eye.z < length) {
      // A ray to the river can first strike a slat of the suspended deck.
      let along = -eye.z;
      for (let i = 0; i < 3; i++)
        along = -eye.z - (ray.z * (height(along) - eye.y)) / ray.y;
      if (
        along >= 0 &&
        along < length &&
        Math.abs(eye.x + (ray.x * (height(along) - eye.y)) / ray.y) < 0.82
      )
        return false;
    }
    out.copy(eye).addScaledVector(ray, distance);
    for (let i = 0; i < 3; i++) {
      distance =
        (waterY + wave(out.x, out.z, f.time, dusk) * lift - eye.y) / ray.y;
      out.copy(eye).addScaledVector(ray, distance);
    }
    if (distance < 0.03 || distance > 21) return false;
    const terrain = dusk ? coastline : bank;
    return terrain(out.x, -out.z) < out.y;
  }
  return (cam: PerspectiveCamera, f: Frame) => {
    const press = newPress(f, seen);
    const u = f.mouse?.x ?? f.pointerX,
      v = f.mouse?.y ?? f.pointerY;
    const dt = f.time - last;
    const continuous = dt > 0 && dt < 0.104 && Math.abs(f.p - place) < 0.023;
    const active = f.cursor && f.mouse !== null && !f.still;
    const x = previousX,
      y = previousY;
    previousX = u;
    previousY = v;
    last = active ? f.time : -1;
    place = f.p;
    if (press) {
      seen = f.press!;
      if (!project(cam, f, f.hitX ?? 0, f.hitY ?? 0, to)) return;
      ripple(
        to.x,
        to.z,
        f.time,
        Math.min(1.42, 0.59 + to.distanceTo(cam.position) * 0.115),
      );
      f.sound?.("drop", f.hitX ?? 0);
      return;
    }
    // Project both ends with the SAME eye and swell. Camera movement,
    // a passing wave or the tail of the eased cursor can't draw a stroke.
    if (!continuous || !active || (x === u && y === v)) return;
    if (!project(cam, f, x, y, from) || !project(cam, f, u, v, to)) return;
    if (from.distanceToSquared(to) > 3.24) return;
    stroke(from.x, from.z, to.x, to.z, dt);
  };
}
