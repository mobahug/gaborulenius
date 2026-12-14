import { Vector3 } from "three";
import { clamp } from "../lib/math";

interface Neighbour {
  pos: Vector3;
  dir: Vector3;
  impulse: Vector3;
}

// Every pair has one separation and one distance weight. Add both votes
// before integrating anyone, in the same order as a per-fish summation.
export function schoolForces(
  fish: Neighbour[],
  range2: number,
  size: number,
  alignment: number,
) {
  const separation2 = size * size * 4.41;
  const delta = new Vector3();
  const votes = fish.map(() => ({
    center: new Vector3(),
    course: new Vector3(),
    total: 0,
  }));
  return () => {
    for (let i = 0; i < fish.length; i++) {
      const a = fish[i],
        av = votes[i];
      for (let j = i + 1; j < fish.length; j++) {
        const b = fish[j];
        const d = a.pos.distanceToSquared(b.pos);
        if (d > range2) continue;
        if (d < separation2) {
          const strength =
            Math.min(7, 0.85 / (d + 0.001)) * (1 - d / separation2);
          delta.subVectors(a.pos, b.pos).multiplyScalar(strength);
          a.impulse.add(delta);
          b.impulse.sub(delta);
        }
        const weight = 1 - d / range2,
          bv = votes[j];
        av.total += weight;
        bv.total += weight;
        av.center.addScaledVector(b.pos, weight);
        bv.center.addScaledVector(a.pos, weight);
        av.course.addScaledVector(b.dir, weight);
        bv.course.addScaledVector(a.dir, weight);
      }
      // This fish has now met everyone, so its scratch space can be reset.
      if (av.total > 0.001) {
        a.impulse.addScaledVector(
          av.center.divideScalar(av.total).sub(a.pos),
          0.146,
        );
        a.impulse.addScaledVector(av.course.divideScalar(av.total), alignment);
      }
      av.center.set(0, 0, 0);
      av.course.set(0, 0, 0);
      av.total = 0;
    }
  };
}

// A body turns about the vertical while its swim bladder stabilises
// pitch. Separating the two axes prevents fish from standing on their
// noses when the flock turns around, especially at the camera.
export function steerFish(
  direction: Vector3,
  force: Vector3,
  dt: number,
  reef: boolean,
  alarm: number,
) {
  const length = Math.hypot(direction.x, direction.z);
  const x = length > 1e-6 ? direction.x / length : 0,
    z = length > 1e-6 ? direction.z / length : 1;
  const across = z * force.x - x * force.z;
  const braking = Math.max(0, -x * force.x - z * force.z);
  const speed = reef ? 2.36 : 1.49;
  const maxTurn = (reef ? 4.71 : 3.88) + 1.4 * alarm;
  const turn = clamp(
    speed * (across + braking * Math.tanh(2.42 * across) * 0.621),
    -maxTurn,
    maxTurn,
  );
  const angle = turn * dt;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const limit = (reef ? 0.537 : 0.364) + 0.171 * alarm;
  const y = clamp(
    direction.y + dt * (speed * force.y - 1.955 * direction.y),
    -limit,
    limit,
  );
  const horizontal = Math.sqrt(1 - y * y);
  direction.set((x * c + z * s) * horizontal, y, (z * c - x * s) * horizontal);
  return turn / maxTurn;
}
