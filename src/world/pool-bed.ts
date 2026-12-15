import {
  DoubleSide,
  Mesh,
  OrthographicCamera,
  ShaderMaterial,
  WebGLRenderTarget,
  type Scene,
  type WebGLRenderer,
} from "three";
import { waitForGPU } from "./loading";
import { vRock } from "./earth";
import { waterY } from "./route";

export type WaterRenderer = Pick<
  WebGLRenderer,
  "render" | "getRenderTarget" | "setRenderTarget" | "getContext"
>;

// The floor at each end of the swim is static. Bake both normal and depth
// maps with one material so the shore reuses the lagoon's linked programs.
export async function poolBeds(
  renderer: WaterRenderer,
  trail: Scene,
  beach: Scene,
) {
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

  function capture(scene: Scene, span: number) {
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
    const previous = scene.overrideMaterial;
    scene.overrideMaterial = encode;
    try {
      renderer.setRenderTarget(bed);
      renderer.render(scene, view);
      return bed.texture;
    } finally {
      scene.overrideMaterial = previous;
    }
  }

  const previous = renderer.getRenderTarget();
  try {
    return [capture(trail, 81), capture(beach, 42)];
  } finally {
    // Restore the live target before yielding. The driver may still
    // have pending link queries when the last draw is submitted.
    renderer.setRenderTarget(previous);
    const gl = renderer.getContext();
    if ("fenceSync" in gl && !gl.isContextLost()) await waitForGPU(gl);
    encode.dispose();
  }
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
  bottom*=mix(vec3(.947,.969,.817),vec3(.601,.739,.673),dark)*(.563+.735*light+.33*nl);
  bottom+=vec3(.291,.415,.264)*ca*light*max(.3,normal.y);
  vec3 absorption=mix(vec3(1.476,.543,.427),vec3(1.16,.877,.691),dark);
  vec3 transmission=exp(-path*absorption);
  float opening=1.-smoothstep(3.,11.,abs(p.x));
  float current=texture2D(swell,p.xz*.052+vec2(.007,-.009)*seconds).r;
  float shallows=1.-smoothstep(.41,2.428,path+.416*current);
  vec3 fresh=mix(vec3(.014,.431,.461),vec3(.102,.713,.597),shallows);
  fresh*=(.541+.344*light+.208*opening+.276*current);
  fresh+=vec3(.026,.13,.114)*ca*light;
  vec3 sea=vec3(.045,.127,.164);
  vec3 medium=mix(fresh,sea,dark);
  bottom*=mix(vec3(1.),vec3(.328,.393,.465),dark);
  vec3 visible=mix(medium,bottom,transmission);
  return visible+vec3(.093,.246,.233)*spray;
}
`;
