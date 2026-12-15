import {
  Color,
  Matrix4,
  Vector3,
  type Scene,
  type PerspectiveCamera,
} from "three";
import { approachTime, introFlight } from "./intro-flight";
import { firstArrival, butterflyVisit } from "./butterfly-visit";
import type { Roost } from "./roosts";
import { clamp, mix, smooth } from "../lib/math";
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
  [1.276, 1.561, -6.11, 0.166],
  [-1.29, 0.927, -11.27, 0.156],
  [-0.761, 1.689, -18.54, 0.192],
  [1.357, 2.145, -29.12, 0.163],
  [-0.828, 0.337, -37.924, 0.193],
];

const sortie = 2.432;
// Take off along the original heading, loop clear of the hand and
// approach the same contact point facing forward. Return the wing effort.
function circle(
  position: Vector3,
  forward: Vector3,
  age: number,
  sign: number,
) {
  const u = clamp(age / sortie);
  const a = 2 * Math.PI * smooth(0, 1, u + 0.476 * u * (1 - u));
  const sin = Math.sin(a),
    cos = Math.cos(a);
  forward.normalize();
  const { x, z } = forward;
  const air = smooth(0, 0.224, age) * (1 - smooth(sortie - 0.344, sortie, age));
  position.x += 0.229 * (sin * x - sign * (1 - cos) * z);
  position.z += 0.229 * (sin * z + sign * (1 - cos) * x);
  position.y += 0.126 * air + (0.341 + 0.081 * sin) * Math.sin(0.5 * a);
  forward.set(cos * x - sign * sin * z, 0, cos * z + sign * sin * x);
  return air;
}

export function butterflies(
  scene: Scene,
  res: Pick<Resources, "get">,
  camera: PerspectiveCamera,
  env: Environment,
  flowers: Vector3[],
  roosts: Roost[] = [],
) {
  const visits = flowers.map((point, id) => {
    const leaf = roosts.find((site) => site.flower === point);
    return {
      point,
      span: leaf && id === 0 ? 0.194 : 0.154,
      amber: id !== 0,
      side: leaf && point.x * leaf.p.x < 0 ? 0 : Math.sign(point.x),
      path: butterflyVisit(env, point, id, leaf),
    };
  });
  for (const leaf of roosts) {
    if (leaf.flower) continue;
    visits.push({
      point: leaf.p,
      span: 0.186,
      side: Math.sign(leaf.p.x),
      amber: false,
      path: butterflyVisit(env, leaf.p, visits.length, leaf),
    });
  }
  const fliers = ranges.map(([x, y, z, span], i) => ({
    point: new Vector3(x, y, z),
    span,
    side: Math.sign(x),
    amber: [2, 6].includes(i),
    path: undefined,
  }));
  const swarm = [...fliers, ...visits].map((fly) => ({
    ...fly,
    startled: -Infinity,
    escape: 1,
    armed: true,
    fromRest: false,
    delay: 0,
  }));
  const { wings, bodies, individual } = morphos(res, env, swarm.length);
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
  const guideFlight = introFlight(camera);
  const visitor = swarm[fliers.length];
  let seen = 0;
  return (f: Frame) => {
    const t = f.time;
    const slim = 1 - smooth(0.589, 1.22, camera.aspect);
    const tap = newPress(f, seen);
    if (tap) seen = f.press!;
    let count = 0;
    const guide = f.still ? undefined : f.guide;
    const ageOfGuide = guide ? t - guide.time : Infinity;
    const arriving = ageOfGuide < approachTime;
    for (const [i, fly] of swarm.entries()) {
      const {
        point: { x, y, z },
        span,
        path,
      } = fly;
      if (fly === visitor && arriving) continue;
      const distance = camera.position.z - z;
      if (distance < -1.54 || distance > 23) continue;
      const width = span * (1 - smooth(17, 23, distance));
      if (width < 0.0001) continue;
      const side = fly.side;
      const phase =
        t * (1.022 + 0.152 * (i % 4)) + i * 3.745 + (i === 0 ? 2.459 : 0.37);
      const theta = phase + 0.193 * Math.sin(phase * 1.54);
      const arc = 2.24 * theta + 0.41 * i;
      const rise = phase * 1.846 + i * 0.837;
      const height = phase * 3.472;
      const sense = i % 2 ? 1 : -1;
      const dy = 0.301 * Math.cos(rise) + 0.193 * Math.cos(height);
      up.set(0, 1, 0);
      const paused = fly.fromRest ? clamp(t - fly.startled, 0, sortie) : 0;
      const now =
        fly === visitor && guide ? ageOfGuide - approachTime + firstArrival : t;
      const visit = path?.(now - fly.delay - paused, position, forward, up);
      if (!visit) {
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
      const land = visit?.rest ?? 0;
      const pass =
        (1 - land) *
        (1 - smooth(0.374, 1.627, Math.abs(camera.position.z - position.z)));

      if (distance < 6.36 && !f.still) {
        const radius = clamp(0.19 / Math.max(0.5, distance), 0.054, 0.129);
        const near = interest(camera, f, position, radius * 1.37);
        const pressed =
          tap && interest(camera, f, position, radius, true) > 0.08;
        // A bird passing within a wingspan has the same effect as a
        // hand. Leave the guide free to complete its first landing.
        const gust = env.downwash.value;
        const startledByBird =
          gust.w > 0.32 &&
          (fly !== visitor || ageOfGuide > approachTime + 3) &&
          screen.set(gust.x, gust.y, gust.z).distanceToSquared(position) < 1.53;
        if (near < 0.1) fly.armed = true;
        if (
          (pressed || startledByBird || (fly.armed && near > 0.58)) &&
          t - fly.startled > 2.91
        ) {
          const hand = pressed ? (f.hitX ?? 0) : f.pointerX;
          const away = startledByBird
            ? position.x - gust.x
            : screen.copy(position).project(camera).x - hand;
          fly.escape = Math.abs(away) > 0.018 ? Math.sign(away) : -Math.sign(x);
          fly.fromRest = land === 1;
          fly.delay += paused;
          if (fly.fromRest && forward.z > 0) fly.escape *= -1;
          fly.startled = t;
          fly.armed = false;
        }
      }
      const age = t - fly.startled;
      const loop = fly.fromRest && age < sortie;
      const flight = loop
        ? circle(position, forward, age, fly.escape)
        : smooth(0, 0.389, age) * (1 - smooth(0.533, 2.272, age));
      const seated = land * (1 - flight);
      if (loop) {
        up.x *= 1 - flight;
        up.z *= 1 - flight;
        up.normalize();
      }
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
      const shut = visit?.fold ?? lift;
      // R and G carry stroke angle and angular speed to all four lobes.
      stroke.setRGB(
        mix(lift, shut, seated),
        flutter * Math.cos(beat),
        +fly.amber,
      );
      if (!loop) {
        position.x += 0.289 * flight * fly.escape;
        position.y += 0.405 * flight;
        position.z -= 0.21 * flight;
      }
      // A crossing flight between opposite banks stays low as the
      // walker passes. A sideways nudge there can push it into the lens.
      position.x += side * (0.579 + 0.374 * slim) * pass;
      position.y +=
        (side ? 0.586 : -0.886 * (visit?.rise ?? 0)) * pass -
        0.012 * flutter * Math.cos(beat);

      // Keep six feet on the leaf even when its midrib slopes or sways.
      position.addScaledVector(up, 0.069 * width * seated);
      const pitch = loop
        ? 0.541 - 0.327 * smooth(0.414, 1.951, age)
        : 0.386 + 0.698 * dy + 0.433 * flight;
      const slope = -(forward.x * up.x + forward.z * up.z) / up.y;
      forward
        .setY(mix(forward.length() * Math.tan(pitch), slope, seated))
        .normalize();
      right.crossVectors(forward, up).normalize();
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
      individual.setX(count, fly === visitor ? 0 : (i * 0.618034 + 0.214) % 1);
      bodies.setMatrixAt(count++, pose);
    }
    if (visitor && guide && arriving && ageOfGuide >= 0) {
      guideFlight(ageOfGuide, guide, visitor.point, visitor.span, pose, stroke);
      wings.setMatrixAt(count, pose);
      wings.setColorAt(count, stroke);
      individual.setX(count, 0);
      bodies.setMatrixAt(count++, pose);
    }
    individual.needsUpdate = true;
    wings.count = bodies.count = count;
    wings.instanceMatrix.needsUpdate = bodies.instanceMatrix.needsUpdate = true;
    if (wings.instanceColor) wings.instanceColor.needsUpdate = true;
  };
}
