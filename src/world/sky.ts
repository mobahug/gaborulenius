import { Mesh, PlaneGeometry, Scene, ShaderMaterial } from "three";
import { commonGLSL, type Environment } from "./core";
import type { Resources } from "./resources";

// Orient each equirectangular cloud layer to the same solar azimuth that
// drives surface lighting, shadow projection and the planar reflection.
const skyGLSL = `
uniform sampler2D clouds;
vec3 skyColor(vec3 ray){
  vec2 forward=normalize(sun.xz);
  vec2 right=vec2(-forward.y,forward.x);
  vec3 local=vec3(dot(right,ray.xz),ray.y,dot(forward,ray.xz));
  float a=sat(dot(ray,sun));
  float t=seconds;
  vec3 sky;
  if(dark<.5){
    // Align the higher midday sun in the cloud map with the low light
    // filtering through the canopy. Only the sky rotates with the wind.
    local.yz=mat2(.913,-.408,.408,.913)*local.yz;
    float u=.6+.159155*atan(local.x,local.z)+.0041*sin(t*.036);
    float v=.63662*asin(clamp(local.y,.0,.999));
    sky=texture2D(clouds,vec2(u,clamp(v,.017,.981))).rgb;
    float veil=1.-smoothstep(.0,.176,ray.y);
    sky=mix(sky*vec3(1.046,1.02,.979),vec3(.959,.829,.679),veil*.748);
    sky+=vec3(.294,.171,.049)*pow(a,9.);
    sky+=vec3(.774,.561,.278)*pow(a,136.);
  }else{
    float angle=atan(local.x,local.z);
    float elevation=asin(clamp(ray.y,0.,.999));
    float latitude=.017+.521*elevation;
    float u=.65+.111*angle+sin(t*.026)*.007;
    float v=clamp(latitude,.023,.985);
    // Keep the full field of view above the photographed coastline.
    v=max(v,.187*smoothstep(.15,.21,abs(u-.667)));
    vec3 deck=texture2D(clouds,vec2(u,v)).rgb;
    float horizon=1.-smoothstep(-.037,.61,elevation);
    vec3 grade=mix(vec3(.64,.666,.83),vec3(1.13,.77,.624),horizon);
    sky=pow(deck,vec3(1.27,1.6,1.63))*grade;
    sky+=vec3(.104,.063,.078);
    vec3 haze=vec3(.956,.511,.327)*(.491+.509*pow(a,4.));
    sky=mix(sky,haze,.539*(1.-smoothstep(.001,.117,elevation)));
    sky+=vec3(.127,.049,.008)*pow(a,13.);
    sky+=vec3(.111,.193,.057)*pow(a,157.);
    sky+=vec3(1.,.876,.546)*pow(a,2341.)*.595;
    sky+=vec3(1.,.916,.819)*smoothstep(.999888,.999921,a);
  }
  return sky;
}
`;

export function sky(
  scene: Scene,
  env: Environment,
  res: Resources,
  dusk: boolean,
) {
  const plane = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: {
        ...env,
        clouds: { value: res.get(dusk ? "evening" : "day") },
      },
      depthWrite: false,
      vertexShader: `
      varying vec2 corner;
      void main(){corner=position.xy;gl_Position=vec4(position.xy,.9999999,1.);}
    `,
      fragmentShader:
        commonGLSL +
        skyGLSL +
        `
      varying vec2 corner;
      uniform bool baking;
      void main(){
        if(baking)discard;
        vec3 ray=normalize(vec3(corner*lens,-1.)*mat3(viewMatrix));
        gl_FragColor=vec4(skyColor(ray),1.);
      }
    `,
    }),
  );
  plane.frustumCulled = false;
  plane.renderOrder = 500;
  scene.add(plane);
}
