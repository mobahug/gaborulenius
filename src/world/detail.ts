import {
  BufferGeometry,
  InstancedBufferAttribute,
  type InstancedMesh,
  ShaderMaterial,
} from "three";
import { smooth } from "../lib/math";

// Transition in metres over several steps. A large object retains detail
// further from the eye. Both resolutions are fully opaque depth writers.
export function detailMix(distance: number, changeAt: number, radius: number) {
  const middle = changeAt + 2.7 * radius;
  const half = Math.min(3.2, 0.213 * middle + 0.371);
  return smooth(middle - half, middle + half, distance);
}

export function visibility(distance: number, limit: number, radius: number) {
  if (!Number.isFinite(limit)) return 1;
  const edge = limit + 1.6 * radius;
  return 1 - smooth(edge - Math.min(6, 0.213 * edge + 0.782), edge, distance);
}

export const coverFragment = `
#ifdef BLEND_DETAIL
 varying float vCover;
#endif
void cover(){
 #ifdef BLEND_DETAIL
   if(abs(vCover)<1.){
     // Adjacent representations use complementary samples. Occluded
     // layers cannot shine through, even at the middle of a transition.
     float h=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
     if(vCover>0.?h>=vCover:h<1.+vCover)discard;
   }
 #endif
}
`;

// One extra scalar per instance, independent of tint and object transform.
// The underlying vertex and index buffers are shared with the shadow pass.
export function coverage(mesh: InstancedMesh) {
  const material = mesh.material;
  if (!(material instanceof ShaderMaterial)) return;
  const view = new BufferGeometry();
  const geometry = mesh.geometry;
  view.index = geometry.index;
  Object.assign(view.attributes, geometry.attributes);
  const data = new InstancedBufferAttribute(
    new Float32Array(mesh.instanceMatrix.count).fill(1),
    1,
  );
  view.setAttribute("instanceCover", data);
  mesh.geometry = view;
  mesh.material = new ShaderMaterial({
    name: material.name,
    side: material.side,
    uniforms: material.uniforms,
    defines: { ...material.defines, BLEND_DETAIL: 1 },
    vertexColors: material.vertexColors,
    vertexShader: material.vertexShader,
    fragmentShader: material.fragmentShader,
  });
  return data;
}
