import { Mesh, PlaneGeometry, Scene, ShaderMaterial } from "three";
import { commonGLSL, type Environment } from "./core";
import type { Resources } from "./resources";
import { twilightGLSL } from "./horizon";

// Orient each equirectangular cloud layer to the same solar azimuth that
// drives surface lighting, shadow projection and the planar reflection.
const skyGLSL =
  twilightGLSL +
  `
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
    float u=.648+.157*angle+sin(t*.026)*.007;
    // Sample a real range of elevations even near the horizon. Outside
    // the channel lift the field past the skyline in the cloud panorama.
    float flank=smoothstep(.151,.244,abs(u-.657));
    float v=.011+.637*elevation+.188*flank;
    vec3 deck=texture2D(clouds,vec2(u,min(v,.982))).rgb;
    float low=1.-smoothstep(.024,.538,elevation);
    vec3 grade=mix(vec3(.71,.804,.949),vec3(1.026,.804,.686),low);
    sky=pow(deck,vec3(1.206,1.367,1.343))*grade+vec3(.045,.037,.057);
    sky+=vec3(.099,.045,.016)*pow(a,11.);
    sky+=vec3(.126,.127,.057)*pow(a,172.);
    // Thin, wind-sheared cloud at lower altitude. Keep its silhouette
    // separate from the high deck so their relative motion is visible.
    float veil=texture2D(clouds,vec2(.544+.36*angle+.018*sin(.047*t),.148+elevation*1.79)).r;
    float streak=(1.-smoothstep(.608,.842,veil))*(1.-smoothstep(.068,.212,elevation));
    sky*=1.-streak*vec3(.073,.124,.088);
    // The first stars come out in the darkest part, high above the sun
    // and between the clouds. Each one keeps its own slow twinkle.
    float height=smoothstep(.27,.5,elevation)*(1.-smoothstep(.4,.53,dot(sky,vec3(.3,.5,.2))));
    if(height>0.){
      vec2 grid=vec2(angle*cos(elevation),elevation)*17.;
      vec2 cell=floor(grid);
      float pick=hash(cell+3.7);
      vec2 spot=.2+.6*vec2(hash(cell+11.3),hash(cell+29.1));
      float r=length(fract(grid)-spot);
      float width=max(.021,fwidth(grid.y)*.9);
      float star=step(.66,pick)*exp(-r*r/(width*width));
      sky+=vec3(.83,.87,1.)*star*height*(.3+.5*pick)*(.78+.22*sin(t*(.7+pick)+pick*90.));
    }
    float air=1.-exp(-max(.0,elevation-.001)*24.);
    sky=mix(seaMist(a),sky,air);
    // Resolve the solar limb and its narrow corona independently of
    // the angular resolution of the cloud texture.
    float radius=length(vec2(local.x,1.057*(ray.y-sun.y)));
    float limb=1.-smoothstep(.0106,.0121,radius);
    vec3 radiance=vec3(1.,.818,.471)*(.752*exp(-radius*58.)+.143*exp(-radius*17.));
    sky+=radiance*air+vec3(1.,.932,.728)*limb*(1.-.619*streak);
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
        gl_FragColor=vec4(skyColor(ray),1.-dark);
      }
    `,
    }),
  );
  plane.frustumCulled = false;
  plane.renderOrder = 500;
  scene.add(plane);
}
