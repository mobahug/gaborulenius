import { drawShadow, shadowTarget, type ShadowRenderer } from "./shadow-map";
import { OrthographicCamera, Mesh, Matrix4, Scene, Vector3 } from "three";
import { type Environment } from "./core";
import { contactLayer, skylight, skylightGLSL } from "./skylight";
import { horizonGLSL } from "./horizon";

export const lightingGLSL = `
uniform mat4 solarTransform;
uniform highp sampler2DShadow depthAtlas,canopyAtlas;
uniform bool baking,reflecting;

float tap(vec3 coord,vec2 offset){
  vec3 p=coord+vec3(offset,0.);
  return min(texture(depthAtlas,p),texture(canopyAtlas,p));
}
float shadow(vec3 p,vec3 n){
  if(baking)return 1.;
  vec3 coord=(solarTransform*vec4(p+n*.013+sun*.021,1.)).xyz*.5+.5;
  float edge=smoothstep(.382,.491,max(abs(coord.x-.5),abs(coord.y-.5)));
  vec2 texel=1./vec2(textureSize(depthAtlas,0));
  // Four bilinear percentage-closer samples. A rotated grid keeps the
  // canopy shadows smooth along both axes as the wind moves the fronds.
  vec2 a=vec2(.34,.837)*texel,b=vec2(.837,-.34)*texel;
  float visibility=.25*(tap(coord,a)+tap(coord,-a)+tap(coord,b)+tap(coord,-b));
  return mix(.045+.955*visibility,.68,edge);
}
float leafLight(vec3 p){
  vec2 uv=p.xz-sun.xz*p.y/sun.y;
  uv+=vec2(.042*cos(seconds*.953+uv.y),.034*sin(seconds*.72+uv.x));
  float pattern=.65*noise(uv*1.83)+.245*noise(uv*5.92)+.105*noise(uv*13.178);
  return .144+.856*smoothstep(.316,.689,pattern);
}
// Approximate the transfer curve with gamma 2. Add light in linear
// space and convert back before compositing with spray and atmosphere.
vec3 directDay(vec3 c,vec3 n,vec3 p,float wet,float ao,float scattered) {
  vec3 eye=normalize(cameraPosition-p);
  vec3 halfway=normalize(sun+eye);
  float unblocked=shadow(p,n);
  float nl=sat(dot(n,sun)),nv=sat(dot(n,eye));
  float sky=sat(n.y*.5+.5);
  float dapple=leafLight(p);
  vec3 sunlight=mix(vec3(1.,.838,.539),vec3(1.,.291,.109),dark);
  // Cosine-weighted RGB of the two sky maps, with exposure reduced
  // as the canopy gives way to twilight.
  vec3 diffuseSky=mix(vec3(.346,.393,.467),vec3(.450,.356,.457)*.144,dark);
  vec3 bounce=mix(vec3(.078,.106,.066),vec3(.024,.012,.037),dark);
  float light=unblocked*(.81+2.42*dapple);
  vec3 indirect=mix(bounce,diffuseSky,sky*sky)*ao*ao;
  vec3 direct=sunlight*light*(nl+scattered);
  vec3 color=c*c*(indirect+direct);
  // GGX highlight on damp wood and stone. Water films also reflect
  // the sky at grazing angles where the sun is behind the canopy.
  float nh=sat(dot(n,halfway)),vh=sat(dot(halfway,eye));
  float alpha=mix(.42,.117,wet);
  float den=1.+nh*nh*(alpha*alpha-1.);
  float distribution=alpha*alpha/(3.14159*den*den);
  float fresnel=.026+.974*pow(1.-vh,5.);
  float geometry=nl/(.026+mix(nl,1.,alpha*.5)*mix(nv,1.,alpha*.5));
  color+=sunlight*light*distribution*geometry*fresnel*(.052+.157*wet);
  float sheen=pow(1.-nv,4.);
  float open=sat(reflect(-eye,n).y);
  color+=diffuseSky*ao*open*wet*(.031+.373*sheen);
  return sqrt(max(color,vec3(0.)));
}
`;

// Scenery and canopy have independent depth maps in the same fixed
// projection. Sun-facing batches keep the off-screen trees that can cast
// into the view. Camera culling and changes of detail cannot move a shadow.
const staticLayer = 4;
export const canopyLayer = 5;

export function shadows(
  renderer: ShadowRenderer,
  env: Environment,
  compact: boolean,
) {
  const dynamic = shadowTarget(compact ? 960 : 1280);
  const sky = skylight(renderer, env, compact);
  return (scene: Scene, dusk: boolean) => {
    const geometry = shadowTarget(dusk ? 884 : compact ? 1536 : 1920);
    const radius = dusk ? 15 : 19;
    const light = new OrthographicCamera(
      -radius,
      radius,
      radius,
      -radius,
      0.1,
      143,
    );
    const pivot = new Vector3(0, dusk ? -2.8 : 0.37, dusk ? -17 : -22.27);
    const direction = dusk
      ? new Vector3(-0.311, 0.092, -1)
      : new Vector3(-0.117, 0.254, -1);
    light.position.copy(pivot).addScaledVector(direction.normalize(), 71);
    light.lookAt(pivot);
    light.updateMatrixWorld();
    const transform = new Matrix4().multiplyMatrices(
      light.projectionMatrix,
      light.matrixWorldInverse,
    );
    scene.traverse((item) => {
      if (!(item instanceof Mesh)) return;
      const name = item.material.name;
      if (name === "wildlife") item.layers.enable(contactLayer);
      if (name === "geology" || (name === "timber" && item.parent === scene))
        item.layers.enable(staticLayer);
      if (name === "wildlife" || (name === "timber" && item.parent !== scene))
        item.layers.enable(canopyLayer);
    });

    // The full-resolution batches are still intact before the first
    // visibility pass. Draw the terrain only once, while loading.
    light.layers.set(staticLayer);
    drawShadow(renderer, env, scene, light, geometry, "static");
    light.layers.set(canopyLayer);
    return () => {
      env.solarTransform.value.copy(transform);
      env.depthAtlas.value = geometry.depthTexture;
      env.canopyAtlas.value = null;
      drawShadow(renderer, env, scene, light, dynamic);
      env.canopyAtlas.value = dynamic.depthTexture;
      sky(scene);
    };
  };
}

// Use a low-resolution illumination buffer so many sun samples can be
// integrated smoothly. Depth stops the ray at the first solid surface.
export const scatterAirGLSL =
  lightingGLSL +
  `
uniform mat4 rotation;
uniform vec3 eye;
float scatter(vec2 uv,float depth){
  vec3 dir=mat3(rotation)*vec3((uv*2.-1.)*lens,-1.);
  vec3 ray=normalize(dir);
  float len=min(27.,depth*length(dir));
  // Match the five equal taps in illumination(). Every cross covers all
  // five fractions of a step, so 16 samples resolve as finely as 80.
  float phase=fract(dot(floor(gl_FragCoord.xy),vec2(.2,.4))+.1);
  vec3 begin=(solarTransform*vec4(eye,1.)).xyz*.5+.5;
  vec3 end=(solarTransform*vec4(eye+ray*len,1.)).xyz*.5+.5;
  float lit=0.;
  for(int i=0;i<16;i++){
    float s=(float(i)+phase)/16.;
    vec3 loc=mix(begin,end,s);
    float amount=tap(loc,vec2(0.));
    float edge=max(abs(loc.x-.5),abs(loc.y-.5));
    lit+=amount*(1.-s*.58)*(1.-smoothstep(.413,.492,edge));
  }
  return lit*len/312.;
}
` +
  skylightGLSL;
export const airGLSL =
  lightingGLSL +
  horizonGLSL +
  `
// Three thin sheets of mist lie in the gorge between the water and the
// deck. Each is met once by the view ray, so they add no geometry and
// thin out softly wherever a rock, rope or trunk rises through them.
float gorgeMist(float d,vec3 rd,vec3 eye){
  float amount=0.;
  for(int i=0;i<3;i++){
    float k=float(i);
    float level=-3.9+1.34*k+.16*sin(seconds*.13+k*2.1);
    float t=(level-eye.y)/(abs(rd.y)<.0001?.0001:rd.y);
    if(t<=2.4||t>=min(d,66.))continue;
    vec2 at=eye.xz+rd.xz*t;
    vec2 flow=at*vec2(.034,.021)+vec2(.0042+.0013*k,.0061)*seconds+k*.37;
    float body=texture2D(swell,flow).r;
    float wisp=texture2D(swell,flow*2.7-seconds*.0037).r;
    float bank=smoothstep(.36,.78,.68*body+.32*wisp);
    bank*=smoothstep(0.,1.5,(d-t)*abs(rd.y))*smoothstep(2.4,8.,t);
    bank*=(1.-smoothstep(36.,66.,t))*smoothstep(1.,-6.,at.y);
    amount+=bank*(1.-amount);
  }
  return amount;
}
vec3 atmosphere(vec3 c,float d,vec3 rd,vec3 eye,float beam,float sea){
  float jitter=hash(gl_FragCoord.xy)-.5;
  float forward=sat(dot(rd,sun));
  float solar=pow(forward,6.);
  float horizon=exp(-abs(rd.y)*3.2);
  float day=1.-dark;
  vec3 amber=mix(vec3(1.,.407,.156),vec3(.997,.753,.387),day);

  vec3 l=vec3(0.);
  if(day>.1){
    beam*=smoothstep(.14,6.,d);
    // The thin high haze warms against the sun. Low spray stays cool.
    float valley=smoothstep(.8,2.,place);
    vec3 pearl=mix(vec3(.643,.689,.618),vec3(.435,.701,.676),valley);
    vec3 green=mix(vec3(.105,.271,.246),vec3(.098,.382,.364),valley);
    float h=eye.y+d*rd.y;
    float fog=1.-exp(-.021*max(.0,d-1.42));
    vec3 mist=mix(green,pearl,smoothstep(14.,106.,d));
    mist=mix(mist,amber,.417*pow(forward,9.));
    float low=1.-smoothstep(-2.,13.,h);
    vec3 spot=eye+rd*min(d,72.);
    float drift=texture2D(swell,spot.xz*.008+vec2(seconds*.0008,spot.y*.01)).r;
    float bank=low*(.104+.25*drift)*smoothstep(14.,76.,d);
    if(d<120.)c=mix(c,mist,sat(fog*.89+bank));
    // The sheets warm towards the sun and brighten inside its shafts.
    vec3 vapour=mix(pearl,amber*1.06,.62*pow(forward,5.))*(.86+.9*beam);
    c=mix(c,vapour,(.3-.17*valley)*gorgeMist(d,rd,eye));
    l=amber*(beam*(.084+solar*.415+.411*pow(forward,51.)));
    l+=amber*pow(forward,64.)*(.031+.139*beam);
  }else{
    vec3 mauve=mix(vec3(.112,.131,.239),vec3(.679,.351,.348),horizon);
    // Transparent spray changes coverage without writing depth. Keep
    // distance fog independent of coverage, even against the sky.
    c=mix(c,mauve,(1.-exp(-d*.018))*.72*(1.-smoothstep(118.,125.,d)));
    if(rd.y<.002&&d>23.&&sea>0.){
      c=mix(c,openSea(rd,eye,forward),sea*smoothstep(23.,56.,d));
    }
    l=amber*(.019*solar+.094*pow(forward,63.));
  }
  vec3 graded=c+l;
  graded=graded*vec3(1.052,1.026,1.012)-.016;
  vec3 h=max(vec3(0.),graded-.771);
  graded=min(graded,vec3(.771))+.265*(1.-exp(-h/.265));
  return graded+.009*jitter;
}
`;
