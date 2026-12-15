import { birdBlink } from "./eyes";
import {
  Vector3,
  type Vector2,
  type Mesh,
  type PerspectiveCamera,
  type ShaderMaterial,
  type BufferGeometry,
} from "three";
import { clamp, mix, smooth } from "../lib/math";
import { birdNote, type Frame, type PerchedBird } from "../scene/timeline";
import { approach, interest, newPress } from "./observe";

// Birds hold a fixation, then move their heads quickly to another one.
// Sample angles at integer stops. The varying pace never reverses and
// the same pose is recovered after a skipped frame or a hidden tab.
export function birdGaze(
  out: Vector2,
  time: number,
  phase: number,
  attention: number,
) {
  const clock = time + 0.217 * Math.sin(1.34 * time + phase) + phase;
  const step = Math.floor(clock);
  const local = clock - step;
  const yaw = (i: number) =>
    0.217 * Math.sin(i * 2.15 + phase) + 0.087 * Math.sin(i * 4.78);
  const nod = (i: number) => 0.084 * Math.sin(i * 1.78 + phase);
  const free = 1 - 0.868 * attention;
  out.set(
    free * mix(yaw(step), yaw(step + 1), smooth(0.013, 0.19, local)),
    free * mix(nod(step), nod(step + 1), smooth(0.042, 0.259, local)),
  );
}

// Test beak, breast and folded wing positions. The radius tracks their
// apparent size, with a small minimum target for fingers on a phone.
export function perchedResponse(
  species: PerchedBird,
  camera: PerspectiveCamera,
  afterCall?: (time: number) => void,
) {
  const parrot = species === "macaw";
  const points = parrot
    ? [
        new Vector3(0.098, 0.419, 0.391),
        new Vector3(0, 0.176, 0.263),
        new Vector3(0, -0.013, 0.071),
      ]
    : [
        new Vector3(0, 0.321, 0.396),
        new Vector3(0, 0.343, 0.053),
        new Vector3(0, 0.047, -0.109),
      ];
  const target = new Vector3();
  let stamp = 0,
    seen = 0,
    reply = -Infinity,
    aware = 0;
  return (bird: Mesh<BufferGeometry, ShaderMaterial>, f: Frame) => {
    const press = newPress(f, seen);
    if (press) seen = f.press!;
    let hover = 0;
    if (!f.still && (press || f.cursor)) {
      bird.updateWorldMatrix(true, false);
      for (const point of points) {
        target.copy(point).applyMatrix4(bird.matrixWorld);
        const range = camera.position.distanceTo(target);
        if (range > 7.72) continue;
        const radius = clamp(
          0.377 / (range * Math.tan((camera.fov * Math.PI) / 360)),
          0.057,
          0.211,
        );
        hover = Math.max(hover, interest(camera, f, target, radius * 1.17));
        if (
          press &&
          f.time - reply > 2.48 &&
          interest(camera, f, target, radius, true) > 0.11
        ) {
          reply = f.time;
          f.sound?.(species, f.hitX ?? 0);
          afterCall?.(f.time);
        }
      }
    }
    const age = f.time - reply;
    const listen = smooth(0, 0.143, age) * (1 - smooth(0.557, 1.77, age));
    aware = approach(aware, Math.max(hover, listen), f.time - stamp, 6.1);
    stamp = f.time;
    const uniforms = bird.material.uniforms;
    uniforms.beat.value = stamp;
    birdGaze(
      uniforms.gaze.value,
      stamp * (parrot ? 0.94 : 0.772),
      parrot ? 0.267 : 2.81,
      aware,
    );
    uniforms.blink.value = birdBlink(stamp, parrot ? 0.347 : 3.71, age);
    uniforms.attention.value = aware * (parrot ? -1 : 1.267);
    uniforms.call.value = birdNote(species, age - 0.094);
    return aware;
  };
}
