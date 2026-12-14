import { expect, test } from "@playwright/test";
import {
  PerspectiveCamera,
  Ray,
  Scene,
  type SkinnedMesh,
  Vector3,
} from "three";
import { Swimmers } from "../../src/world/avoidance";
import { environment } from "../../src/world/core";
import { dolphins } from "../../src/world/dolphins";
import { humpbacks } from "../../src/world/humpbacks";
import { turtle } from "../../src/world/turtle";
import { rigFixture } from "./rig-fixture";

// Find a real tip on the shipped mesh without duplicating collision coordinates.
function tips(skin: SkinnedMesh, bones: string[]) {
  const geo = skin.geometry;
  return bones.map((joint) => {
    const id = skin.skeleton.bones.findIndex((b) => b.name === joint);
    let far = 0,
      index = -1;
    for (let i = 0; i < geo.attributes.position.count; i++) {
      if (
        geo.attributes.skinIndex.getX(i) !== id ||
        geo.attributes.skinWeight.getX(i) < 0.95
      )
        continue;
      const d = Math.abs(geo.attributes.position.getX(i));
      if (d > far) {
        far = d;
        index = i;
      }
    }
    expect(index, joint).toBeGreaterThanOrEqual(0);
    return index;
  });
}

for (const [species, setup, names] of [
  ["humpback", humpbacks, ["WristL", "WristR", "Flukes"]],
  ["dolphin", dolphins, ["PectoralL", "PectoralR", "Flukes"]],
  ["turtle", turtle, ["PaddleL", "PaddleR", "RudderR", "RudderL"]],
] as const) {
  test(`taps and fish follow the ${species}'s moving extremities`, async () => {
    const { res } = await rigFixture(species);
    const scene = new Scene(),
      swimmers = new Swimmers(),
      env = environment();
    const camera = new PerspectiveCamera(55, 1.55, 0.1, 80);
    env.screen.value.set(1440, 880);
    const move = setup(scene, res, env, camera, swimmers, new WeakMap());
    const body = scene.children[0];
    const skin = body.getObjectByProperty("isSkinnedMesh", true) as SkinnedMesh;
    const points = tips(skin, [...names]);
    const v = new Vector3(),
      fish = new Vector3(),
      heading = new Vector3(),
      ray = new Ray();
    const missed = new Set<string>();
    const clipped = new Set<string>();
    for (let i = 0; i < 217; i++) {
      move({
        p: 3.72,
        time: i * 0.08,
        pointerX: 0,
        pointerY: 0,
        still: false,
        activity: 0,
      });
      // Isolate this animal so that a second member of the pod can't block it.
      for (const other of scene.children) other.visible = other === body;
      scene.updateMatrixWorld(true);
      swimmers.update();
      for (const [k, index] of points.entries()) {
        skin.getVertexPosition(index, v).applyMatrix4(skin.matrixWorld);
        ray.direction.set(0, -1, 0).applyQuaternion(body.quaternion);
        ray.origin.copy(v).addScaledVector(ray.direction, -2.31);
        if (swimmers.pick(ray) !== body) missed.add(names[k]);
        swimmers.steer(fish.copy(v), heading.set(0, 0, 1), 0.124);
        if (fish.distanceTo(v) < 0.059) clipped.add(names[k]);
      }
    }
    expect({ missed: [...missed], clipped: [...clipped] }).toEqual({
      missed: [],
      clipped: [],
    });
  });
}
