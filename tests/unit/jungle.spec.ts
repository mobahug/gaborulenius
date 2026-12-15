import { test, expect } from "@playwright/test";
import {
  InstancedMesh,
  Color,
  Matrix4,
  BufferGeometry,
  Texture,
  Mesh,
  ShaderMaterial,
  Quaternion,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector3,
  type WebGLRenderer,
} from "three";
import { environment } from "../../src/world/core";
import { birds } from "../../src/world/birds";
import { forest } from "../../src/world/jungle";
import { hangingGarden } from "../../src/world/hanging";
import { Resources } from "../../src/world/resources";
import { flightSkeleton } from "../../src/world/flight-skeleton";
import { swifts } from "../../src/world/swifts";
import { walk } from "../../src/world/route";
import type { Frame } from "../../src/scene/timeline";

function canopy() {
  const env = environment(),
    scene = new Scene(),
    camera = new PerspectiveCamera();
  // Build real geometry. The loading gate keeps texture and GLB requests
  // on hold in this CPU-only test, exactly as on a slow first visit.
  const gate = new Promise<void>(() => {});
  class Trees extends Resources {
    override load(...[name, build]: Parameters<Resources["load"]>) {
      if (name === "macaw" || name === "toucan" || name === "hummingbird")
        build({
          geometry: new BufferGeometry(),
          color: new Texture(),
          normal: null,
        });
    }
  }
  const res = new Trees({} as WebGLRenderer, {
    base: "",
    compact: false,
    gate,
  });
  const trees = forest(
    scene,
    env,
    res,
    camera,
    false,
    hangingGarden(env, res, false),
  );
  const move = birds(scene, env, res, camera, trees.sites!);
  const wood = scene.children.find(
    (o) => o instanceof Mesh && o.material.name === "timber",
  ) as Mesh;
  return { scene, env, camera, move, wood, trees };
}

test("both perch sockets stay inside the trees at every responsive camera angle", () => {
  const { scene, env, camera, move, wood } = canopy();
  const ray = new Raycaster(undefined, undefined, 0, 1.05);
  for (const [name, p] of [
    ["Toucan perch", 1],
    ["Macaw perch", 0],
  ] as const) {
    const branch = scene.getObjectByName(name) as Mesh;
    for (const aspect of [1.6, 390 / 844, 1, 2.4]) {
      const f: Frame = {
        p,
        time: 7,
        still: false,
        activity: 0,
        pointerX: 0,
        pointerY: 0,
      };
      camera.aspect = aspect;
      walk(camera, f, env);
      move(f);
      scene.updateMatrixWorld(true);
      // The first complete bark ring sits at the tree end of the perch.
      const { uv, position } = branch.geometry.attributes;
      const center = new Vector3(),
        point = new Vector3();
      let count = 0;
      while (uv.getX(count) < 1) {
        center.add(point.fromBufferAttribute(position, count++));
      }
      branch.localToWorld(center.divideScalar(count));
      for (const [x, z] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        ray.set(center, new Vector3(x, 0, z));
        const first = ray.intersectObject(wood, false)[0];
        expect(
          first?.distance ?? Infinity,
          `${name} at aspect ${aspect} is detached from the trunk`,
        ).toBeLessThan(1.05);
      }
    }
  }
});

test("each perched bird rests both foot pads on bark as it shifts its weight", () => {
  const { scene, env, camera, move } = canopy();
  // Underside of each foot in the two normalised source meshes.
  const feet = [
    {
      name: "Macaw",
      p: 0,
      pads: [
        [-0.106, -0.194, 0.327],
        [0.063, -0.214, 0.318],
      ],
    },
    {
      name: "Toucan",
      p: 1,
      pads: [
        [-0.103, -0.307, -0.238],
        [0.103, -0.307, -0.238],
      ],
    },
  ];
  const ray = new Raycaster(undefined, new Vector3(0, -1, 0), 0, 0.211);
  for (const { name, p, pads } of feet) {
    const branch = scene.getObjectByName(name + " perch")!;
    const bird = scene.getObjectByName(name)!;
    for (const aspect of [390 / 844, 1, 1.67]) {
      let gap = 0;
      camera.aspect = aspect;
      for (let j = 0; j < 20; j++) {
        const f: Frame = {
          p,
          time: j * 0.37,
          still: false,
          activity: 0,
          pointerX: 0,
          pointerY: 0,
        };
        walk(camera, f, env);
        move(f);
        scene.updateMatrixWorld(true);
        for (const pad of pads) {
          bird.localToWorld(ray.ray.origin.fromArray(pad));
          ray.ray.origin.y += 0.12;
          const hit = ray.intersectObject(branch, false)[0];
          gap = Math.max(gap, Math.abs((hit?.distance ?? Infinity) - 0.12));
        }
      }
      expect(gap, name + " grip at aspect " + aspect).toBeLessThan(0.017);
    }
  }
});

test("the first morpho can fold its wings in front of the orchid in both orientations", () => {
  const { camera, scene, trees, env, move } = canopy();
  const perch = trees.sites!.perches[0];
  const wings = scene.getObjectByName("Morpho wings") as InstancedMesh;
  const ray = new Raycaster(),
    pose = new Matrix4(),
    flap = new Color(),
    point = new Vector3();
  ray.layers.enableAll();
  for (const aspect of [1.6, 390 / 844]) {
    camera.aspect = aspect;
    for (const time of [6.38, 7.12, 7.57]) {
      const f = {
        time,
        p: 0,
        activity: 0,
        still: false,
        pointerX: 0,
        pointerY: 0,
      };
      walk(camera, f, env);
      trees.draw();
      move(f);
      const petals = scene.children.filter(
        (g) =>
          g instanceof InstancedMesh &&
          g.material.defines?.SPECIES === 4 &&
          g.visible,
      );
      expect(petals.length).toBeGreaterThan(0);
      expect(Math.abs(perch.clone().project(camera).x)).toBeLessThan(0.92);
      let clear = 0;
      for (let i = 0; i < wings.count; i++) {
        wings.getMatrixAt(i, pose);
        if (point.setFromMatrixPosition(pose).distanceTo(perch) > 0.06)
          continue;
        wings.getColorAt(i, flap);
        // Trace a grid over both wings in the pose sent to the vertex shader.
        for (const x of [-0.32, -0.22, -0.1, 0.1, 0.22, 0.32])
          for (const y of [-0.179, 0, 0.136]) {
            point
              .set(x * Math.cos(flap.r), y, Math.abs(x) * Math.sin(flap.r))
              .applyMatrix4(pose)
              .sub(camera.position);
            ray.far = point.length() - 0.002;
            ray.set(camera.position, point.normalize());
            if (!ray.intersectObjects(petals, false).length) clear++;
          }
      }
      expect(clear).toBeGreaterThanOrEqual(16);
    }
  }
});

test("flower visits turn inward and present the top of both wings when open", () => {
  const { camera, scene, trees, env, move } = canopy();
  const wings = scene.getObjectByName("Morpho wings") as InstancedMesh;
  const pose = new Matrix4(),
    color = new Color(),
    point = new Vector3(),
    head = new Vector3(),
    normal = new Vector3();
  camera.aspect = 1.6;
  for (const [index, bloom] of trees.sites!.perches.entries()) {
    const p = [0, 0.35, 1.539, 1.717, 1.823][index];
    const f = {
      p,
      time: 0,
      activity: 0,
      still: false,
      pointerX: 0,
      pointerY: 0,
    };
    walk(camera, f, env);
    let count = 0,
      angle = 0;
    let last: Vector3 | undefined;
    for (let i = 0; i < 60 * 20; i++) {
      f.time = i / 60;
      move(f);
      for (let j = 0; j < wings.count; j++) {
        wings.getMatrixAt(j, pose);
        point.set(0, 0, -0.069).applyMatrix4(pose);
        if (point.distanceTo(bloom) > 0.001) continue;
        head.set(0, 1, 0).transformDirection(pose);
        normal.set(0, 0, 1).transformDirection(pose);
        if (last) angle = Math.max(angle, head.angleTo(last));
        last = head.clone();
        wings.getColorAt(j, color);
        if (color.r > 0.34) continue;
        if (head.z < -0.65 && head.y > 0.24 && normal.z > 0.3) count++;
      }
    }
    expect(count, "open-wing view at flower " + index).toBeGreaterThan(24);
    expect(angle, "no turn on planted feet").toBeLessThan(0.12);
  }
});

test("all six feet of a resting morpho reach the orchid surface", () => {
  const { camera, scene, trees, env, move } = canopy();
  camera.aspect = 1.6;
  const bodies = scene.getObjectByName("Morpho bodies") as InstancedMesh;
  const ray = new Raycaster(undefined, new Vector3(0, -1, 0), 0, 0.085);
  ray.layers.enableAll();
  const pose = new Matrix4(),
    center = new Vector3();
  const stops = [0, 0.35, 1.539, 1.717, 1.823];
  let total = 0;
  for (const [index, bloom] of trees.sites!.perches.entries()) {
    // Find a pause at this flower without depending on the flight clock.
    const frame = {
      p: stops[index],
      time: 0,
      activity: 0,
      still: false,
      pointerX: 0,
      pointerY: 0,
    };
    walk(camera, frame, env);
    trees.draw();
    const petals = scene.children.filter(
      (g) =>
        g instanceof InstancedMesh &&
        g.material.defines?.SPECIES === 4 &&
        g.visible,
    ) as InstancedMesh[];
    for (const mesh of petals) mesh.computeBoundingSphere();
    let found = false;
    for (let i = 0; i < 100 && !found; i++) {
      frame.time = i * 0.1;
      move(frame);
      for (let j = 0; j < bodies.count; j++) {
        bodies.getMatrixAt(j, pose);
        if (center.setFromMatrixPosition(pose).distanceTo(bloom) > 0.016)
          continue;
        // A stable body position distinguishes a resting insect from one
        // just coming in to land or about to take off.
        frame.time += 0.28;
        move(frame);
        bodies.getMatrixAt(j, pose);
        if (
          new Vector3().setFromMatrixPosition(pose).distanceTo(center) > 0.00001
        )
          break;
        found = true;
        for (const side of [-1, 1])
          for (const leg of [-1, 0, 1]) {
            const foot = ray.ray.origin
              .set(side * 0.051, 0.012 + leg * 0.036 * 1.65, -0.067)
              .applyMatrix4(pose);
            foot.y += 0.036;
            const [petal] = ray.intersectObjects(petals, false);
            const gap = Math.abs((petal?.distance ?? Infinity) - 0.036);
            expect(gap, `flower ${index}, leg ${side}/${leg}`).toBeLessThan(
              0.0035,
            );
            total++;
          }
        break;
      }
    }
  }
  expect(total).toBe(30);
});

test("one blue butterfly rests on the opening leaf, visits its orchid and returns to the moving leaf", () => {
  const { scene, env, camera, move, trees } = canopy();
  const roost = trees.sites!.roosts[0];
  const wings = scene.getObjectByName("Morpho wings") as InstancedMesh;
  const pose = new Matrix4(),
    flap = new Color(),
    foot = new Vector3(),
    prior = new Vector3();
  const bloom = trees.sites!.perches[0];
  for (const aspect of [390 / 844, 1.67]) {
    camera.aspect = aspect;
    let id = -1,
      atLeaf = 0,
      atBloom = 0,
      returned = false,
      step = 0,
      open = false,
      shut = false;
    for (let i = 0; i < 720; i++) {
      const time = i / 30;
      const frame = {
        p: 0,
        time,
        still: false,
        activity: 0,
        pointerX: 0,
        pointerY: 0,
      };
      env.seconds.value = time;
      walk(camera, frame, env);
      move(frame);
      const leaf = roost.follow(env);
      for (let j = 0; j < wings.count; j++) {
        if (id >= 0 && j !== id) continue;
        wings.getMatrixAt(j, pose);
        foot.set(0, 0, -0.069).applyMatrix4(pose);
        wings.getColorAt(j, flap);
        if (foot.distanceTo(leaf) < 0.002) {
          if (id < 0) {
            const projected = foot.clone().project(camera);
            expect(
              Math.max(Math.abs(projected.x), Math.abs(projected.y)),
            ).toBeLessThan(0.91);
            expect(flap.b).toBe(0);
          }
          id = j;
          if (atBloom > 90) returned = true;
          atLeaf++;
          if (flap.r < 0.41) open = true;
          if (flap.r > 1.23) shut = true;
        }
        if (j !== id) continue;
        if (foot.distanceTo(bloom) < 0.002) atBloom++;
        if (prior.lengthSq()) step = Math.max(step, prior.distanceTo(foot));
        prior.copy(foot);
        break;
      }
    }
    prior.setScalar(0);
    expect(atLeaf).toBeGreaterThan(123);
    expect(returned && open && shut).toBe(true);
    expect(step).toBeLessThan(0.096);
  }
});

test("nearby feeding blooms stay at full detail as the visitor approaches", () => {
  const { camera, trees, env, scene } = canopy();
  camera.aspect = 1.6;
  const transform = new Matrix4(),
    tip = new Vector3(),
    color = new Color();
  let count = 0,
    switching = 0;
  for (const p of [0, 0.03, 0.27, 0.39, 1.56, 1.71]) {
    const f = {
      time: 2.913,
      p,
      activity: 0,
      still: false,
      pointerX: 0,
      pointerY: 0,
    };
    walk(camera, f, env);
    trees.draw();
    for (const part of scene.children) {
      if (
        !(part instanceof InstancedMesh) ||
        part.material.defines?.SPECIES !== 4 ||
        !part.visible
      )
        continue;
      for (let i = 0; i < part.count; i++) {
        part.getColorAt(i, color);
        if (color.r < 1.2 || color.b > 0.16) continue;
        part.getMatrixAt(i, transform);
        tip.set(0, 0.4, 0.19).applyMatrix4(transform);
        if (tip.distanceTo(camera.position) > 4.85) continue;
        count++;
        if (part.geometry.attributes.instanceCover.getX(i) < 0.999) switching++;
      }
    }
  }
  expect(count).toBeGreaterThan(30);
  expect(switching).toBe(0);
});

// Sample the golden throats of the rendered instanced petals. These
// positions come from the vegetation draw, independent of the bird paths.
function orchidThroats(scene: Scene) {
  const blooms: Vector3[] = [];
  const transform = new Matrix4(),
    color = new Color();
  for (const part of scene.children) {
    if (
      !(part instanceof InstancedMesh) ||
      part.material.defines?.SPECIES !== 4
    )
      continue;
    for (let i = 0; i < part.count; i++) {
      part.getColorAt(i, color);
      if (color.r < 1.2 || color.b > 0.16) continue;
      part.getMatrixAt(i, transform);
      const bloom = new Vector3(0, 0.4, 0.19).applyMatrix4(transform);
      if (!blooms.some((p) => p.distanceTo(bloom) < 0.004)) blooms.push(bloom);
    }
  }
  return blooms;
}

test("hummingbirds sip from more than one orchid, break contact in flight and return", () => {
  const { scene, env, camera, move, trees } = canopy();
  const flock = scene.children.filter((item) => item.name === "Hummingbird");
  expect(flock.length).toBeGreaterThan(0);
  camera.aspect = 1.6;
  for (const p of [0, 0.28, 1.51, 1.64]) {
    const f: Frame = {
      p,
      time: 0,
      still: false,
      activity: 0,
      pointerX: 0,
      pointerY: 0,
    };
    walk(camera, f, env);
    trees.draw();
    const centers = orchidThroats(scene).filter((b) => {
      const ndc = b.clone().project(camera);
      return (
        Math.abs(ndc.x) < 0.99 &&
        Math.abs(ndc.y) < 0.98 &&
        camera.position.z - b.z < 5.24
      );
    });
    expect(centers.length).toBeGreaterThan(1);
    const tip = new Vector3();
    const visits = flock.map(() => ({
      prior: new Vector3(),
      contacted: new Set<number>(),
      sips: 0,
      flight: 0,
      jump: 0,
    }));
    for (let j = 0; j <= 540; j++) {
      f.time = j / 30;
      move(f);
      flock.forEach((bird, index) => {
        if (!bird.visible) return;
        const visit = visits[index];
        bird.localToWorld(tip.set(-0.00078, 0.44441, 0.5));
        if (j) visit.jump = Math.max(visit.jump, tip.distanceTo(visit.prior));
        visit.prior.copy(tip);
        let nearest = Infinity;
        centers.forEach((point, i) => {
          const gap = point.distanceTo(tip);
          nearest = Math.min(nearest, gap);
          if (gap < 0.012) {
            visit.contacted.add(i);
            visit.sips++;
          }
        });
        if (nearest > 0.326) visit.flight++;
      });
    }
    const feeding = visits.find(
      (v) => v.contacted.size > 1 && v.sips > 36 && v.flight > 20,
    );
    expect(feeding, "no feeding bird near stop " + p).toBeDefined();
    expect(feeding!.jump).toBeLessThan(0.17);
  }
});

test("the first feeding pair stays in portrait view, takes flight on a tap and returns under a parked pointer", () => {
  const { scene, env, camera, move, trees } = canopy();
  const bird = scene.getObjectByName("Hummingbird")!;
  const flowers = trees.sites!.nectar[0];
  const tip = new Vector3();
  camera.aspect = 390 / 844;
  let calls = 0;
  const f: Frame = {
    p: 0,
    time: 0,
    still: false,
    activity: 0,
    pointerX: 0,
    pointerY: 0,
    sound: (kind) => {
      if (kind === "hummingbird") calls++;
    },
  };
  function feed(time: number) {
    f.time = time;
    walk(camera, f, env);
    move(f);
    bird.localToWorld(tip.set(-0.00078, 0.44441, 0.5));
    return Math.min(...flowers.map((point) => tip.distanceTo(point)));
  }
  expect(feed(0)).toBeLessThan(0.012);
  for (const point of flowers.slice(0, 2))
    expect(Math.abs(point.clone().project(camera).x)).toBeLessThan(0.98);
  const target = bird.position.clone().project(camera);
  f.hitX = f.pointerX = target.x;
  f.hitY = f.pointerY = -target.y;
  f.cursor = true;
  f.press = 1;
  f.pressTime = 0;
  let clearance = 0,
    sips = 0;
  for (let i = 1; i < 418; i++) {
    const gap = feed(i / 30);
    if (i < 19) clearance = Math.max(gap, clearance);
    if (i > 215 && gap < 0.012) sips++;
  }
  expect(calls).toBe(1);
  expect(clearance).toBeGreaterThan(0.31);
  expect(sips).toBeGreaterThan(35);
});

test("hummingbirds vary probe counts and feeding intervals between circuits", () => {
  const { scene, env, camera, move, trees } = canopy();
  const bird = scene.getObjectByName("Hummingbird")!;
  const flowers = trees.sites!.nectar[0];
  const tip = new Vector3();
  const visits: { flower: number; first: number; end: number; sips: number }[] =
    [];
  let previous = -1;
  camera.aspect = 1.6;
  for (let i = 0; i < 36 * 60; i++) {
    const time = i / 60;
    const frame = {
      p: 0,
      time,
      still: false,
      activity: 0,
      pointerX: 0,
      pointerY: 0,
    };
    walk(camera, frame, env);
    move(frame);
    bird.localToWorld(tip.set(-0.00078, 0.44441, 0.5));
    const at = flowers.findIndex((p) => tip.distanceTo(p) < 0.008);
    if (at >= 0) {
      const current = visits.at(-1);
      if (!current || current.flower !== at)
        visits.push({ flower: at, first: time, end: time, sips: 1 });
      else {
        current.end = time;
        if (previous < 0) current.sips++;
      }
    }
    previous = at;
  }
  const whole = visits.slice(1, -1);
  expect(whole.length).toBeGreaterThan(7);
  expect(new Set(whole.map((v) => v.sips)).size).toBeGreaterThan(1);
  const dwell = whole.map((v) => v.end - v.first);
  expect(Math.max(...dwell) - Math.min(...dwell)).toBeGreaterThan(0.41);
});

test("perched birds alternate short glances with steady holds", () => {
  const { scene, env, camera, move } = canopy();
  for (const [name, p] of [
    ["Macaw", 0],
    ["Toucan", 1],
  ] as const) {
    const material = (
      scene.getObjectByName(name) as Mesh<BufferGeometry, ShaderMaterial>
    ).material;
    let last = 0,
      held = 0,
      turns = 0,
      maximum = 0;
    for (let i = 0; i < 60 * 10; i++) {
      const frame = {
        p,
        time: i / 60,
        still: false,
        activity: 0,
        pointerX: 0,
        pointerY: 0,
      };
      walk(camera, frame, env);
      move(frame);
      const yaw = material.uniforms.gaze.value.x;
      const delta = Math.abs(yaw - last);
      if (i) {
        maximum = Math.max(maximum, delta);
        if (delta < 0.0005) held++;
        if (delta > 0.013) turns++;
      }
      last = yaw;
    }
    expect(held).toBeGreaterThan(285);
    expect(turns).toBeGreaterThan(10);
    expect(maximum).toBeLessThan(0.145);
  }
});

test("the retracting phone toolbar does not rebuild the perches every frame", () => {
  const { scene, env, camera, move } = canopy();
  const ids = new Set<number>();
  const f: Frame = {
    p: 0,
    time: 0,
    still: false,
    activity: 0,
    pointerX: 0,
    pointerY: 0,
  };
  for (let n = 0; n < 36; n++) {
    camera.aspect = 390 / (844 - 1.6 * n);
    walk(camera, f, env);
    move(f);
    for (const name of ["Macaw perch", "Toucan perch"])
      ids.add((scene.getObjectByName(name) as Mesh).geometry.id);
  }
  expect(ids.size).toBeLessThan(5);
});

test("a bird only responds within reach and cannot replay its call on rapid taps", () => {
  const { scene, env, camera, move } = canopy();
  for (const aspect of [390 / 844, 1.58]) {
    camera.aspect = aspect;
    const calls: string[] = [];
    const f: Frame = {
      p: 0,
      time: 0,
      still: false,
      activity: 0,
      pointerX: 0,
      pointerY: 0,
      sound: (kind) => {
        calls.push(kind);
      },
    };
    function tick(t: number) {
      f.time = t;
      walk(camera, f, env);
      move(f);
    }
    const tap = (name: string, part: number[], t: number) => {
      tick(t);
      const bird = scene.getObjectByName(name)!;
      const at = bird.localToWorld(new Vector3(...part)).project(camera);
      Object.assign(f, {
        press: (f.press ?? 0) + 1,
        pressTime: t,
        hitX: at.x,
        hitY: -at.y,
      });
      tick(t);
    };
    const eye = [0.103, 0.427, 0.437],
      bill = [0, 0.319, 0.446];
    const start = aspect < 1 ? 0 : 18;
    tap("Toucan", bill, start);
    expect(calls, "the far end of the bridge is out of earshot").toHaveLength(
      0,
    );
    tap("Macaw", eye, start + 0.1);
    tap("Macaw", eye, start + 0.39);
    expect(calls).toEqual(["macaw"]);
    f.p = 1;
    tap("Toucan", bill, start + 3.1);
    tap("Toucan", bill, start + 3.5);
    expect(calls).toEqual(["macaw", "toucan"]);
  }
});

test("the near bird blinks briefly when turning to a call and periodically while perched", () => {
  const { scene, env, camera, move } = canopy();
  const bird = scene.getObjectByName("Macaw") as Mesh<
    BufferGeometry,
    ShaderMaterial
  >;
  const f: Frame = {
    p: 0,
    time: 0,
    still: false,
    activity: 0,
    pointerX: 0,
    pointerY: 0,
  };
  const tick = (t: number) => {
    f.time = t;
    walk(camera, f, env);
    move(f);
    return bird.material.uniforms.blink?.value as number;
  };
  tick(0.25);
  const at = bird
    .localToWorld(new Vector3(0.103, 0.427, 0.437))
    .project(camera);
  Object.assign(f, { press: 7, pressTime: 0.25, hitX: at.x, hitY: -at.y });
  expect(tick(0.25)).toBe(0);
  expect(tick(0.352)).toBeGreaterThan(0.84);
  expect(tick(0.56)).toBe(0);
  let busy = 0,
    ongoing = 0,
    longest = 0;
  for (let i = 1; i <= 1800; i++) {
    const b = tick(0.56 + i / 60);
    ongoing = b > 0.01 ? ongoing + 1 : 0;
    longest = Math.max(ongoing, longest);
    if (b > 0.5) busy++;
  }
  expect(busy).toBeGreaterThan(10);
  expect(longest).toBeLessThan(14);
});

test("pointing away from the macaw cannot scrub its head animation", () => {
  const { scene, env, camera, move } = canopy();
  const bird = scene.getObjectByName("Macaw") as Mesh<
    BufferGeometry,
    ShaderMaterial
  >;
  camera.aspect = 1.68;
  const f: Frame = {
    p: 0,
    time: 4,
    still: false,
    cursor: true,
    activity: 1,
    pointerX: -0.93,
    pointerY: 0.79,
  };
  walk(camera, f, env);
  move(f);
  const marker = bird.material.uniforms.beat.value;
  f.pointerX = 0.32;
  move(f);
  expect(bird.material.uniforms.beat.value).toBe(marker);
});

test("near passes leave space between each wingtip and the lens, even on a narrow phone", () => {
  const { camera, env, scene, move } = canopy();
  const flock = scene.children.filter((item) => item.name === "Hummingbird");
  const swarm = scene.getObjectByName("Morpho wings") as InstancedMesh;
  const pool = new Scene();
  const skim = swifts(pool, env, camera, () => {});
  const swallows = pool.children[0] as InstancedMesh;
  const v = new Vector3(),
    m = new Matrix4();
  function gap(birds: InstancedMesh) {
    let closest = Infinity;
    for (let i = 0; i < birds.count; i++) {
      birds.getMatrixAt(i, m);
      const span = v.setFromMatrixScale(m).x;
      closest = Math.min(
        closest,
        v.setFromMatrixPosition(m).distanceTo(camera.position) - span / 2,
      );
    }
    return closest;
  }
  for (const aspect of [390 / 844, 1.66]) {
    camera.aspect = aspect;
    let butterfly = Infinity,
      swift = Infinity,
      hummingbird = Infinity;
    for (let k = 0; k < 8; k++)
      for (let j = 0; j <= 540; j++) {
        const f = {
          p: (j * 2.675) / 540,
          time: k * 2 + j / 18,
          activity: 0,
          still: false,
          pointerX: 0,
          pointerY: 0,
        };
        walk(camera, f, env);
        if (f.p < 1.92) {
          move(f);
          for (const bird of flock)
            if (bird.visible)
              hummingbird = Math.min(
                hummingbird,
                bird.position.distanceTo(camera.position) -
                  bird.scale.x * 0.677,
              );
          butterfly = Math.min(butterfly, gap(swarm));
        }
        skim(f);
        swift = Math.min(swift, gap(swallows));
      }
    expect(butterfly, "butterfly").toBeGreaterThan(0.31);
    expect(hummingbird, "hummingbird").toBeGreaterThan(0.31);
    expect(swift, "swift").toBeGreaterThan(0.53);
  }
});

test("the large birds launch, bank, glide and reach real bark with their feet", () => {
  for (const [name, p, mark, toe] of [
    ["Macaw", 0, [0.1, 0.42, 0.4], [0.063, -0.214, 0.318]],
    ["Toucan", 1, [0, 0.342, 0.243], [0.103, -0.307, -0.238]],
  ] as const) {
    const { scene, env, camera, move, wood } = canopy();
    camera.aspect = 1.6;
    const calls: string[] = [];
    const bird = scene.getObjectByName(name) as Mesh<
      BufferGeometry,
      ShaderMaterial
    >;
    const frame: Frame = {
      p,
      time: 0,
      still: false,
      activity: 0,
      pointerX: 0,
      pointerY: 0,
      sound: (kind) => calls.push(kind),
    };
    const pose = () => {
      walk(camera, frame, env);
      move(frame);
      scene.updateMatrixWorld(true);
      return bird.localToWorld(new Vector3(...toe));
    };
    const initial = pose(),
      last = initial.clone();
    const hit = bird.localToWorld(new Vector3(...mark)).project(camera);
    Object.assign(frame, { press: 1, hitX: hit.x, hitY: -hit.y, pressTime: 0 });
    let height = 0,
      speed = 0,
      glide = 0,
      bank = 0,
      flex = 0,
      firstWing = Infinity;
    for (let i = 0; i < 270; i++) {
      frame.time = i / 60;
      const foot = pose();
      speed = Math.max(speed, foot.distanceTo(last));
      last.copy(foot);
      height = Math.max(height, foot.y - initial.y);
      const wings = scene.getObjectByName(name + " flight feathers") as Mesh<
        BufferGeometry,
        ShaderMaterial
      >;
      if (!wings?.visible) continue;
      firstWing = Math.min(firstWing, frame.time);
      bank = Math.max(bank, Math.abs(bird.parent!.rotation.z));
      if (wings.material.uniforms.drive.value < 0.32) glide++;
      if (bird.material.uniforms.flight.value > 0.8) flex++;
    }
    expect(calls.slice(0, 2)).toEqual([name.toLowerCase(), "takeoff"]);
    expect(firstWing).toBeGreaterThan(0.46);
    expect(initial.distanceTo(last)).toBeGreaterThan(6);
    expect(speed).toBeLessThan(0.179);
    expect(height).toBeGreaterThan(0.748);
    expect(flex).toBeGreaterThan(48);
    expect(bank).toBeGreaterThan(0.184);
    expect(glide).toBeGreaterThan(7);
    const ray = new Raycaster(
      last.clone().add(new Vector3(0, 0.086, 0)),
      new Vector3(0, -1, 0),
      0,
      0.19,
    );
    const contact = ray.intersectObject(wood, false)[0];
    expect(Math.abs((contact?.distance ?? Infinity) - 0.086)).toBeLessThan(
      0.02,
    );
    expect(bird.material.uniforms.flight.value).toBe(0);
    expect(scene.getObjectByName(name + " flight feathers")?.visible).toBe(
      false,
    );
    // It settles facing the direction of arrival. An airborne circuit
    // brings it back, with no spin on the toes and no reset at the bend.
    const rotation = new Quaternion().copy(bird.parent!.quaternion);
    let largest = 0,
      returned = false;
    for (let i = 270; i < 20 * 60; i++) {
      frame.time = i / 60;
      const foot = pose();
      if (i < 11 * 60) expect(foot.distanceTo(last)).toBeLessThan(0.021);
      largest = Math.max(largest, rotation.angleTo(bird.parent!.quaternion));
      rotation.copy(bird.parent!.quaternion);
      if (i > 14 * 60 && foot.distanceTo(initial) < 0.032) returned = true;
    }
    expect(returned).toBe(true);
    expect(largest).toBeLessThan(0.158);
    frame.still = true;
    expect(pose().distanceTo(initial)).toBeLessThan(0.033);
  }
});

test("the climbing bird folds its toes after push-off and reaches out before touchdown", () => {
  for (const [name, p, mark] of [
    ["Macaw", 0, [0.1, 0.42, 0.4]],
    ["Toucan", 1, [0, 0.342, 0.243]],
  ] as const) {
    const { scene, env, camera, move } = canopy();
    camera.aspect = 1.6;
    const f: Frame = {
      p,
      time: 0,
      still: false,
      activity: 0,
      pointerX: 0,
      pointerY: 0,
    };
    const body = scene.getObjectByName(name) as Mesh<
      BufferGeometry,
      ShaderMaterial
    >;
    function tick(t: number) {
      f.time = t;
      walk(camera, f, env);
      move(f);
      return body.material.uniforms.tuck?.value as number;
    }
    tick(0);
    const hit = body.localToWorld(new Vector3(...mark)).project(camera);
    Object.assign(f, { press: 11, pressTime: 0, hitX: hit.x, hitY: -hit.y });
    const push = 0.682 + 0.226;
    const contact = push + (name === "Macaw" ? 1.743 : 1.627);
    expect(tick(0)).toBe(0);
    expect(env.downwash.value.w).toBe(0);
    expect(tick(push)).toBe(0);
    expect(tick(push + 0.11)).toBeGreaterThan(0.31);
    const wash = env.downwash.value;
    expect(wash.w).toBeGreaterThan(0.23);
    expect(
      new Vector3(wash.x, wash.y, wash.z).distanceTo(body.parent!.position),
    ).toBeLessThan(0.49);
    expect(tick(push + 0.229)).toBe(1);
    expect(tick(contact - 0.187)).toBe(1);
    const reaching = tick(contact - 0.087);
    expect(reaching).toBeGreaterThan(0.1);
    expect(reaching).toBeLessThan(0.87);
    expect(tick(contact)).toBe(0);
    tick(contact + 0.51);
    expect(wash.w).toBe(0);
  }
});

test("the elbow and wrist remain connected through the stroke and the landing flare", () => {
  for (const macaw of [false, true]) {
    const joints = [
      new Vector3(0.326, 0.148, 0.061),
      new Vector3(0.578, 0.151, 0.197),
      new Vector3(0.782, 0.125, 0.129),
    ];
    const { bones, pose } = flightSkeleton(macaw);
    const p = new Vector3(),
      q = new Vector3(),
      tip = new Vector3(1.09, 0.04, -0.093);
    let far = 0,
      close = Infinity,
      gap = 0;
    for (let j = 0; j < 90; j++) {
      pose((j / 90) * Math.PI * 2, 1, 1, 0);
      const span = p.copy(tip).applyMatrix4(bones[3]).x;
      far = Math.max(far, span);
      close = Math.min(close, span);
      for (const open of [0, 0.45, 0.75, 1]) {
        pose((j / 90) * Math.PI * 2, 1, open, 1 - open);
        for (const [i, joint] of joints.entries()) {
          p.copy(joint).applyMatrix4(bones[i]);
          q.copy(joint).applyMatrix4(bones[i + 1]);
          gap = Math.max(gap, p.distanceTo(q));
        }
      }
    }
    expect(gap).toBeLessThan(0.00001);
    expect(far - close).toBeGreaterThan(0.177);
  }
});
