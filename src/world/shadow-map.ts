import {
  DepthTexture,
  LessEqualCompare,
  LinearFilter,
  NearestFilter,
  WebGLRenderTarget,
  type Camera,
  MeshDepthMaterial,
  DoubleSide,
  type Scene,
  type WebGLRenderer,
} from "three";
import type { Environment } from "./core";

export type ShadowRenderer = Pick<
  WebGLRenderer,
  "getRenderTarget" | "setRenderTarget" | "render"
>;

export function shadowTarget(size: number, compare = true) {
  const depth = new DepthTexture(size, size);
  depth.compareFunction = compare ? LessEqualCompare : null;
  depth.minFilter = depth.magFilter = compare ? LinearFilter : NearestFilter;
  return new WebGLRenderTarget(size, size, { depthTexture: depth });
}

// The same instanced depth program bakes the trail, beach and reef.
// Releasing it after the first bake forces an expensive re-link just
// as the visitor starts walking. Scope reuse to this WebGL renderer.
const surfaces = new WeakMap<ShadowRenderer, MeshDepthMaterial>();
function surfaceDepth(renderer: ShadowRenderer) {
  let material = surfaces.get(renderer);
  if (!material) {
    material = new MeshDepthMaterial({ side: DoubleSide, colorWrite: false });
    surfaces.set(renderer, material);
  }
  return material;
}

// Keep the caller's render target intact. Animated silhouettes use their
// own vertex shaders, while static blockers can use a depth-only override.
export function drawShadow(
  renderer: ShadowRenderer,
  env: Environment,
  scene: Scene,
  light: Camera,
  target: WebGLRenderTarget,
  pass: "static" | "animated" = "animated",
) {
  const previous = renderer.getRenderTarget(),
    material = scene.overrideMaterial,
    baking = env.baking.value;
  try {
    scene.overrideMaterial = pass === "static" ? surfaceDepth(renderer) : null;
    env.baking.value = true;
    renderer.setRenderTarget(target);
    renderer.render(scene, light);
  } finally {
    renderer.setRenderTarget(previous);
    scene.overrideMaterial = material;
    env.baking.value = baking;
  }
}
