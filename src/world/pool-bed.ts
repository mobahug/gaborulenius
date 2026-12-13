import {
  DoubleSide,
  Mesh,
  OrthographicCamera,
  ShaderMaterial,
  WebGLRenderTarget,
  type Scene,
  type WebGLRenderer,
} from "three";
import { vRock } from "./earth";
import { waterY } from "./route";

// Cache a height and normal map of the real pool floor before the walking
// camera starts culling its rocks. Reflection and refraction have different
// viewpoints. The latter needs only this overhead view for the whole walk.
export function poolBed(renderer: WebGLRenderer, scene: Scene, coast: boolean) {
  const span = coast ? 42 : 81;
  const bed = new WebGLRenderTarget(640, span * 20);
  const view = new OrthographicCamera(-16, 16, span / 2, -span / 2, 0.01, 48);
  view.position.set(0, 27, 5 - span / 2);
  view.up.set(0, 0, -1);
  view.lookAt(0, waterY, view.position.z);
  view.layers.set(3);
  scene.traverse((item) => {
    if (item instanceof Mesh && item.material.name === "geology")
      item.layers.enable(3);
  });
  const encode = new ShaderMaterial({
    side: DoubleSide,
    vertexShader: vRock,
    fragmentShader: `
    varying vec3 vWorld,vN;
    void main(){
      vec3 n=normalize(vN);
      float depth=clamp((${waterY}-vWorld.y+.37)*.25,0.,1.);
      gl_FragColor=vec4(n*.5+.5,depth);
    }`,
  });
  const previous = renderer.getRenderTarget();
  scene.overrideMaterial = encode;
  renderer.setRenderTarget(bed);
  renderer.render(scene, view);
  renderer.setRenderTarget(previous);
  scene.overrideMaterial = null;
  encode.dispose();
  return bed.texture;
}

export const refractionGLSL = `
uniform sampler2D bottomMap,gravel;
vec4 poolFloor(vec2 p){
  if(abs(p.x)>15.911||p.y< -75.9+39.*dark||p.y>4.9)return vec4(.5,1.,.5,1.);
  vec2 uv=vec2(.5+p.x/32.,(5.-p.y)/mix(81.,42.,dark));
  return texture2D(bottomMap,uv);
}
float metresBelow(vec4 tex){return tex.a*4.-.37;}

// Intersect a refracted ray with the shelf. Correcting once against the
// sampled height gives contact at the banks without a ray-marching pass.
vec3 throughWater(vec3 p,vec3 n,vec3 eye,float depth,float light,float spray){
  vec3 ray=refract(-eye,n,.7516);
  vec2 travel=ray.xz/max(.33,-ray.y);
  vec2 first=p.xz+travel*depth;
  float floorY=metresBelow(poolFloor(first));
  float d=max(.032,min(depth*1.67,mix(depth,floorY,.55)));
  float path=d*length(vec3(1.,travel));
  vec2 sampleAt=p.xz+travel*d;
  vec3 normal=poolFloor(sampleAt).rgb*2.-1.;
  vec3 gravelColor=texture2D(gravel,sampleAt*.531).rgb;
  vec3 strata=texture2D(gravel,sampleAt.yx*.271+vec2(.381,.768)).rgb;
  vec3 bottom=mix(gravelColor,strata,.29);
  float ca=caustic(vec3(sampleAt.x,-d,sampleAt.y));
  float nl=max(0.,dot(normal,sun));
  bottom*=vec3(.601,.739,.673)*(.521+.677*light+.33*nl);
  bottom+=vec3(.291,.415,.264)*ca*light*max(.3,normal.y);
  vec3 absorption=mix(vec3(1.82,.748,.746),vec3(1.16,.877,.691),dark);
  vec3 transmission=exp(-path*absorption);
  float opening=1.-smoothstep(3.,11.,abs(p.x));
  vec3 fresh=vec3(.017,.541,.488)*(.637+.316*light+.212*opening);
  vec3 sea=vec3(.045,.127,.164);
  vec3 medium=mix(fresh,sea,dark);
  bottom*=mix(vec3(1.),vec3(.328,.393,.465),dark);
  vec3 visible=mix(medium,bottom,transmission);
  return visible+vec3(.093,.246,.233)*spray;
}
`;
