import { OrthographicCamera, type Scene } from "three";
import type { Environment } from "./core";
import { drawShadow, shadowTarget, type ShadowRenderer } from "./shadow-map";

export const contactLayer = 6;
const width = 6.4;
const height = 12;

// Skylight can reach below the canopy even where direct sun cannot.
// Restrict the overhead view to animals in the next few steps. The
// terrain, foliage and the distant reef never enter this pass.
export function skylight(
  renderer: ShadowRenderer,
  env: Environment,
  compact: boolean,
) {
  const size = compact ? 320 : 448;
  const target = shadowTarget(size, false);
  const half = width / 2,
    step = width / size;
  const light = new OrthographicCamera(-half, half, half, -half, 0, height);
  light.layers.set(contactLayer);
  light.rotation.x = -Math.PI / 2;
  const snap = (n: number) => Math.round(n / step) * step;
  return (scene: Scene) => {
    const eye = env.visitorPosition.value;
    light.position.set(snap(eye.x), eye.y + height / 2, snap(eye.z - 2.48));
    light.updateMatrixWorld();
    env.contactProjection.value.multiplyMatrices(
      light.projectionMatrix,
      light.matrixWorldInverse,
    );
    drawShadow(renderer, env, scene, light, target);
    env.contactAtlas.value = target.depthTexture;
  };
}

export const skylightGLSL = `
uniform highp sampler2D contactAtlas;
uniform mat4 contactProjection;
float covered(vec3 q,vec2 offset){
  float gap=(q.z-textureLod(contactAtlas,q.xy+offset,0.).r)*${height}.;
  return smoothstep(.009,.036,gap)*(1.-smoothstep(.078,.58,gap));
}
float blockedSky(vec3 point,vec2 axis){
  vec3 world=eye+mat3(rotation)*point;
  vec3 q=(contactProjection*vec4(world,1.)).xyz*.5+.5;
  float edge=max(abs(q.x-.5),abs(q.y-.5));
  if(edge>=.5||q.z<.0||q.z>1.)return 0.;
  // A tight contact core and a diffuse outer disk. The depth-aware
  // lighting reconstruction filters the rotated taps at leaf edges.
  vec2 a=axis*(.018/${width}), b=vec2(-a.y,a.x);
  float nearShade=covered(q,vec2(.0))*2.+covered(q,a)+covered(q,-a)+covered(q,b)+covered(q,-b);
  vec2 c=(a+b)*1.95,d=(a-b)*1.95;
  float wide=covered(q,c)+covered(q,-c)+covered(q,d)+covered(q,-d);
  return (.041*nearShade+.022*wide)*(1.-smoothstep(.364,.499,edge));
}
`;
