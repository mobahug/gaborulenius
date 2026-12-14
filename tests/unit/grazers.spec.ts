import { test, expect } from "@playwright/test";
import { MeshBasicMaterial, PerspectiveCamera, Vector3 } from "three";
import { Instances } from "../../src/world/instances";
import { stone } from "../../src/world/mesh";
import { feedingRocks, floor } from "../../src/world/seabed";
import { grazer } from "../../src/world/grazers";
import { dive } from "../../src/world/sea";
import { environment } from "../../src/world/core";

function setup() {
  const bed = new Instances(stone(4411, 1, 0.856), new MeshBasicMaterial());
  const sites = feedingRocks(bed);
  const camera = new PerspectiveCamera(55, 1.6, 0.045, 126);
  const f = {
    p: 3.202,
    time: 49,
    still: false,
    activity: 0,
    pointerX: 0,
    pointerY: 0,
  };
  dive(camera, f, environment());
  return { sites, camera, f, bed };
}

test("a grazing parrotfish can reach its own rock and then swim clear of the sand", () => {
  const { camera, f, sites, bed } = setup();
  // Keep the diver clear of the feeding stations for an undisturbed bout.
  camera.position.set(0, -2, -4);
  camera.updateMatrixWorld();
  expect(sites).toHaveLength(2);
  for (const [i, site] of sites.entries()) {
    const vertices = bed.geo.attributes.position;
    const stoneTip = new Vector3();
    let gap = Infinity;
    for (let j = 0; j < vertices.count; j++) {
      stoneTip.fromBufferAttribute(vertices, j).applyMatrix4(bed.transforms[i]);
      gap = Math.min(gap, stoneTip.distanceTo(site));
    }
    expect(gap).toBeLessThan(1e-5);
    const visit = grazer(site, i);
    let lowest = Infinity,
      approach = Infinity,
      farthest = 0,
      step = 0;
    const mouth = new Vector3(),
      previous = new Vector3();
    for (let j = 0; j < 800; j++) {
      const { pos, dir, size } = visit(camera, { ...f, time: 40 + j / 60 });
      mouth.copy(pos).addScaledVector(dir, 0.495 * size);
      mouth.y -= 0.034 * size * Math.hypot(dir.x, dir.z) * 0.945;
      approach = Math.min(approach, mouth.distanceTo(site));
      farthest = Math.max(farthest, pos.distanceTo(site));
      lowest = Math.min(
        lowest,
        mouth.y - floor(mouth.x, -mouth.z),
        pos.y - 0.302 * size - floor(pos.x, -pos.z),
      );
      if (j) step = Math.max(step, pos.distanceTo(previous));
      previous.copy(pos);
    }
    expect(approach).toBeLessThan(0.021);
    expect(farthest).toBeGreaterThan(0.8);
    expect(lowest).toBeGreaterThan(0.025);
    expect(step).toBeLessThan(0.024);
  }
});

test("pressing near a feeding fish interrupts the bite and it resumes grazing", () => {
  const { sites, camera, f } = setup();
  const visit = grazer(sites[1], 1);
  const first = visit(camera, f);
  const hit = first.pos.clone().project(camera);
  const press = {
    ...f,
    hitX: hit.x,
    hitY: -hit.y,
    press: 1,
    wetPress: true,
    pressTime: f.time,
  };
  const initial = first.pos.clone();
  let lift = 0,
    returning = false;
  for (let j = 1; j <= 820; j++) {
    const { pos, dir } = visit(camera, { ...press, time: f.time + j / 60 });
    if (j < 40) lift = Math.max(lift, pos.y - initial.y);
    if (j > 180 && dir.y < -0.74 && pos.distanceTo(sites[1]) < 0.31)
      returning = true;
  }
  expect(lift).toBeGreaterThan(0.13);
  expect(returning).toBe(true);
});
