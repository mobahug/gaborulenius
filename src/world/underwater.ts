import { swimmerLightGLSL } from "./reef-light";
// Sample incident sunlight along the submerged part of the view ray.
// The surface pattern lives in metres. Translating, turning or swimming
// towards the light changes the path through the same volume of water.
const pathGLSL = `
float wetLength(vec3 ray,float distanceToScene,float depth){
  return min(distanceToScene,max(.19,depth)/max(.0001,ray.y));
}
`;
export const volumeGLSL =
  pathGLSL +
  swimmerLightGLSL +
  `
uniform mat4 rotation,reefProjection;
uniform sampler2D focused;
uniform vec3 eye;
uniform highp sampler2DShadow reefDepth;
vec2 scatter(vec2 uv,float depth){
  vec3 dir=mat3(rotation)*vec3((uv*2.-1.)*lens,-1.);
  vec3 ray=normalize(dir);
  float limit=min(55.,wetLength(ray,depth*length(dir),-eye.y));
  // Distribute samples according to the integral of the extinction field.
  // This keeps detail near the eye even when looking out into open ocean.
  float falloff=.085-.047*ray.y;
  float fraction=1.-exp(-falloff*limit);
  // Stratify the depths in two-by-two groups without repeating the
  // diagonal bands that show up against unbroken expanses of blue.
  vec2 pixel=floor(gl_FragCoord.xy);
  vec2 tile=floor(pixel*.5);
  vec2 sub=pixel-2.*tile;
  float offset=fract(hash(tile)+abs(sub.x-sub.y)*.5+sub.y*.25);
  vec2 incident=sun.xz/sun.y;
  vec2 p=eye.xz-incident*eye.y;
  vec2 slope=ray.xz-incident*ray.y;
  vec2 drift=vec2(.0057,-.0077)*seconds;
  float integral=0.,shadow=0.;
  // Fade both fine caustics and reef shadows into the broader light
  // shafts. Dropping the fine contribution at the shelf changes the
  // exposure across the entire frame.
  float reef=1.-smoothstep(3.41,3.86,place);
  // Orthographic shadow coordinates vary linearly down the ray.
  vec3 shelf=(reefProjection*vec4(eye,1.)).xyz*.5+.5;
  vec3 reefStep=mat3(reefProjection)*ray*.5;
  vec3 body=(swimmerProjection*vec4(eye,1.)).xyz*.5+.5;
  vec3 bodyStep=mat3(swimmerProjection)*ray*.5;
  const int STEPS=16;
  for(int i=0;i<STEPS;i++){
    float u=(float(i)+offset)/float(STEPS);
    float t=-log(1.-u*fraction)/falloff;
    vec2 st=(p+t*slope)*.021;
    vec4 wave=textureLod(swell,st+drift,1.31);
    vec4 chop=textureLod(swell,st.yx*2.83+.072*(wave.gb-.5)-.57*drift,1.47);
    float intensity=.66*wave.r+.34*chop.r;
    float flux=.583*smoothstep(.312,.759,intensity)+.47*wave.a+.284*chop.a;
    if(reef>0.){
      float sharp=textureLod(focused,(p+t*slope)*.107,3.54).r;
      flux+=.793*reef*(sharp-.201);
      vec3 q=shelf+t*reefStep;
      float edge=max(abs(q.x-.5),abs(q.y-.5));
      float coverage=(1.-smoothstep(.35,.5,edge))*reef;
      flux*=mix(1.,texture(reefDepth,q),coverage);
    }
    vec3 loc=body+t*bodyStep;
    float blocked=(1.-texture(swimmerDepth,loc))*reach(loc.xy);
    integral+=flux*(1.-.806*blocked);
    shadow+=blocked;
  }
  // Reuse the same sixteen samples along the view ray to measure the
  // shadow in open water where there is no solid surface beneath a pod.
  return vec2(sat(integral*(1.71/float(STEPS))),shadow/float(STEPS));
}
`;

// Apply absorption before the lens filter. A distant fish then contributes
// its actual submerged colour to neighbouring pixels along the silhouette.
export const mediumGLSL =
  pathGLSL +
  `
vec3 throughWater(vec3 color,vec3 ray,float travel){
  float high=smoothstep(-.53,.842,ray.y);
  float daylight=1.-dark*.954;
  float dusk=smoothstep(5.207,5.55,place);
  float basin=1.-smoothstep(3.28,3.863,place);
  vec3 ambient=mix(vec3(.001,.029,.091),vec3(.012,.426,.606),high);
  ambient+=vec3(.003,.166,.093)*basin*(.27+.73*high);
  ambient+=vec3(.03,.113,.121)*pow(sat(dot(ray,sun)),4.);
  ambient*=mix(vec3(1.),vec3(.947,.558,.652),dusk);
  float mist=.481+.543*basin+1.066*dark;
  vec3 extinction=vec3(.145,.097,.083)*mist;
  vec3 tau=exp(-max(.0,travel-.52)*extinction);
  float veil=1.-exp(-travel*(.084*mist+.005));
  return color*tau+ambient*daylight*veil;
}
`;

export const scatterGLSL =
  pathGLSL +
  `
vec3 oceanLight(vec3 color,float d,vec3 ray,vec3 eye,float flux,float blocked){
  float along=sat(dot(ray,sun));
  float high=smoothstep(-.53,.842,ray.y);
  float dusk=smoothstep(5.207,5.55,place);
  float depth=max(.19,-eye.y);
  float travel=wetLength(ray,d,depth);
  float up=sat(ray.y);
  float bright=pow(along,4.);
  float daylight=1.-dark*.954;
  float height=1.-exp(-depth*.082);
  vec3 light=color;
  vec3 sunColor=mix(vec3(.693,.954,.977),vec3(1.,.582,.334),dusk);
  float forward=pow(along,7.)*.136+pow(along,24.)*.351+pow(along,134.)*.494;
  float path=1.-exp(-travel*.105);
  float intensity=.087+.271*high+.381*bright;
  vec3 scatter=sunColor*(forward*(.174+.826*path)+intensity*path*(flux-.257));
  scatter*=.83+.17*height;
  light+=daylight*scatter;
  light*=1.+daylight*path*(flux-.583)*(.262+.249*high);
  light+=vec3(.032,.122,.136)*up*daylight*bright;
  // A body removes the directional component. The remaining light in
  // its wake is cooler and diffuse, and fades with the optical path.
  float shade=path*blocked*(1.-dark);
  light*=1.-vec3(.692,.617,.526)*min(.85,1.56*shade);
  vec3 excess=max(vec3(.0),light-.771);
  light=min(light,vec3(.771))+.251*(1.-exp(-excess/.251));
  return light+(hash(gl_FragCoord.xy)-.5)*.006;
}
`;
