import { drawShadow, shadowTarget, type ShadowRenderer } from "./shadow-map";
import {
  LinearMipmapLinearFilter,
  OrthographicCamera,
  Scene,
  Vector3,
} from "three";
import { smooth } from "../lib/math";
import type { Environment } from "./core";
import type { Instances } from "./instances";

// The shelf doesn't change shape. Draw the coral, pebbles and boulders once
// from the direction of the refracted sun. Only the caustics move each frame.
export function bakeReefLight(
  renderer: ShadowRenderer,
  env: Environment,
  reefs: Instances[],
  compact: boolean,
) {
  const size = compact ? 640 : 960;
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
  const copies = reefs.map((batch) => batch.add(blockers));
  drawShadow(renderer, env, blockers, light, target, "static");
  // Release the temporary instance buffers. The main view continues to
  // use the shared geometry and its own frustum-culled batches.
  for (const copy of copies) copy?.dispose();
  env.reefDepth.value = target.depthTexture;
}

// The articulated bodies cast moving shadows into the water. Isolate
// their layer so the static reef is never resubmitted for this camera.
export const swimmerLayer = 4;
const near = 0.1,
  far = 93;
export function swimmerShadows(
  renderer: ShadowRenderer,
  env: Environment,
  scene: Scene,
  compact: boolean,
) {
  const size = compact ? 512 : 704;
  const target = shadowTarget(size);
  // Depth gives precise contact. Keep coverage and mean blocker depth
  // in the same pass's colour buffer to filter distant penumbrae.
  target.texture.generateMipmaps = true;
  target.texture.minFilter = LinearMipmapLinearFilter;
  const light = new OrthographicCamera(-16, 16, 16, -16, near, far);
  light.layers.set(swimmerLayer);
  const center = new Vector3(),
    axis = new Vector3();

  return {
    // Schools need the light frustum before they fill the instance buffers.
    aim(eye: Vector3) {
      if (env.dark.value >= 0.995) return;
      // Look farther down the channel at water entry, tighten over
      // the sand, then frame the pod approaching from the right.
      const distance = -eye.z;
      const open = smooth(10.5, 20.5, distance);
      const entry = 1 - smooth(3, 10, distance);
      const pod = open * (1 - smooth(24, 36, distance));
      const radius = 9.2 + 9.4 * open;
      light.left = light.bottom = -radius;
      light.right = light.top = radius;
      light.updateProjectionMatrix();
      center.set(
        eye.x + 1.94 * pod,
        Math.max(-17, eye.y),
        eye.z - 6.3 - 3.1 * entry - 8.6 * open,
      );
      light.position.copy(center).addScaledVector(env.sun.value, 46);
      light.lookAt(center);

      // Snap along the two light axes. Breathing and small camera steps
      // must not move shadows by a fraction of a texel on a still surface.
      const texel = (2 * radius) / size;
      env.swimmerTexel.value = texel;
      for (let i = 0; i < 2; i++) {
        axis.set(1 - i, i, 0).applyQuaternion(light.quaternion);
        const d = light.position.dot(axis);
        light.position.addScaledVector(axis, Math.round(d / texel) * texel - d);
      }
      light.updateMatrixWorld();
      env.swimmerProjection.value.multiplyMatrices(
        light.projectionMatrix,
        light.matrixWorldInverse,
      );
    },
    draw() {
      if (env.dark.value >= 0.995) return;
      env.swimmerDepth.value = null;
      env.swimmerBlockers.value = null;
      drawShadow(renderer, env, scene, light, target);
      env.swimmerDepth.value = target.depthTexture;
      env.swimmerBlockers.value = target.texture;
    },
  };
}

export const swimmerLightGLSL = `
uniform highp sampler2DShadow swimmerDepth;
uniform mat4 swimmerProjection;
float reach(vec2 uv){
  float edge=max(abs(uv.x-.5),abs(uv.y-.5));
  return (1.-smoothstep(.392,.493,edge))*(1.-smoothstep(.72,.99,dark));
}`;

export const reefLightGLSL =
  swimmerLightGLSL +
  `
uniform bool baking;
uniform sampler2D swimmerBlockers;
uniform float swimmerTexel;
// Centre the useful depth range on the light's focal plane. Filtering
// premultiplied depth and coverage keeps thin bodies distinct from sky.
vec4 blocker(){
  return vec4(gl_FragCoord.z*2.-.5,1.,0.,1.);
}
float swimmerShadow(vec3 p,vec3 shape){
  #ifdef SWIMMER
    // A receiver on the rig needs a small offset. The seabed cannot
    // cast into this map, so its shadow can meet the animal exactly.
    p+=swimmerTexel*(shape*.84+sun*.63);
  #endif
  vec3 q=(swimmerProjection*vec4(p,1.)).xyz*.5+.5;
  float weight=reach(q.xy);
  if(weight<=.0)return 1.;
  float contact=1.-texture(swimmerDepth,q);
  vec2 mean=textureLod(swimmerBlockers,q.xy,1.63).rg;
  if(mean.g<.004)return 1.-contact*weight;
  float depth=.25+.5*mean.r/mean.g;
  float gap=max(0.,q.z-depth)*${far - near};
  // Spread the shadow cone with distance through the water. Retain the
  // depth comparison for contact and overlapping fins on the same body.
  float footprint=.012*gap/max(.001,swimmerTexel);
  float level=clamp(log2(1.+footprint),0.,2.85);
  float wide=textureLod(swimmerBlockers,q.xy,level).g;
  float softness=smoothstep(.32,1.82,footprint);
  float shade=mix(contact,wide,.92*softness);
  return 1.-weight*shade*(1.-.49*smoothstep(.62,10.,gap));
}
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
