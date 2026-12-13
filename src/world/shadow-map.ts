import {
  DepthTexture,
  LessEqualCompare,
  LinearFilter,
  WebGLRenderTarget,
  type Camera,
  type Material,
  type Scene,
  type WebGLRenderer,
} from "three";
import type { Environment } from "./core";

export type ShadowRenderer = Pick<
  WebGLRenderer,
  "getRenderTarget" | "setRenderTarget" | "render"
>;

export function shadowTarget(size: number) {
  const depth = new DepthTexture(size, size);
  depth.compareFunction = LessEqualCompare;
  depth.minFilter = depth.magFilter = LinearFilter;
  return new WebGLRenderTarget(size, size, { depthTexture: depth });
}

// Keep the caller's render target intact. Animated silhouettes use their
// own vertex shaders, while static blockers can use a depth-only override.
export function drawShadow(
  renderer: ShadowRenderer,
  env: Environment,
  scene: Scene,
  light: Camera,
  target: WebGLRenderTarget,
  override: Material | null = null,
) {
  const previous = renderer.getRenderTarget(),
    material = scene.overrideMaterial,
    baking = env.baking.value;
  try {
    scene.overrideMaterial = override;
    env.baking.value = true;
    renderer.setRenderTarget(target);
    renderer.render(scene, light);
  } finally {
    renderer.setRenderTarget(previous);
    scene.overrideMaterial = material;
    env.baking.value = baking;
  }
}
