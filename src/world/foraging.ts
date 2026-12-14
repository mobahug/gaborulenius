import { Color, Mesh, Vector2, Vector3, type Scene } from "three";
import { mod, smooth } from "../lib/math";
import { nearPost } from "./bridge";
import type { Environment } from "./core";
import { chitin, exoskeleton } from "./insect";
import { Branches } from "./mesh";

function fruitFly(env: Environment) {
  const shell = new Branches();
  const body = new Color(0.641, 0.369, 0.126),
    wing = new Color(0.778, 0.853, 0.793);
  const p = (x: number, y: number, z: number) => new Vector3(x, y, z);
  shell.tube(
    [
      p(0, 0, -0.52),
      p(0, 0.01, -0.28),
      p(0, 0.03, -0.12),
      p(0, 0.08, 0.08),
      p(0, 0.08, 0.38),
    ],
    [0.023, 0.169, 0.123, 0.192, 0.053],
    7,
    body,
  );
  for (const s of [-1, 1]) {
    shell.tube(
      [
        p(s * 0.08, 0.17, 0.1),
        p(s * 0.583, 0.15, -0.034),
        p(s * 0.827, 0.139, -0.143),
      ],
      [0.023, 0.106, 0.011],
      5,
      wing,
      1,
      2,
    );
  }
  const mesh = new Mesh(
    exoskeleton(
      shell,
      p(0.123, 0.096, 0.328),
      p(0.123, 0.147, 0.122),
      new Color(0.624, 0.089, 0.009),
    ),
    chitin(env),
  );
  mesh.name = "Fruit fly";
  mesh.material.transparent = true;
  mesh.material.forceSinglePass = true;
  return mesh;
}

// At rest the frog faces out from the post, slightly toward the bank.
export const foragingYaw = 0.557;

// A small fly briefly comes within striking distance. Use its bearing
// to point the head and its distance to start a short bout of tapping.
export function foraging(scene: Scene, env: Environment) {
  const fly = fruitFly(env);
  scene.add(fly);
  const look = { yaw: 0, pitch: 0, toes: new Vector2() };
  return (time: number, visible: boolean, available: number, alarm: number) => {
    const clock = mod(time + 0.91, 8.74);
    const visit = smooth(0.04, 1.51, clock) * (1 - smooth(4.44, 5.64, clock));
    const show = visit * (1 - alarm);
    fly.visible = visible && show > 0.001;
    look.toes.set(0, 0);
    look.yaw = look.pitch = 0;
    if (!fly.visible) return look;

    const circle = time * 3.47 + 0.462 * Math.sin(time * 5.31);
    const bearing = 0.492 * Math.sin(circle) + 0.139 * Math.sin(time * 11.72);
    const range = 0.166 + 0.036 * Math.cos(circle) + 0.49 * (1 - show);
    const height =
      0.14 +
      0.032 * Math.sin(6.11 * time) +
      0.011 * Math.cos(time * 16.72) +
      0.326 * (1 - show);
    const direction = foragingYaw + bearing;
    fly.position.set(
      nearPost.x + range * Math.sin(direction),
      nearPost.y + height,
      nearPost.z + range * Math.cos(direction),
    );
    fly.rotation.set(
      0.324 * Math.cos(time * 9.39),
      direction + 1.23 * Math.cos(circle),
      -0.476 * Math.sin(circle),
      "YXZ",
    );
    fly.scale.setScalar(0.012 * smooth(0.0, 0.48, show));

    const stalk = available * smooth(0.42, 1, show);
    look.yaw = stalk * 0.489 * bearing;
    look.pitch = stalk * (0.156 - 2.59 * (height - 0.14));
    const tap = stalk * (1 - smooth(0.184, 0.213, range)) * 0.265;
    const pulse = (phase: number) =>
      Math.max(0, Math.sin(time * 19.4 + phase + 0.661 * Math.sin(time * 4))) **
      2;
    look.toes.set(tap * pulse(0.47), tap * 0.746 * pulse(2.13));
    return look;
  };
}
