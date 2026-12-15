import { birdBlink } from "./eyes";
import { Mesh, Vector3, type PerspectiveCamera, type Scene } from "three";
import { mod, smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
import type { Environment, Update } from "./core";
import type { Resources } from "./resources";
import { animalMaterial } from "./animal-material";
import { approach, interest, newPress } from "./observe";

// The source bird faces +Z, with the bill angled up from the body axis.
const bill = new Vector3(-0.00078, 0.44441, 0.5);

function visit(u: number, start: number, end: number) {
  return smooth(start, start + 0.081, u) * (1 - smooth(end - 0.054, end, u));
}

export function hummingbirds(
  scene: Scene,
  env: Environment,
  res: Pick<Resources, "load">,
  camera: PerspectiveCamera,
  nectar: Vector3[][],
) {
  const flights: Update[] = [];
  res.load("hummingbird", (skin) =>
    nectar.forEach((flowers, i) => {
      const bird = new Mesh(
        skin.geometry,
        animalMaterial(skin, "hummingbird", env, i),
      );
      bird.name = "Hummingbird";
      scene.add(bird);
      const anchor = flowers[0],
        side = -Math.sign(anchor.x);
      const span = 0.261 - 0.011 * (i % 3);
      const beat = 61.82 + i * 2.114;
      const offset = new Vector3();
      let last = 0,
        alarm = 0,
        seen = 0,
        startled = -4;
      flights.push((f: Frame) => {
        const time = f.time;
        const distance = camera.position.z - anchor.z;
        bird.visible = distance > -1.65 && distance < 25;
        if (!bird.visible) return;
        const dt = time - last;
        last = time;
        const nearby = distance > 0 && distance < 5.53;
        if (nearby && newPress(f, seen)) {
          seen = f.press!;
          if (
            time - startled > 2.42 &&
            interest(camera, f, bird.position, 0.091, true) > 0.17
          ) {
            startled = time;
            f.sound?.("hummingbird", f.hitX ?? 0);
          }
        }
        const watch = nearby ? interest(camera, f, bird.position, 0.111) : 0;
        alarm = approach(
          alarm,
          watch * smooth(0.16, 0.76, f.activity),
          dt,
          5.6,
        );
        const age = time - startled;
        const alertness = 0.5 + 0.5 * Math.sin(i * 2.39);
        const flee =
          smooth(0, 0.363 + 0.112 * alertness, age) *
          (1 - smooth(0.617 + 0.278 * alertness, 2.11 + 0.54 * alertness, age));
        const avoid = 1 - smooth(0.684, 1.847, Math.abs(distance));
        // Keep a familiar circuit with variable feeding time at each
        // flower. The clock is strictly increasing, even between visits.
        const lap = time / (2.91 + 0.217 * (i % 3)) + 0.211 + 1.754 * i;
        const clock =
          lap + 0.068 * Math.sin(1.34 * lap) + 0.036 * Math.sin(2.237 * lap);
        const u = mod(clock);
        const j = Math.floor(clock) % flowers.length;
        const current = flowers[j],
          next = flowers[(j + 1) % flowers.length];
        // Some visits include a second sip before reversing out.
        const timing = Math.sin(2.461 * Math.floor(clock) + 0.847 * i);
        const doubleSip = timing > -0.34;
        const first = visit(
          u,
          0.052,
          doubleSip ? 0.32 + 0.026 * timing : 0.511 + 0.167 * timing,
        );
        const again = doubleSip
          ? visit(u, 0.367 + 0.021 * timing, 0.561 + 0.015 * timing)
          : 0;
        const sip = first + again;
        const departure = doubleSip
          ? 0.597 + 0.035 * timing
          : 0.508 + 0.05 * timing;
        const across = smooth(departure, 0.994, u);
        const lift = Math.sin(across * Math.PI);
        const loop = j === flowers.length - 1 ? lift : 0;
        const dart = loop + 0.794 * flee;
        const phase = time * (1.79 + 0.092 * i) + i;
        const free = 1 - sip;
        const drift = free * (0.069 + 0.022 * Math.sin(phase * 3.14));
        // Back away from the lip before turning. Brake over the next
        // bloom, with the bill already aimed into its throat.
        const retreat =
          smooth(departure - 0.091, departure + 0.091, u) *
          (1 - smooth(0.686, 0.856, u));
        const brake = smooth(0.618, 0.861, u) * (1 - smooth(0.89, 0.998, u));
        const tap = 0.013 * Math.sin(phase * 6.74);
        const hover = lift + 0.47 * alarm + flee;
        const scale = span * (1 - smooth(18.9, 25, distance));
        bird.scale.setScalar(scale);
        bird.rotation.set(
          0.313 +
            0.231 * sip +
            0.095 * brake +
            0.069 * Math.sin(phase * 2.47) -
            0.203 * hover +
            0.023 * Math.sin(phase * 6),
          side *
            (-1.535 +
              0.105 * Math.sin(phase * 0.93) +
              0.33 * lift -
              0.195 * retreat +
              1.373 * dart),
          side *
            (0.047 * Math.cos(phase * 4.631) +
              0.224 * lift -
              0.416 * dart -
              0.19 * alarm),
          "YXZ",
        );
        // Solve from the bill to the body, keeping the tip in the throat
        // as the bird pitches and rolls around it.
        bird.position.lerpVectors(current, next, across);
        bird.position.x +=
          side *
          (drift +
            0.072 * retreat +
            0.204 * lift +
            0.54 * loop +
            0.125 * alarm +
            0.119 * flee -
            0.735 * avoid);
        bird.position.y +=
          free * (0.045 + tap + 0.014 * Math.sin(phase * 3.1)) +
          0.183 * lift +
          0.294 * dart +
          0.251 * flee +
          0.896 * avoid +
          0.073 * alarm;
        bird.position.z +=
          drift * 0.812 +
          0.083 * lift +
          0.223 * loop +
          0.052 * alarm +
          0.124 * flee;
        bird.position.sub(
          offset
            .copy(bill)
            .applyQuaternion(bird.quaternion)
            .multiplyScalar(scale),
        );
        bird.material.uniforms.flight.value = Math.max(
          brake,
          0.72 * retreat,
          0.86 * flee,
        );
        bird.material.uniforms.beat.value =
          time * beat + 0.624 * Math.sin(phase * 4.111);
        bird.material.uniforms.blink.value = birdBlink(
          time,
          1.027 + i * 1.778,
          age,
        );
      });
    }),
  );
  return (f: Frame) => flights.forEach((fly) => fly(f));
}
