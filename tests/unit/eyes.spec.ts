import { test, expect } from "@playwright/test";
import {
  AnimationMixer,
  Box3,
  InstancedMesh,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Ray,
  Raycaster,
  Scene,
  ShaderMaterial,
  SkinnedMesh,
  Texture,
  Vector3,
  Vector4,
} from "three";
import { seabirds } from "../../src/world/fliers";
import { swifts } from "../../src/world/swifts";
import { Swimmers } from "../../src/world/avoidance";
import { manta } from "../../src/world/manta";
import { animalMaterial } from "../../src/world/animal-material";
import { environment } from "../../src/world/core";
import { rigFixture } from "./rig-fixture";

test("the ray has two closed convex lenses facing out from the head", () => {
  const scene = new Scene();
  manta(
    scene,
    environment(),
    new PerspectiveCamera(),
    new Swimmers(),
    new WeakMap(),
  );
  const face = scene.children[0].children.find(
    (part) => part instanceof Mesh && part.geometry.hasAttribute("kind"),
  ) as Mesh;
  const mat = face.material as ShaderMaterial;
  const patch = mat.uniforms.socket?.value as Vector4;
  expect(patch).toBeDefined();
  const cast = new Raycaster();
  for (const s of [-1, 1]) {
    const depth = (u: number, v: number) => {
      cast.set(
        new Vector3(s, patch.y + patch.w * v, patch.x + patch.z * u),
        new Vector3(-s, 0, 0),
      );
      const [hit] = cast.intersectObject(face);
      expect(hit).toBeDefined();
      return s * hit.point.x;
    };
    const center = depth(0, 0);
    expect(center).toBeGreaterThan(0.22);
    for (const [u, v] of [
      [-0.96, 0],
      [0.96, 0],
      [0, 0.96],
      [0, -0.96],
    ]) {
      const edge = depth(u, v);
      expect(edge).toBeGreaterThan(0.21);
      expect(center - edge).toBeGreaterThan(0.002);
      expect(center - edge).toBeLessThan(0.011);
    }
  }
});

test("the eye surface follows both sides of each head through the shipped animation", async () => {
  const env = environment();
  for (const [name, y, z, radius] of [
    ["humpback", 3.0186, 3.754, 0.076],
    ["dolphin", -0.00096, 0.35244, 0.0057],
    ["turtle", 0.20591, 0.45329, 0.012],
    ["frog", 0.348, 0.279, 0.062],
  ] as const) {
    const { asset } = await rigFixture(name);
    const mesh = asset.scene.getObjectByProperty(
      "isSkinnedMesh",
      true,
    ) as SkinnedMesh;
    const mat = animalMaterial(
      { geometry: mesh.geometry, color: new Texture(), normal: null },
      name,
      env,
    );
    const patch = mat.uniforms.socket?.value as Vector4;
    expect(patch, name + " iris placement").toBeDefined();
    const mixer = new AnimationMixer(asset.scene);
    const action = mixer.clipAction(asset.animations[0]);
    const pos = mesh.geometry.attributes.position;
    const p = new Vector3(),
      q = new Vector3(),
      r = new Vector3(),
      hit = new Vector3();
    const index = mesh.geometry.index!;
    const point = (i: number, out: Vector3) =>
      out.fromBufferAttribute(pos, index.getX(i));
    // Cast in the compressed bind pose. Follow the actual triangle at each
    // eye, independent of resolution, UV seams or vertex order.
    for (const side of [1, -1]) {
      const ray = new Ray(
        new Vector3(2 * side, patch.y, patch.x),
        new Vector3(-side, 0, 0),
      );
      let face = -1,
        closest = Infinity;
      const weights = new Vector3();
      for (let i = 0; i < index.count; i += 3) {
        if (
          !ray.intersectTriangle(
            point(i, p),
            point(i + 1, q),
            point(i + 2, r),
            false,
            hit,
          )
        )
          continue;
        const d = hit.distanceTo(ray.origin);
        if (d >= closest) continue;
        closest = d;
        face = i;
        const area = (a: Vector3, b: Vector3, c: Vector3) =>
          (b.y - a.y) * (c.z - a.z) - (c.y - a.y) * (b.z - a.z);
        const total = area(p, q, r);
        weights
          .set(area(hit, q, r), area(hit, r, p), area(hit, p, q))
          .divideScalar(total);
      }
      expect(face, name + " socket on side " + side).toBeGreaterThanOrEqual(0);
      const surface = new Vector3();
      const head = asset.scene.getObjectByName("Head")!;
      const at = (t: number) => {
        mixer.setTime(t + 1 / 24);
        asset.scene.updateMatrixWorld(true);
        surface.setScalar(0);
        for (let corner = 0; corner < 3; corner++) {
          mesh.getVertexPosition(index.getX(face + corner), p);
          surface.addScaledVector(p, weights.getComponent(corner));
        }
        return mesh.localToWorld(surface);
      };
      action.stop();
      const rest = at(0);
      expect(rest.x * side, name).toBeGreaterThan(0);
      expect(
        Math.hypot(rest.y - y, rest.z - z),
        name + " eye centre",
      ).toBeLessThan(radius * 0.22);
      const origin = head.worldToLocal(rest.clone());
      action.play();
      for (let j = 1; j < 10; j++) {
        const tracked = head.worldToLocal(
          at(((asset.animations[0].duration - 1 / 24) * j) / 10),
        );
        expect(
          tracked.distanceTo(origin),
          name + " socket moved off the head",
        ).toBeLessThan(0.28 * radius);
      }
    }
  }
});

test("eye patches on the reef fish and birds lie over both sides of the rendered head", async () => {
  const env = environment();
  for (const kind of [
    "clownfish",
    "sardine",
    "idol",
    "parrotfish",
    "butterflyfish",
    "macaw",
    "toucan",
    "conure",
    "hummingbird",
  ] as const) {
    const { asset } = await rigFixture(kind);
    asset.scene.updateMatrixWorld(true);
    const mesh = (asset.scene.getObjectByName("near") ??
      asset.scene.getObjectByProperty("isMesh", true)) as Mesh;
    const geo = mesh.geometry,
      pos = geo.attributes.position;
    const mat = animalMaterial(
      { geometry: geo, color: new Texture(), normal: null },
      kind,
      env,
    );
    const patch = mat.uniforms.socket?.value as Vector4;
    expect(patch, kind).toBeDefined();
    const box = new Box3().setFromObject(mesh),
      center = box.getCenter(new Vector3());
    const length = box.getSize(new Vector3()).z;
    const p = new Vector3();
    const distance = [Infinity, Infinity];
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i)
        .applyMatrix4(mesh.matrixWorld)
        .sub(center)
        .divideScalar(length);
      // The scarlet macaw's scan already has its head turned to the side.
      const back = kind === "macaw" ? p.z < 0.39 : p.x < 0;
      const at =
        back && kind === "macaw" ? mat.uniforms.farSocket.value : patch;
      const x = kind === "macaw" ? p.x : p.z;
      const gap = Math.hypot((x - at.x) / at.z, (p.y - at.y) / at.w);
      distance[+back] = Math.min(distance[+back], gap);
    }
    expect(Math.max(...distance), kind).toBeLessThan(1.32);
  }
});

test("swifts and coastal birds have a head with eyes and a bill, and lean into their flight", () => {
  const env = environment(),
    camera = new PerspectiveCamera(65, 1.56, 0.04, 110);
  for (const coast of [true, false]) {
    const scene = new Scene();
    const update = coast
      ? seabirds(scene, env)
      : swifts(scene, env, camera, () => {});
    const group = scene.children[0] as InstancedMesh;
    const shader = group.material as ShaderMaterial;
    const eye = shader.uniforms.socket?.value as Vector4;
    expect(eye, coast ? "coastal flock" : "swifts").toBeDefined();
    const geo = group.geometry;
    const { position, info } = geo.attributes;
    let bill = 0;
    for (let i = 0; i < position.count; i++)
      if (info.getX(i) === 3) bill = Math.max(bill, position.getZ(i));
    expect(bill).toBeGreaterThan(eye.x + eye.z);
    const v = new Vector3(),
      d = new Vector3(),
      m = new Matrix4();
    const last = Array.from({ length: group.count }, () => new Vector3());
    let worst = 0;
    for (let i = 0; i <= 480; i++) {
      update({
        p: coast ? 6 : 2,
        time: i / 60,
        still: false,
        activity: 0,
        pointerX: 0,
        pointerY: 0,
      });
      for (let j = 0; j < last.length; j++) {
        group.getMatrixAt(j, m);
        v.setFromMatrixPosition(m).sub(last[j]);
        d.set(0, 0, 1).transformDirection(m);
        if (i) worst = Math.max(worst, v.angleTo(d));
        last[j].setFromMatrixPosition(m);
      }
    }
    expect(worst).toBeLessThan(0.084);
  }
});
