import {
  Color,
  Matrix4,
  Vector3,
  type Scene,
  type PerspectiveCamera,
} from "three";
import { clamp, mix, mod, smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
import type { Environment } from "./core";
import { morphos } from "./morpho";
import { interest, newPress } from "./observe";
import type { Resources } from "./resources";

// Circling over clearings, railings and the shaded bank.
const ranges = [
  [-1.34, 3.126, 12.053, 0.218],
  [0.17, 4.23, 9.626, 0.196],
  [-0.736, 3.973, 8.52, 0.184],
  [0.641, 2.411, 3.798, 0.179],
  [-1.137, 1.443, -2.16, 0.183],
  [1.276, 1.561, -6.11, 0.166],
  [-1.29, 0.927, -11.27, 0.156],
  [0.768, 1.573, -15.777, 0.193],
  [-0.761, 1.689, -18.54, 0.192],
  [1.357, 2.145, -29.12, 0.163],
  [-1.33, 1.861, -29.84, 0.151],
  [-0.828, 0.337, -37.924, 0.193],
];

// A closed path with zero ground speed at the same petal each time.
// The tangent keeps its direction across the pause so the feet stay put.
function aroundFlower(
  position: Vector3,
  bearing: Vector3,
  bloom: Vector3,
  time: number,
  id: number,
) {
  const u = mod(time / (7.231 + 0.626 * (id % 3)) + 0.347 * id);
  const a = 2 * Math.PI * smooth(0.185, 1, u);
  const sin = Math.sin(a),
    cos = Math.cos(a);
  const side = Math.sign(bloom.x),
    rise = 0.5 * (1 - cos);
  const air = smooth(0.184, 0.276, u) * (1 - smooth(0.914, 1, u));
  position.copy(bloom);
  position.x += -0.732 * side * rise + 0.174 * sin;
  position.z += 0.61 * rise + 0.291 * side * sin;
  position.y +=
    0.096 * air + 0.41 * Math.sin(0.5 * a) + 0.173 * rise * Math.sin(2 * a);
  bearing.set(
    -0.366 * side * sin + 0.174 * cos,
    0,
    0.305 * sin + 0.291 * side * cos,
  );
  return 1 - air;
}

export function butterflies(
  scene: Scene,
  res: Pick<Resources, "get">,
  camera: PerspectiveCamera,
  env: Environment,
  flowers: Vector3[],
) {
  const starts = ranges.concat(flowers.map((b) => [b.x, b.y, b.z, 0.154]));
  const swarm = starts.map(([x, y, z, span], i) => ({
    x,
    y,
    z,
    span,
    flower: flowers[i - ranges.length],
    amber: [2, 4, 8, 10, 13].includes(i),
    startled: -Infinity,
    escape: 1,
    armed: true,
  }));
  const { wings, bodies } = morphos(res, env, swarm.length);
  scene.add(wings, bodies);
  const position = new Vector3(),
    right = new Vector3(),
    forward = new Vector3(),
    up = new Vector3();
  const pose = new Matrix4(),
    roll = new Matrix4();
  const stroke = new Color(),
    scale = new Vector3(),
    screen = new Vector3();
  let seen = 0;
  return (f: Frame) => {
    const t = f.time;
    const slim = 1 - smooth(0.589, 1.22, camera.aspect);
    const tap = newPress(f, seen);
    if (tap) seen = f.press!;
    let count = 0;
    for (const [i, fly] of swarm.entries()) {
      const { x, y, z, span, flower } = fly;
      const distance = camera.position.z - z;
      if (distance < -1.54 || distance > 23) continue;
      const width = span * (1 - smooth(17, 23, distance));
      if (width < 0.0001) continue;
      const side = Math.sign(x);
      const phase =
        t * (1.022 + 0.152 * (i % 4)) + i * 3.745 + (i === 0 ? 2.459 : 0.37);
      const theta = phase + 0.193 * Math.sin(phase * 1.54);
      const arc = 2.24 * theta + 0.41 * i;
      const rise = phase * 1.846 + i * 0.837;
      const height = phase * 3.472;
      const sense = i % 2 ? 1 : -1;
      const dy = 0.301 * Math.cos(rise) + 0.193 * Math.cos(height);
      let rest = 0;
      if (flower) rest = aroundFlower(position, forward, flower, t, i);
      else {
        const offset = slim * (i === 0 ? 0.621 : 0.326);
        position.set(
          x * (1 - offset) + 0.414 * Math.sin(theta) + 0.073 * Math.sin(arc),
          y + 0.161 * Math.sin(rise) + 0.056 * Math.sin(height),
          z + sense * (0.368 * Math.cos(theta) + 0.073 * Math.cos(arc)),
        );
        // A nonzero tangent lets each body turn without flipping on bends.
        forward.set(
          0.414 * Math.cos(theta) + 0.16352 * Math.cos(arc),
          0,
          sense * (-0.368 * Math.sin(theta) - 0.16352 * Math.sin(arc)),
        );
      }
      const pass =
        1 - smooth(0.374, 1.627, Math.abs(camera.position.z - position.z));
      const land = rest * (1 - pass);

      if (distance < 6.36 && !f.still) {
        const radius = clamp(0.19 / Math.max(0.5, distance), 0.054, 0.129);
        const near = interest(camera, f, position, radius * 1.37);
        const pressed =
          tap && interest(camera, f, position, radius, true) > 0.08;
        if (near < 0.1) fly.armed = true;
        if (
          (pressed || (fly.armed && near > 0.58)) &&
          t - fly.startled > 2.91
        ) {
          const visitor = pressed ? (f.hitX ?? 0) : f.pointerX;
          const sideOfHand = screen.copy(position).project(camera).x - visitor;
          fly.escape =
            Math.abs(sideOfHand) > 0.018 ? Math.sign(sideOfHand) : -side;
          fly.startled = t;
          fly.armed = false;
        }
      }
      const age = t - fly.startled;
      const flight = smooth(0, 0.389, age) * (1 - smooth(0.533, 2.272, age));
      const seated = land * (1 - flight);
      const beat =
        t * (26.73 + 1.754 * (i % 5)) +
        2.37 * Math.sin(t * 1.573 + i) +
        i +
        1.13 * flight;
      const glide = smooth(
        0.571,
        0.954,
        Math.sin(2.74 * phase + i) + 0.218 * Math.sin(5.43 * phase),
      );
      const flutter = (1 - 0.917 * glide * (1 - flight)) * (1 - seated);
      const lift =
        0.327 + flutter * (0.956 * Math.sin(beat) - 0.104 * Math.cos(2 * beat));
      const shut =
        1.293 +
        0.128 * Math.cos(phase * 1.597) -
        0.4 * smooth(0.774, 1, Math.cos(phase * 3.46));
      // R and G carry stroke angle and angular speed to all four lobes.
      stroke.setRGB(
        mix(lift, shut, seated),
        flutter * Math.cos(beat),
        +fly.amber,
      );
      position.x +=
        0.289 * flight * fly.escape + side * (0.579 + 0.374 * slim) * pass;
      position.y +=
        0.405 * flight +
        0.586 * pass +
        // Feet extend just under seven percent of the wing span below the body.
        0.069 * width * seated -
        0.012 * flutter * Math.cos(beat);
      position.z -= 0.21 * flight;

      const pitch = mix(0.386 + 0.698 * dy + 0.433 * flight, 0.012, seated);
      forward.setY(forward.length() * Math.tan(pitch)).normalize();
      right.set(-forward.z, 0, forward.x).normalize();
      up.crossVectors(right, forward);
      const bank =
        (0.656 * Math.sin(1.38 * theta) +
          0.343 * Math.sin(phase * 2.519) +
          0.475 * flight * fly.escape +
          0.129 * sense) *
        (1 - seated);
      pose.makeBasis(right, forward, up).multiply(roll.makeRotationY(bank));
      pose.scale(scale.setScalar(width)).setPosition(position);
      wings.setMatrixAt(count, pose);
      wings.setColorAt(count, stroke);
      bodies.setMatrixAt(count++, pose);
    }
    wings.count = bodies.count = count;
    wings.instanceMatrix.needsUpdate = bodies.instanceMatrix.needsUpdate = true;
    if (wings.instanceColor) wings.instanceColor.needsUpdate = true;
  };
}
