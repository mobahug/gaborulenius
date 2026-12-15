import {
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  Vector3,
  type Texture,
  WebGLRenderTarget,
} from "three";
import { poolBeds, type WaterRenderer } from "./pool-bed";
import type { Resources } from "./resources";
import { waterGLSL, waves } from "./water-shader";
import { surgeGLSL } from "./plunge-waves";
import { surface } from "./mesh";
import { commonGLSL, type Environment } from "./core";
import { lightingGLSL } from "./sun";
import { waterY } from "./route";
import { bands } from "./waterline";
import { splashes } from "./splashes";
import { wavePatchGLSL } from "./wave-patch";
import type { Frame } from "../scene/timeline";

export function pool(
  env: Environment,
  renderer: WaterRenderer,
  res: Pick<Resources, "get">,
) {
  let beds: Texture[] = [];
  async function prepare(trail: Scene, beach: Scene) {
    beds = await poolBeds(renderer, trail, beach);
  }
  const mirror = new WebGLRenderTarget(1, 1);
  const interaction = splashes(env);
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
        foamMap: { value: res.get("aeration") },
        gravel: { value: res.get("gravel") },
        ...interaction.uniforms,
        reflection: { value: mirror.texture },
        sceneToMirror: { value: sceneToMirror },
      },
      side: DoubleSide,
      vertexShader:
        commonGLSL +
        waves +
        surgeGLSL +
        wavePatchGLSL +
        `
      varying vec3 vWorld;
      void main(){
        vec3 p=position;
        p.z+=cameraPosition.z;
        float reach=distance(p.xz,cameraPosition.xz);
        float amount=smoothstep(.058,.367,cameraPosition.y+5.33);
        p.y+=(wake(p.xz)+plunge(p.xz))*(.42+.58*amount)*(1.-smoothstep(27.,60.,reach));
        p.y+=disturbance(p.xz).x*.68;
        vWorld=p;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }
    `,
      fragmentShader: commonGLSL + lightingGLSL + waterGLSL,
    }),
  );
  water.layers.set(1);
  water.add(interaction.drops);
  water.frustumCulled = false;
  water.renderOrder = 10;
  const forward = new Vector3(),
    up = new Vector3();
  let last = -1,
    previous = new Vector3(1e3, 1e3, 1e3);
  function update(cam: PerspectiveCamera, f: Frame) {
    const p = f.p;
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
    if (water.visible) interaction.update(cam, f);
  }
  function draw(scene: Scene, cam: PerspectiveCamera, f: Frame) {
    if (water.parent !== scene) scene.add(water);
    if (!water.visible) return;
    const crossing = f.p < 1.713;
    const dusk = f.p > 4;
    water.material.uniforms.bottomMap.value = beds[dusk ? 1 : 0];
    const ratio = 0.374;
    const age = Math.abs(env.seconds.value - last);
    // Reproject the last reflection each frame. Rendering a new reflection
    // less often is imperceptible for rippled water several metres below.
    const mw = Math.ceil(env.screen.value.x * ratio),
      mh = Math.ceil(env.screen.value.y * ratio);
    const resized = mirror.width !== mw || mirror.height !== mh;
    const switched = mirror.texture.generateMipmaps !== dusk;
    if (
      !resized &&
      !switched &&
      age < (crossing ? 0.115 : 0.042) &&
      previous.distanceToSquared(cam.position) < (crossing ? 0.395 : 0.068)
    )
      return;
    last = env.seconds.value;
    previous.copy(cam.position);
    // Only the open ocean needs softer reflections in the distance.
    // Change the GPU allocation once on surfacing and keep a single
    // target. A resize already releases the old allocation.
    if (switched) {
      if (!resized) mirror.dispose();
      mirror.texture.generateMipmaps = dusk;
      mirror.texture.minFilter = dusk ? LinearMipmapLinearFilter : LinearFilter;
    }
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
  return {
    water,
    update,
    draw,
    prepare,
    ripple: interaction.skim,
    rippleHeight: interaction.height,
  };
}
