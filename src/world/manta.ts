import { Group, Mesh, Scene, type PerspectiveCamera } from "three";
import { clamp, smooth, spline } from "../lib/math";
import { type Frame } from "../scene/timeline";
import { type Environment } from "./core";
import { mantaShape } from "./manta-shape";
import { approach, interest } from "./observe";
import type { Swimmers } from "./avoidance";
import type { Responses } from "./rig";
import { rayWings } from "./ray-wings";
import { mantaSkin } from "./manta-skin";
import { swimmerLayer } from "./reef-light";

const route = spline([
  [3.8, -19, -13.26, -53.46, 0.92, -0.24],
  [4.23, -10.65, -12.53, -47.59, 0.861, 0.275],
  [4.48, -3.535, -12.734, -43.392, 0.663, 0.595],
  [4.61, -0.912, -15.861, -42.585, 0.244, 0.218],
  [4.716, 0.079, -17.626, -43.053, 0.38, -0.274],
  [4.809, 2.041, -19.805, -44.334, 0.978, -0.716],
  [4.936, 8.152, -16.326, -44.478, 1.658, -0.26],
  [5.21, 17.425, -13.1, -43, 1.932, 0.031],
]);
export function manta(
  scene: Scene,
  env: Environment,
  camera: PerspectiveCamera,
  swimmers: Swimmers,
  responses: Responses,
) {
  const rig = new Group();
  rig.name = "Manta";
  const fins = rayWings(rig, swimmers);
  const mat = mantaSkin(env, fins);
  const { uniforms } = mat;
  const skin = new Mesh(mantaShape(), mat);
  skin.frustumCulled = false;
  skin.layers.enable(swimmerLayer);
  rig.add(skin);
  scene.add(rig);
  let stamp = 0,
    turn = 0,
    start = -Infinity,
    direction = 0;
  responses.set(rig, (f) => {
    if (f.time - start < 4.88) return;
    start = f.time;
    const screen = rig.position.clone().project(camera);
    direction = (f.hitX ?? 0) > screen.x ? -1 : 1;
  });
  return (f: Frame) => {
    const { p, time } = f;
    rig.visible = p > 3.32 && p < 5.53;
    if (!rig.visible) return;
    const [x, y, z, heading, tilt] = route(p);
    const age = time - start;
    const impulse = smooth(0, 0.761, age) * (1 - smooth(0.974, 3.98, age));
    const bank = smooth(0.154, 1.255, age) * (1 - smooth(1.38, 4.87, age));
    const phase =
      time * 1.643 + 0.286 * Math.sin(time * 0.59) + 0.693 * impulse + 4.05;
    const narrow = 1 - smooth(0.56, 1.31, camera.aspect);
    // Hold the roll over the camera a moment longer in portrait.
    const overhead = narrow * smooth(4.542, 4.76, p);
    rig.position.set(
      x + 0.357 * Math.cos(time * 0.467) - 1.064 * overhead,
      y + 0.312 * Math.sin(time * 0.354) - 0.092 * Math.sin(phase - 1.37),
      z + 0.413 * Math.sin(time * 0.371) - narrow * 1.36,
    );
    turn = approach(
      turn,
      interest(camera, f, rig.position, 0.313),
      time - stamp,
      1.98,
    );
    stamp = time;
    const steer = direction * bank - 0.62 * turn;
    rig.position.y += 0.388 * impulse;
    rig.position.x += 0.424 * bank * direction;
    rig.scale.setScalar(3.045 - 0.422 * narrow);
    rig.rotation.set(
      0.388 -
        0.524 * smooth(4.527, 4.732, p) +
        0.048 * Math.sin(phase - 0.81) -
        turn * 0.095 -
        0.139 * impulse,
      heading + 0.139 * Math.cos(time * 0.391) + 0.32 * steer,
      tilt + 0.136 * Math.cos(0.42 * phase) + 0.42 * steer,
      "YXZ",
    );
    fins.sweep(phase, steer, impulse);
    uniforms.stroke.value = phase;
    uniforms.turn.value = steer;
    const scoop = smooth(-0.45, 0.64, Math.cos(time * 0.617 + 2.277));
    uniforms.feed.value = clamp(
      0.14 +
        0.74 * scoop +
        0.063 * Math.sin(time * 1.57) -
        0.237 * turn -
        0.475 * impulse,
    );
  };
}
