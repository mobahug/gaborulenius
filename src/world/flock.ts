import { DoubleSide, InstancedMesh, ShaderMaterial, type Scene } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { smooth } from "../lib/math";
import { commonGLSL, type Environment } from "./core";
import { placeGLSL } from "./instances";
import { surface } from "./mesh";
import { lightingGLSL } from "./sun";
import { eyeSettings, eyeVaryings, eyeVertex, eyeFragment } from "./eyes";

// Pointed, swept-back primaries and a forked tail read against the
// white water even when the bird is only a few pixels high.
function anatomy(coast: boolean) {
  const body = surface(12, 21, (u, v) => {
    const a = 2 * Math.PI * u;
    const neck = 1 - 0.26 * Math.exp(-((v - 0.738) ** 2) * 192);
    const r =
      0.059 * Math.sin(v * Math.PI) ** 0.618 * neck * (0.119 + 1.16 * v);
    return [
      r * Math.cos(a),
      r * 0.894 * Math.sin(a) + 0.013 * v * v,
      0.311 * (v - 0.417),
      u,
      v,
      0,
    ];
  });
  const bill = surface(10, 6, (u, v) => {
    const a = 2 * Math.PI * u;
    const r = 0.014 * Math.pow(1 - v, 0.761);
    return [
      r * Math.cos(a),
      0.007 + r * 0.546 * Math.sin(a) - 0.006 * v * v,
      0.153 + (coast ? 0.097 : 0.051) * v,
      u,
      v,
      3,
    ];
  });
  const wings = surface(38, 7, (u, v) => {
    const x = u - 0.5,
      d = Math.abs(2 * x);
    const width = (coast ? 0.133 : 0.181) * (1 - d ** 2.5);
    const leading =
      0.097 +
      (coast ? 0.068 : 0.038) * Math.sin(5.31 * d) -
      (coast ? 0.107 : 0.193) * d ** 2;
    const tip = 0.012 * Math.sin(142 * d) * (1 - v) * smooth(0.51, 1, d);
    return [
      x,
      0.018 + 0.054 * d - 0.052 * d * d + 0.019 * Math.sin(v * Math.PI),
      leading - width * (1 - v) + tip,
      u,
      v,
      1,
    ];
  });
  const tail = surface(14, 3, (u, v) => {
    const l = 2 * u - 1;
    return [
      l * (0.026 + 0.037 * v),
      -0.008 - 0.013 * v,
      -0.056 - v * (0.129 + (coast ? 0.096 : 0.064) * l * l),
      u,
      v,
      2,
    ];
  });
  return mergeGeometries([body, bill, wings, tail]);
}

const vertex =
  commonGLSL +
  placeGLSL +
  eyeVaryings +
  `
 attribute float info;
 varying vec3 vW,vN;
 varying vec3 plumage;
 void main(){
   float seed=float(gl_InstanceID);
   float t=seconds+3.831*seed;
   float flap=smoothstep(-.28,.79,sin(t*3.71)+.307*sin(t*5.88));
   vec3 p=position,n=normal;
   if(info>.5&&info<1.5){
     float d=abs(2.*p.x);
     float phase=t*mix(42.6+.94*seed,13.66+.559*seed,dark)-d*.95;
     flap=mix(flap,smoothstep(.02,.873,sin(.891*t+seed))*.671,dark);
     float shoulder=.183+.721*flap*sin(phase);
     float wrist=.441*flap*sin(phase-1.024)-.137;
     float angle=shoulder+wrist*smoothstep(.23,.89,d);
     p.y+=abs(p.x)*sin(angle);
     p.x*=cos(angle);
     float c=cos(angle),s=sin(angle)*sign(p.x);
     n.xy=mat2(c,s,-s,c)*n.xy;
   }
   if(info>1.5 && info<2.5)p.y+=uv.y*.035*sin(t*5.);
   vec4 v=worldPoint(p);
   ${eyeVertex}
   vW=v.xyz;vN=worldNormal(n);
   plumage=vec3(uv,info);
   gl_Position=projectionMatrix*viewMatrix*v;
 }`;

const fragment =
  commonGLSL +
  lightingGLSL +
  eyeFragment +
  `
 varying vec3 vW,vN,plumage;
 void main(){
   if(baking){gl_FragColor=vec4(0.);return;}
   vec3 n=normalize(vN);
   if(!gl_FrontFacing)n=-n;
   float tip=smoothstep(.27,.5,abs(plumage.x-.5));
   float white=(1.-smoothstep(.059,.131,abs(plumage.y-.682)))*(1.-step(.5,plumage.z));
   vec3 c=mix(vec3(.053,.102,.136),vec3(.887,.886,.837),white);
   c*=1.-.49*tip;
   if(plumage.z>2.5)c=vec3(.143,.121,.092);
   vec3 lit;
   if(dark>.5){
     // Against the last strip of sky only a narrow amber outline shows.
     float rim=1.-abs(dot(n,normalize(cameraPosition-vW)));
     lit=vec3(.076,.056,.078)+vec3(.214,.121,.051)*rim*max(.0,dot(n,sun))+.052*c;
   }else lit=directDay(c,n,vW,.052,.919,.077)+c*.273;
   gl_FragColor=vec4(cornea(lit,vW),1.);
 }`;

export function flockMesh(
  scene: Scene,
  env: Environment,
  count: number,
  coast: boolean,
) {
  const mat = new ShaderMaterial({
    name: "wildlife",
    uniforms: { ...env, ...eyeSettings("swift") },
    defines: { SWIFT: 1, CORNEA: 1 },
    side: DoubleSide,
    vertexShader: vertex,
    fragmentShader: fragment,
  });
  const flock = new InstancedMesh(anatomy(coast), mat, count);
  flock.name = coast ? "Coastal flock" : "Swifts";
  flock.frustumCulled = false;
  scene.add(flock);
  return flock;
}
