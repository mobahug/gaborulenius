import {
  Object3D,
  type Vector3,
  type PerspectiveCamera,
  type Scene,
} from "three";
import { smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
import type { Environment } from "./core";
import { flockMesh, fly } from "./flock";
import { approach, interest } from "./observe";

// Macaws keep their mate at the wingtip. Two pairs circle over the
// lagoon, in front of the falls.
function route(pair: number, time: number, wide: number, out: Vector3) {
  const a = time * 0.437 + pair * 2.63;
  return out.set(
    0.4 + (5.7 - 0.8 * pair + wide) * Math.sin(a),
    0.85 + 1.2 * pair + 0.62 * Math.sin(2 * a + pair),
    -50.2 + (5.7 + wide) * Math.cos(a),
  );
}

export function macaws(
  scene: Scene,
  env: Environment,
  camera: PerspectiveCamera,
) {
  const flock = flockMesh(scene, env, 4, "macaw");
  const bird = new Object3D();
  const lift = [0, 0];
  let last = 0;
  // The mate trails by a wingbeat, further out on the turn and lower.
  function place(i: number, time: number, out: Vector3) {
    const mate = i % 2;
    const wide = mate * (1.29 + 0.13 * Math.sin(time * 0.71 + i));
    route(i >> 1, time - 0.171 * mate, wide, out);
    out.y += mate * (0.17 * Math.sin(time * 0.93 + i) - 0.21);
    return out;
  }
  return (f: Frame) => {
    const dt = f.time - last;
    last = f.time;
    for (let i = 0; i < flock.count; i++) {
      const pair = i >> 1;
      const climb = fly(bird, (time, out) => place(i, time, out), f.time);
      // Both birds climb together when a hand comes near the first.
      if (i % 2 === 0)
        lift[pair] = approach(
          lift[pair],
          interest(camera, f, bird.position, 0.15),
          dt,
          2.4,
        );
      bird.position.y += 0.9 * lift[pair];
      bird.scale.setScalar(1.16 - 0.07 * (i % 2));
      // Short glides break up the beats, longer on the way down.
      const rest = smooth(0.35, 0.8, Math.sin(f.time * 0.83 + 1.7 * i));
      flock.put(
        i,
        bird,
        0.36 +
          0.64 * smooth(-0.16, 0.1, climb) -
          0.34 * rest +
          0.4 * lift[pair],
      );
    }
    flock.commit();
  };
}
