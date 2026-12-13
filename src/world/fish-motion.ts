import type { Vector3 } from "three";
import { clamp } from "../lib/math";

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
