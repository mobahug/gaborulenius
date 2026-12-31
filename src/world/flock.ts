import {
  DoubleSide,
  InstancedBufferAttribute,
  InstancedMesh,
  type Object3D,
  ShaderMaterial,
  type Scene,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp, smooth } from "../lib/math";
import { commonGLSL, type Environment } from "./core";
import { placeGLSL } from "./instances";
import { surface } from "./mesh";
import { lightingGLSL } from "./sun";
import { eyeSettings, eyeVaryings, eyeVertex, eyeFragment } from "./eyes";

export type Flier = "swift" | "coast" | "macaw";

// Pointed, swept-back primaries and a forked tail read against the
// white water even when the bird is only a few pixels high. A macaw has
// broad, blunt wings and a tail longer than its body instead.
function anatomy(species: Flier) {
  const coast = species === "coast",
    macaw = species === "macaw";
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
    const width =
      (coast ? 0.133 : macaw ? 0.262 : 0.181) * (1 - d ** (macaw ? 4.2 : 2.5));
    const leading =
      0.097 +
      (coast ? 0.068 : 0.038) * Math.sin(5.31 * d) -
      (coast ? 0.107 : macaw ? 0.092 : 0.193) * d ** 2;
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
    // The central streamers of the macaw run far past the outer feathers.
    if (macaw)
      return [
        l * (0.031 + 0.012 * v) * (1 - 0.72 * v * v),
        -0.008 - 0.021 * v,
        -0.056 - v * (0.514 - 0.263 * l * l),
        u,
        v,
        2,
      ];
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
 attribute float info,effort;
 varying vec3 vW,vN;
 varying vec3 plumage;
 void main(){
   float seed=float(gl_InstanceID);
   float t=seconds+3.831*seed;
   // Birds work to climb and hold their wings out on the way down.
   #if defined(MACAW)
     float flap=.92*effort,rate=17.3+.61*seed;
   #elif defined(COAST)
     float flap=.71*effort,rate=13.66+.559*seed;
   #else
     float flap=smoothstep(-.28,.79,sin(t*3.71)+.307*sin(t*5.88))*mix(.24,1.,effort);
     float rate=42.6+.94*seed;
   #endif
   vec3 p=position,n=normal;
   // The downstroke lifts the body between the wings.
   p.y-=.031*flap*sin(t*rate-.4);
   if(info>.5&&info<1.5){
     float d=abs(2.*p.x);
     float phase=t*rate-d*1.05;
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
   #ifdef MACAW
     // Scarlet shoulders, a yellow band and blue flight feathers.
     c=vec3(.742,.052,.034);
     if(plumage.z>.5&&plumage.z<1.5){
       c=mix(vec3(.034,.127,.471),vec3(.921,.642,.049),smoothstep(.41,.53,plumage.y));
       c=mix(c,vec3(.742,.052,.034),smoothstep(.65,.76,plumage.y));
       c=mix(c,vec3(.034,.127,.471),smoothstep(.29,.4,abs(plumage.x-.5)));
     }
     if(plumage.z>1.5)c=mix(c,vec3(.041,.169,.503),smoothstep(.62,.95,plumage.y)*.8);
     if(plumage.z>2.5)c=vec3(.69,.62,.53);
   #endif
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
  species: Flier,
) {
  const mat = new ShaderMaterial({
    name: "wildlife",
    uniforms: { ...env, ...eyeSettings("swift") },
    defines: {
      SWIFT: 1,
      CORNEA: 1,
      ...(species === "swift" ? {} : { [species.toUpperCase()]: 1 }),
    },
    side: DoubleSide,
    vertexShader: vertex,
    fragmentShader: fragment,
  });
  const geometry = anatomy(species);
  const effort = new InstancedBufferAttribute(new Float32Array(count), 1);
  geometry.setAttribute("effort", effort);
  const flock = new InstancedMesh(geometry, mat, count);
  flock.name = { swift: "Swifts", coast: "Coastal flock", macaw: "Macaws" }[
    species
  ];
  flock.frustumCulled = false;
  scene.add(flock);
  return {
    count,
    put(i: number, bird: Object3D, work: number) {
      bird.updateMatrix();
      flock.setMatrixAt(i, bird.matrix);
      effort.setX(i, clamp(work));
    },
    commit() {
      flock.instanceMatrix.needsUpdate = effort.needsUpdate = true;
    },
  };
}

// Face along the path, given as a function of time, and lean into the turn
// as far as its speed and curvature demand. Returns the slope of the climb.
const step = 0.03;
const here = new Vector3(),
  before = new Vector3(),
  after = new Vector3();
export function fly(
  bird: Object3D,
  path: (time: number, out: Vector3) => unknown,
  time: number,
) {
  path(time, here);
  path(time - step, before);
  path(time + step, after);
  after.sub(here);
  before.subVectors(here, before);
  const speed = Math.hypot(after.x, after.z) / step;
  const turn =
    (before.z * after.x - before.x * after.z) /
    (step * Math.max(1e-9, before.x * after.x + before.z * after.z));
  bird.position.copy(here);
  after.add(before).normalize();
  bird.rotation.set(
    -Math.asin(after.y),
    Math.atan2(after.x, after.z),
    // Slow model flight needs more lean than physics to read at a distance.
    -clamp(Math.atan((2.6 * speed * turn) / 9.81), -0.95, 0.95),
    "YXZ",
  );
  return after.y;
}
