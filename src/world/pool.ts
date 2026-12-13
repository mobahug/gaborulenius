import {
  DoubleSide,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { poolBed } from "./pool-bed";
import type { Resources } from "./resources";
import { waterGLSL, waves } from "./water-shader";
import { surface } from "./mesh";
import { commonGLSL, type Environment } from "./core";
import { lightingGLSL } from "./sun";
import { waterY } from "./route";
import { bands } from "./waterline";
import { aim, newPress } from "./observe";
import type { Frame } from "../scene/timeline";

// Each disturbance is anchored at the intersection of the pointer ray with
// the pool. Let its wavefront travel outwards even after the eye has moved.
export type Ripple = (
  x: number,
  z: number,
  time: number,
  strength: number,
) => void;
function disturbances(ripple: Ripple) {
  let seen = 0,
    last = -1,
    previousX = 0,
    previousY = 0;
  const dir = new Vector3();
  return (cam: PerspectiveCamera, f: Frame) => {
    if (
      f.still ||
      (!f.cursor && !newPress(f, seen)) ||
      (f.wetPress && f.time - (f.pressTime ?? -2) < 0.68)
    )
      return;
    const touch = newPress(f, seen);
    const moved = Math.hypot(
      (previousX - f.pointerX) * cam.aspect,
      previousY - f.pointerY,
    );
    if (!touch && (f.time - last < 0.12 || moved < 0.068 || f.activity < 0.34))
      return;
    if (touch) seen = f.press!;
    previousX = f.pointerX;
    previousY = f.pointerY;
    aim(dir, cam, f, touch);
    if (dir.y > -0.011) return;
    const distance = (waterY - cam.position.y) / dir.y;
    if (distance < 0.03 || distance > 21) return;
    const point = dir.multiplyScalar(distance).add(cam.position);
    if (f.p < 1.764 && Math.abs(point.x) < 1.07) return;
    if (f.p < 1.718 && point.z > 0) return;
    ripple(
      point.x,
      point.z,
      f.time,
      (touch ? 1 : 0.386) * Math.min(1.59, 0.52 + distance * 0.124),
    );
    last = f.time;
    if (touch) f.sound?.("drop", f.hitX ?? 0);
  };
}
export function pool(
  env: Environment,
  renderer: WebGLRenderer,
  res: Resources,
) {
  const beds: ReturnType<typeof poolBed>[] = [];
  function prepare(trail: Scene, beach: Scene) {
    beds.push(poolBed(renderer, trail, false), poolBed(renderer, beach, true));
  }
  const mirror = new WebGLRenderTarget(1, 1);
  const rings = Array.from({ length: 6 }, () => new Vector4(0, 0, -6, 0));
  let index = 0;
  const ripple: Ripple = (x, z, time, strength) => {
    rings[index].set(x, z, time, strength);
    index = (index + 1) % rings.length;
  };
  const touch = disturbances(ripple);
  const disturbed = { value: false };
  const lens = new PerspectiveCamera();
  const sceneToMirror = new Matrix4();
  const water = new Mesh(
    surface(113, 153, (u, v) => {
      const x = (u - 0.5) * 2;
      return [
        (x + 6.6 * x * x * x) * 8,
        waterY,
        3 - v * (9 + v * v * 96.4),
        u,
        v,
      ];
    }),
    new ShaderMaterial({
      uniforms: {
        ...env,
        bottomMap: { value: beds[0] },
        gravel: { value: res.get("gravel") },
        disturbed,
        rings: { value: rings },
        reflection: { value: mirror.texture },
        sceneToMirror: { value: sceneToMirror },
      },
      side: DoubleSide,
      vertexShader:
        commonGLSL +
        waves +
        `
      varying vec3 vWorld;
      void main(){
        vec3 p=position;
        p.z+=cameraPosition.z;
        float reach=distance(p.xz,cameraPosition.xz);
        float amount=smoothstep(.058,.367,cameraPosition.y+5.33);
        p.y+=wake(p.xz)*(.42+.58*amount)*(1.-smoothstep(27.,60.,reach));
        vWorld=p;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }
    `,
      fragmentShader: commonGLSL + lightingGLSL + waterGLSL,
    }),
  );
  water.layers.set(1);
  water.frustumCulled = false;
  water.renderOrder = 10;
  const forward = new Vector3(),
    up = new Vector3();
  let last = -1,
    previous = new Vector3(1e3, 1e3, 1e3);
  function draw(scene: Scene, cam: PerspectiveCamera, f: Frame) {
    if (water.parent !== scene) scene.add(water);
    const p = env.place.value;
    const crossing = p < 1.713;
    // Even the first steps can glimpse the pool between the leaves.
    // Once every visible air ray points above the highest possible crest,
    // the moving waterline hides both the pool and its reflection.
    const bottom = bands(p).dryStart * 2 - 1;
    const m = cam.matrixWorld.elements,
      projection = cam.projectionMatrix.elements;
    const lowRay =
      (bottom * m[5]) / projection[5] - Math.abs(m[1] / projection[0]) - m[9];
    const crest = waterY + (p < 4 ? 0.063 : 0.156);
    water.visible = cam.position.y < crest || lowRay < 0.003;
    if (!water.visible) return;
    water.material.uniforms.bottomMap.value = beds[p > 4 ? 1 : 0];
    touch(cam, f);
    const ratio = 0.374;
    disturbed.value = rings.some((r) => r.w > 0 && f.time - r.z < 2.65);
    const age = Math.abs(env.seconds.value - last);
    // Reproject the last reflection each frame. Rendering a new reflection
    // less often is imperceptible for rippled water several metres below.
    const mw = Math.ceil(env.screen.value.x * ratio),
      mh = Math.ceil(env.screen.value.y * ratio);
    if (
      mirror.width === mw &&
      mirror.height === mh &&
      age < (crossing ? 0.115 : 0.042) &&
      previous.distanceToSquared(cam.position) < (crossing ? 0.395 : 0.068)
    )
      return;
    last = env.seconds.value;
    previous.copy(cam.position);
    mirror.setSize(mw, mh);
    // Project rays from the eye mirrored across the horizontal water plane.
    // The projected UV automatically compensates the flipped view basis.
    lens.layers.enable(1);
    lens.projectionMatrix.copy(cam.projectionMatrix);
    lens.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    lens.position.copy(cam.position);
    lens.position.y = 2 * waterY - cam.position.y;
    cam.getWorldDirection(forward);
    forward.y *= -1;
    up.setFromMatrixColumn(cam.matrixWorld, 1);
    up.y *= -1;
    lens.up.copy(up);
    lens.lookAt(forward.add(lens.position));
    lens.updateMatrixWorld();
    sceneToMirror.multiplyMatrices(
      lens.projectionMatrix,
      lens.matrixWorldInverse,
    );
    env.reflecting.value = true;
    water.visible = false;
    renderer.setRenderTarget(mirror);
    renderer.render(scene, lens);
    water.visible = true;
    env.reflecting.value = false;
  }
  return { water, draw, prepare, ripple };
}
