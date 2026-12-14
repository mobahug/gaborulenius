import { PerspectiveCamera, Vector3 } from "three";
import { smooth } from "../lib/math";
import { type Frame } from "../scene/timeline";
const here = new Vector3();
// The same event can be seen by both worlds at the surface. Avoid replaying an
// old press when a habitat comes into view several seconds later.
export function newPress(f: Frame, seen: number, marine = false) {
  return (
    !f.still &&
    Boolean(f.wetPress) === marine &&
    !!f.press &&
    f.press !== seen &&
    f.time - (f.pressTime ?? -1) < 0.25
  );
}
export function aim(
  dir: Vector3,
  camera: PerspectiveCamera,
  f: Frame,
  pressed = false,
) {
  const u = pressed ? (f.hitX ?? 0) : f.pointerX,
    v = pressed ? (f.hitY ?? 0) : f.pointerY;
  return sightline(dir, camera, u, v);
}
export function sightline(
  dir: Vector3,
  camera: PerspectiveCamera,
  u: number,
  v: number,
) {
  return dir.set(u, -v, 0.5).unproject(camera).sub(camera.position).normalize();
}
// Distance in units of screen height. A bird should be interested in a
// hand near its perch, not in every movement elsewhere on the page.
export function interest(
  cam: PerspectiveCamera,
  f: Frame,
  world: Vector3,
  radius = 0.253,
  pressed = false,
) {
  if (f.still || (!pressed && !f.cursor)) return 0;
  here.copy(world).project(cam);
  if (here.z > 1 || here.z < -1) return 0;
  const x = pressed ? (f.hitX ?? 0) : f.pointerX;
  const y = pressed ? (f.hitY ?? 0) : f.pointerY;
  const d = 0.5 * Math.hypot((here.x - x) * cam.aspect, here.y + y);
  return 1 - smooth(radius * 0.147, radius, d);
}
export function approach(
  initial: number,
  target: number,
  dt: number,
  rate = 4,
) {
  return (
    initial +
    (target - initial) *
      (1 - Math.exp(-Math.max(0, Math.min(dt, 0.064)) * rate))
  );
}
