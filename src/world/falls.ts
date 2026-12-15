import {
  DoubleSide,
  Group,
  Mesh,
  Points,
  type Scene,
  ShaderMaterial,
} from "three";
import { type Environment, commonGLSL } from "./core";
import { gorge, lagoon, type River } from "./cascade-profile";
import { fallingWater, whitewater, spindrift } from "./fall-mesh";
import type { Resources } from "./resources";
import { lightingGLSL } from "./sun";

const streamVertex =
  commonGLSL +
  lightingGLSL +
  `
attribute vec4 flow;
varying vec2 travel;
varying vec4 jet;
varying float sunlit;
void main(){
 float drop=flow.x;
 float age=uv.y-seconds;
 float spread=smoothstep(.058,.992,drop);
 float drift=noise(vec2(uv.x*2.7,age*3.47+flow.z));
 float pulse=noise(vec2(uv.x*8.46,age*6.3));
 float r=spread*(1.3-.52*flow.y+.67*flow.z);
 vec3 p=position;
 p.x+=r*(.298*(drift-.54)+.165*(pulse-.5));
 p.z+=r*(.392*(pulse-.36)+.176*(drift-.49));
 travel=vec2(uv.x,age);
 jet=flow;
 sunlit=shadow(p,vec3(0.,.914,.405));
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;

const streamFragment =
  commonGLSL +
  `
varying vec2 travel;
varying vec4 jet;
varying float sunlit;
uniform sampler2D foamMap;
uniform bool reflecting;
void main(){
 float height=jet.x,mass=jet.y,front=jet.z;
 float drop=smoothstep(.097,.941,height);
 // Follow the same parcel as it tumbles. The slow modulation describes
 // changes in supply at the ledge. Finer turbulence travels with gravity.
 float x=travel.x, age=travel.y;
 vec4 eddy=texture2D(swell,vec2(.245*x,age*.437+front*.37));
 float stream=x+(.015+.257*drop)*(eddy.r-.5);
 vec4 riffle=texture2D(swell,vec2(.874*stream,.991*age+front*.182));
 float channel=noise(vec2(4.72*x,1.58+.105*seconds));
 float filament=noise(vec2(18.56*stream,6.36*age+front*6.7));
 vec2 st=vec2(stream*.496+.018*riffle.r,-age*1.564+front*.836);
 float cloud=texture2D(foamMap,st,.257).r;
 float froth=texture2D(foamMap,st*vec2(2.694,1.663)+.053*eddy.gb,.692).r;
 float air=.27*eddy.r+.232*riffle.r+.193*filament+.192*cloud+.113*froth;
 // Fast jets shed a turbulent fringe as they accelerate. A parcel
 // breaks up at its own height, revealing darker water behind the spray.
 float tendril=noise(vec2(2.674*stream+.212*eddy.r,age*3.273));
 float cavity=smoothstep(.062,.783,height+.291*tendril-.173);
 float charge=mass*(.663+.681*channel)+.486*(filament-.43)+.831*(air-.453);
 charge+=.484*(tendril-.513)*(cavity+.28);
 float border=smoothstep(-.012,.144,jet.w+(air-.519)*(.058+.423*drop));
 float strength=smoothstep(.084+.219*front,1.052+.352*front,charge);
 float foam=smoothstep(.284,.616,air+.189*mass+.08*drop-.126*front);
 float lace=smoothstep(.411,.695,air+.31*(filament-.5));
 float breakup=drop*(1.-strength*.834);
 float alpha=border*mix(.114+strength*.868,.81*lace+.157,breakup);
 alpha*=smoothstep(-.071,.003,height)*(.987-.419*front*cavity*(1.-tendril));
 if(alpha<.016)discard;
 vec3 deep=vec3(.098,.262,.245);
 vec3 light=mix(vec3(.542,.734,.768),vec3(.999,1.012,.989),foam);
 vec3 color=mix(deep,light,clamp(.243+.821*foam+.273*drop,0.,1.));
 float exposure=.535+.169*sunlit+.164*channel+.129*riffle.r+.171*tendril;
 float highlight=drop*(.082+.113*front);
 color*=exposure+highlight;
 color=mix(color,vec3(.183,.417,.416),.619*cavity*(1.-tendril)*(1.-foam));
 color+=.238*(air-.486)+.138*(froth-.376)+.104*(cloud-.381);
 if(!reflecting){
   float threads=noise(vec2(stream*67.91,age*18.6+eddy.b*2.1));
   float lines=threads*filament;
   float crest=(1.-smoothstep(.0,.271,height));
   float glint=smoothstep(.526,.914,lines+crest*.154+.114*riffle.a);
   color+=vec3(.688,.762,.728)*glint+.153*(threads-.526);
   color+=vec3(.146,.168,.141)*crest*(.376+.737*foam);
   alpha*=.89+.209*threads;
 }
 gl_FragColor=vec4(color,alpha);
}`;

const churnVertex =
  commonGLSL +
  `
attribute vec4 flow;
varying vec3 plume;
varying vec3 point;
void main(){
 float scale=flow.x,d=flow.y;
 float t=seconds;
 vec2 st=vec2(position.x*1.647,d*1.22-t*2.016);
 float bulge=noise(st);
 float crest=noise(st*2.24-.398*t);
 float envelope=1.-smoothstep(.099,1.29,d+.178-.394*bulge);
 vec3 p=position;
 p.y+=scale*((.177+.512*bulge+.358*crest)*envelope-.092);
 p.z+=scale*.213*envelope*(bulge-.383);
 point=p;
 plume=vec3(envelope,crest,d);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const churnFragment =
  commonGLSL +
  `
varying vec3 plume,point;
uniform sampler2D foamMap;
void main(){
 vec2 uv=vec2(point.x*.537,plume.z*.482-seconds*.912);
 vec4 air=texture2D(swell,uv);
 float froth=texture2D(foamMap,uv*1.91+.114*air.b).r;
 float flakes=noise(point.xz*32.79-seconds*2.451);
 float foam=.257*plume.y+.414*air.r+.132*flakes+.194*plume.x+.319*froth;
 float white=smoothstep(.266,.828,foam);
 vec3 hue=mix(vec3(.238,.482,.447),vec3(.967,1.,.959),white);
 float alpha=smoothstep(.084,.853,plume.x+foam*.531-.172)*(.637+.332*air.g);
 gl_FragColor=vec4(hue,alpha);
}`;

const sprayVertex =
  commonGLSL +
  `
attribute vec4 flow;
varying vec3 mist;
uniform bool reflecting;
void main(){
 float seed=flow.x, speed=flow.y, force=flow.z;
 float vapor=step(.5,flow.w)*(1.-step(1.5,flow.w));
 float a=seed*6.283;
 vec3 p=position;
 float life,diameter;
 if(flow.w>1.5){
   // Water torn away from the curtain still falls with the same acceleration.
   float age=fract(seconds/uv.x+speed);
   float t=age*uv.x;
   float loose=smoothstep(.21,.89,age);
   p.y-=4.905*t*t;
   p.x+=t*(.391+.494*force)*sin(a)*loose;
   p.z+=t*(uv.y+(.411+.267*cos(a))*loose);
   diameter=.019+.043*force*speed;
   life=loose*(1.-smoothstep(.89,1.,age));
 }else{
   float rise=(.123+1.316*speed)*force;
   float duration=mix(2.*sqrt(rise/4.905),3.543+speed,vapor);
   float age=fract(seconds/duration+seed);
   float range=age*force*(.856+2.436*speed);
   p.x+=range*(sin(a)+.794*vapor);
   p.z+=range*(.836+.756*cos(a));
   p.y+=mix(4.*age*(1.-age)*rise,range*(1.093+.417*sin(a)),vapor);
   diameter=mix(.021+.069*speed,1.553+3.263*age+.997*seed,vapor)*force;
   life=sin(age*3.14159265);
 }
 vec4 mv=modelViewMatrix*vec4(p,1.);
 float h=screen.y*(reflecting?.374:1.);
 gl_Position=projectionMatrix*mv;
 gl_PointSize=clamp(h*diameter/(2.*lens.y*max(.25,-mv.z)),.91,256.);
 mist=vec3(vapor,life,seed);
}`;

const sprayFragment =
  commonGLSL +
  `
varying vec3 mist;
void main(){
 vec2 st=gl_PointCoord*2.-1.;
 float r=dot(st,st);
 if(r>1.)discard;
 float scatter=.679*exp(-r*4.68);
 if(mist.x>.5){
   vec2 drift=vec2(mist.z-seconds*.016,seconds*.047);
   float puff=texture2D(swell,st*.143+drift).r;
   float dust=texture2D(swell,st*.624+drift*2.547).r;
   scatter=(.062+.173*smoothstep(.293,.721,puff))*(.48+.841*dust)*exp(-r*3.581);
 }
 gl_FragColor=vec4(vec3(.843,.928,.912),scatter*mist.y);
}`;

export function cascades(
  scene: Scene,
  env: Environment,
  res: Pick<Resources, "get">,
) {
  const uniforms = { ...env, foamMap: { value: res.get("aeration") } };
  function surface(vertexShader: string, fragmentShader: string) {
    const material = new ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    material.forceSinglePass = true;
    return material;
  }
  const stream = surface(streamVertex, streamFragment);
  const boil = surface(churnVertex, churnFragment);
  const spray = surface(sprayVertex, sprayFragment);
  function river(channels: River, seed: number) {
    const group = new Group();
    const flow = new Mesh(fallingWater(channels), stream);
    const foam = new Mesh(whitewater(channels), boil);
    const mist = new Points(spindrift(channels, seed), spray);
    flow.renderOrder = 1;
    foam.renderOrder = 5;
    mist.renderOrder = 7;
    for (const piece of [flow, foam, mist]) {
      piece.layers.set(1);
      group.add(piece);
    }
    scene.add(group);
    return group;
  }
  const crossing = river(gorge, 195),
    pool = river(lagoon, 131);
  return (s: number) => {
    crossing.visible = s < 27.7;
    pool.visible = s > 0.72;
  };
}
