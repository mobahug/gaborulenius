import { birdBlink } from "./eyes";
import {
  Group,
  Mesh,
  type PerspectiveCamera,
  type Scene,
  Vector3,
} from "three";
import { mix, smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
import { animalMaterial } from "./animal-material";
import { birdGaze } from "./perched-response";
import { handrail } from "./bridge";
import { flightFeathers, wingSurface } from "./flight-feathers";
import type { Environment, Update } from "./core";
import { approach, interest, newPress } from "./observe";
import type { Resources } from "./resources";

// Keep the toe contact exactly on the same catenary as the rope. A
// launch crosses the deck in a shallow arc, then brakes at the far handrail.
export function perchFlight(start: Vector3, end: Vector3, lift: number) {
  const to = new Vector3().subVectors(end, start);
  const height = Math.hypot(to.x, to.z);
  const bearing = Math.atan2(to.x, to.z);
  return (u: number, position: Vector3) => {
    const a = 4 * u * (1 - u),
      rise = lift + 0.413 * (1 - u);
    position.copy(start).addScaledVector(to, u);
    position.y += a * rise;
    return {
      pitch: Math.atan2(to.y + 4 * (1 - 2 * u) * rise - 0.413 * a, height),
      bearing,
    };
  };
}

export function conures(
  scene: Scene,
  res: Pick<Resources, "load">,
  env: Environment,
  camera: PerspectiveCamera,
): Update {
  const wings = flightFeathers();
  let update: Update | undefined;
  res.load("conure", (skin) => {
    const birds = [0.286, 0.258].map((size, i) => {
      const group = new Group(),
        body = new Mesh(skin.geometry, animalMaterial(skin, "conure", env));
      const feathers = new Mesh(wings, wingSurface(env));
      group.add(body, feathers);
      group.scale.setScalar(size);
      scene.add(group);
      const along = [6.278 + 0.568 * i, 11.86 - 0.713 * i];
      const points = [handrail(-1, along[0]), handrail(1, along[1])];
      for (const point of points) point.y += 0.036 + 0.348 * size;
      const arcs = [
        perchFlight(points[0], points[1], 0.643 - 0.127 * i),
        perchFlight(points[1], points[0], 1.643 + 0.159 * i),
      ];
      group.position.copy(points[0]);
      return {
        group,
        body,
        feathers,
        arcs,
        along,
        phase: i * 4.183,
        duration: 1.381 - 0.123 * i,
        aware: 0,
      };
    });
    let home = 0,
      leave = -1,
      rest = 0,
      bond = 0,
      seen = 0,
      last = 0;
    const direction = new Vector3();
    update = (f: Frame) => {
      const dt = f.time - last;
      last = f.time;
      if (leave >= 0 && f.time > leave + 2.146) {
        home = 1 - home;
        rest = f.time;
        leave = -1;
      }
      const touch = newPress(f, seen);
      seen = f.press ?? 0;
      const slim = 1 - smooth(0.61, 1.14, camera.aspect);
      let launch = false,
        pan = 0;
      for (const bird of birds) {
        const position = bird.group.position;
        const range = camera.position.z - position.z;
        const hover = interest(camera, f, position, 0.163);
        bird.aware = approach(bird.aware, hover, dt, 5.1);
        if (leave >= 0 || range < 0.1 || range > 10.9 || f.still) continue;
        const pressed =
          touch && interest(camera, f, position, 0.16, true) > 0.11;
        const close = range < 2.186 + slim * 1.47;
        const approached =
          f.time - rest > 1.18 && (close || bird.aware > 0.711);
        const restless = f.time - rest > 12.16 && range < 6.57;
        if (pressed || approached || restless) {
          launch = true;
          pan = direction.copy(position).project(camera).x;
        }
      }
      if (launch) {
        leave = f.time;
        bond = smooth(2.9, 5.3, f.time - rest);
        f.sound?.("takeoff", Math.min(1, Math.max(-1, pan)));
      }
      birds.forEach(
        ({ group, arcs, along, body, feathers, phase, duration, aware }, i) => {
          const local = leave < 0 ? -1 : f.time - leave - i * 0.253;
          const u = Math.min(1, Math.max(0, (local - 0.134) / duration));
          const elapsed = local - 0.134;
          const spread =
            smooth(0.008, 0.196, local) *
            (1 - smooth(duration + 0.062, duration + 0.243, local));
          const fly =
            smooth(0.036, 0.278, local) *
            (1 - smooth(duration - 0.135, duration + 0.152, local));
          const crouch =
            smooth(0, 0.084, local) * (1 - smooth(0.084, 0.153, local));
          const { pitch, bearing } = arcs[home](u, group.position);
          group.position.y -= crouch * 0.031;
          // Once settled the pair sidles together along the rope. They take
          // turns to preen each other until something catches their eye.
          const age = leave < 0 ? f.time - rest : 0;
          const partner = birds[1 - i];
          const gap = partner.along[home] - along[home];
          const together =
            leave < 0
              ? smooth(2.9, 5.3, age)
              : bond * (1 - smooth(0, 0.35, f.time - leave));
          const sidle = 0.27 * gap * together;
          const side = home ? 1 : -1;
          group.position
            .add(handrail(side, along[home] + sidle))
            .sub(handrail(side, along[home]));
          const turn = Math.sin(0.71 * age - 3.8) * (i ? -1 : 1);
          const preen =
            smooth(5.3, 6.1, age) *
            smooth(0.18, 0.52, turn) *
            (1 - Math.max(aware, partner.aware));
          const nibble = preen * Math.sin(f.time * 11.3 + phase);
          const distance = camera.position.z - group.position.z;
          group.visible = distance > -0.51;
          const t = f.time + phase;
          const facing = (home ? -1 : 1) * (1.353 + i * 0.15);
          const yaw = mix(facing, bearing, smooth(0, 0.271, local));
          // Turn back in towards the rope after the feet make contact.
          const landed = smooth(duration + 0.132, duration + 0.536, local);
          const wrap = home ? 0 : Math.PI * 2;
          group.rotation.set(
            -0.65 * pitch * fly,
            mix(yaw, -facing + wrap, landed) + 0.074 * Math.sin(1.46 * t),
            0.217 * Math.sin(6.283 * u) * fly +
              0.014 * Math.sin(t * 2.7) -
              side * Math.sign(gap) * (0.055 * together + 0.13 * preen),
            "YXZ",
          );
          body.position.z = -0.143 * (1 - fly);
          body.rotation.x =
            0.718 * fly +
            0.063 * crouch +
            0.018 * Math.sin(t * 2.273) +
            0.09 * preen +
            0.028 * nibble;
          body.material.uniforms.beat.value = t;
          birdGaze(body.material.uniforms.gaze.value, t * 1.235, phase, aware);
          body.material.uniforms.blink.value = birdBlink(f.time, phase, local);
          body.material.uniforms.attention.value =
            -Math.sign(group.position.x) *
            (aware - Math.sign(gap) * preen) *
            (1 - fly);
          body.material.uniforms.flight.value = fly;
          feathers.visible = spread > 0.019;
          const uniform = feathers.material.uniforms;
          uniform.spread.value = spread;
          uniform.stroke.value = elapsed * (33.46 + i * 3.97) + 1.55;
          uniform.drive.value =
            1 - 0.897 * smooth(0.163, 0.426, u) * (1 - smooth(0.596, 0.827, u));
          group.position.y +=
            fly * 0.022 * Math.cos(uniform.stroke.value - 0.9);
        },
      );
    };
  });
  return (f) => update?.(f);
}
