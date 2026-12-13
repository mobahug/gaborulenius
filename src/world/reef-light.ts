import { drawShadow, shadowTarget, type ShadowRenderer } from "./shadow-map";
import {
  DoubleSide,
  MeshDepthMaterial,
  OrthographicCamera,
  Scene,
  Vector3,
} from "three";
import type { Environment } from "./core";
import type { Instances } from "./instances";

// The shelf doesn't change shape. Draw the coral, pebbles and boulders once
// from the direction of the refracted sun. Only the caustics move each frame.
export function bakeReefLight(
  renderer: ShadowRenderer,
  env: Environment,
  reefs: Instances[],
) {
  const size = innerWidth < 700 ? 640 : 960;
  const target = shadowTarget(size);
  const light = new OrthographicCamera(-8, 8, 11, -11, 0.1, 65);
  const pivot = new Vector3(0, -5, -11);
  light.position.set(0.13, 0.91, -0.601).multiplyScalar(29).add(pivot);
  light.lookAt(pivot);
  light.updateMatrixWorld();
  env.reefProjection.value.multiplyMatrices(
    light.projectionMatrix,
    light.matrixWorldInverse,
  );

  const blockers = new Scene();
  const depthOnly = new MeshDepthMaterial({
    side: DoubleSide,
    colorWrite: false,
  });
  const copies = reefs.map((batch) => batch.add(blockers));
  drawShadow(renderer, env, blockers, light, target, depthOnly);
  // Release the temporary instance buffers. The main view continues to
  // use the shared geometry and its own frustum-culled batches.
  for (const copy of copies) copy?.dispose();
  depthOnly.dispose();
  env.reefDepth.value = target.depthTexture;
}

// The articulated bodies cast moving shadows into the water. Isolate
// their layer so the static reef is never resubmitted for this camera.
export const swimmerLayer = 4;
export function swimmerShadows(
  renderer: ShadowRenderer,
  env: Environment,
  scene: Scene,
  compact = innerWidth < 700,
) {
  const target = shadowTarget(compact ? 448 : 640);
  const light = new OrthographicCamera(-16, 16, 16, -16, 0.1, 93);
  light.layers.set(swimmerLayer);
  const center = new Vector3();
  return (eye: Vector3) => {
    if (env.dark.value > 0.995) return;
    center.set(0, Math.max(-10, eye.y), eye.z - 12.47);
    light.position.copy(center).addScaledVector(env.sun.value, 46);
    light.lookAt(center);
    light.updateMatrixWorld();
    env.swimmerProjection.value.multiplyMatrices(
      light.projectionMatrix,
      light.matrixWorldInverse,
    );
    env.swimmerDepth.value = null;
    drawShadow(renderer, env, scene, light, target);
    env.swimmerDepth.value = target.depthTexture;
  };
}

export const swimmerLightGLSL = `
uniform highp sampler2DShadow swimmerDepth;
uniform mat4 swimmerProjection;
float sunPath(vec3 point){
  vec3 q=(swimmerProjection*vec4(point,1.)).xyz*.5+.5;
  float edge=max(abs(q.x-.5),abs(q.y-.5));
  float influence=(1.-smoothstep(.392,.493,edge))*(1.-smoothstep(.72,.99,dark));
  return mix(1.,texture(swimmerDepth,q),influence);
}`;

export const reefLightGLSL =
  swimmerLightGLSL +
  `
uniform bool baking;
uniform highp sampler2DShadow reefDepth;
uniform mat4 reefProjection;
float transmission(vec3 p,vec3 n){
  if(place>3.86 || p.z < -27.) return 1.;
  vec3 coord=(reefProjection*vec4(p+.018*n+vec3(.003,.018,-.012),1.)).xyz*.5+.5;
  float edge=max(abs(coord.x-.5),abs(coord.y-.5));
  if(edge>=.5)return 1.;
  vec2 stepSize=1./vec2(textureSize(reefDepth,0));
  float visibility=.25*(
    texture(reefDepth,coord+vec3(vec2(.4,.9)*stepSize,0.))+
    texture(reefDepth,coord+vec3(vec2(-.9,.4)*stepSize,0.))+
    texture(reefDepth,coord+vec3(vec2(-.4,-.9)*stepSize,0.))+
    texture(reefDepth,coord+vec3(vec2(.9,-.4)*stepSize,0.))
  );
  return mix(visibility,1.,max(smoothstep(.35,.5,edge),smoothstep(3.41,3.86,place)));
}`;
