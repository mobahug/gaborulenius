import {
  DoubleSide,
  InstancedMesh,
  Object3D,
  ShaderMaterial,
  Vector3,
  type PerspectiveCamera,
  type Scene,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mix, smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
import { commonGLSL, type Environment } from "./core";
import { placeGLSL } from "./instances";
import { surface } from "./mesh";
import { approach, interest } from "./observe";
import type { Ripple } from "./pool";
import { waterY } from "./route";
import { lightingGLSL } from "./sun";

// Pointed, swept-back primaries and a forked tail read against the
// white water even when the bird is only a few pixels high.
function anatomy() {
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
  const wings = surface(38, 7, (u, v) => {
    const x = u - 0.5,
      d = Math.abs(2 * x);
    const width = 0.181 * (1 - d ** 2.5);
    const leading = 0.097 + 0.038 * Math.sin(5.31 * d) - 0.193 * d ** 2;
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
      -0.056 - v * (0.129 + 0.064 * l * l),
      u,
      v,
      2,
    ];
  });
  const geo = mergeGeometries([body, wings, tail]);
  body.dispose();
  wings.dispose();
  tail.dispose();
  return geo;
}

const vertex =
  commonGLSL +
  placeGLSL +
  `
 attribute float info;
 varying vec3 vW,vN;
 varying vec3 plumage;
 void main(){
   float seed=float(gl_InstanceID);
   float t=seconds+3.831*seed;
   float flap=smoothstep(-.28,.79,sin(t*3.71)+.307*sin(t*5.88));
   vec3 p=position;
   if(info>.5&&info<1.5){
     float d=abs(2.*p.x);
     float phase=t*(42.6+.94*seed)-d*.95;
     float shoulder=.183+.721*flap*sin(phase);
     float wrist=.441*flap*sin(phase-1.024)-.137;
     float angle=shoulder+wrist*smoothstep(.23,.89,d);
     p.y+=abs(p.x)*sin(angle);
     p.x*=cos(angle);
   }
   if(info>1.5)p.y+=uv.y*.035*sin(t*5.);
   vec4 w=worldPoint(p);
   vW=w.xyz;vN=worldNormal(normal);
   plumage=vec3(uv,info);
   gl_Position=projectionMatrix*viewMatrix*w;
 }`;

const fragment =
  commonGLSL +
  lightingGLSL +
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
   gl_FragColor=vec4(directDay(c,n,vW,.052,.919,.077)+c*.273,1.);
 }`;

export function swifts(
  scene: Scene,
  env: Environment,
  camera: PerspectiveCamera,
  ripple: Ripple,
) {
  // Each route stays within one of the two pools. Low passes can touch
  // the water. Others follow insects higher along the face of the falls.
  const routes = [
    [3.488, -18.96, 2.095, 3.389, 4.154, 1.411, 0.089, 2.013],
    [3.694, -18.91, 2.247, 3.496, 3.527, 1.369, 0.474, 2.443],
    [-0.26, -57.01, 6.382, 5.542, 3.986, 0.978, 0.036, -0.721],
    [0.164, -56.41, 6.589, 5.105, 3.288, 0.957, 0.496, -0.607],
    [0.117, -57.528, 7.64, 4.636, 2.569, -1.066, 0.047, 0.46],
    [-0.611, -57.666, 7.321, 4.163, 4.786, -1.116, 1.422, 2.867],
  ];
  const mat = new ShaderMaterial({
    name: "wildlife",
    uniforms: env,
    side: DoubleSide,
    vertexShader: vertex,
    fragmentShader: fragment,
  });
  const flock = new InstancedMesh(anatomy(), mat, routes.length);
  flock.frustumCulled = false;
  scene.add(flock);
  const bird = new Object3D(),
    velocity = new Vector3();
  const alert = routes.map(() => 0);
  let last = 0;
  return (f: Frame) => {
    const dt = f.time - last;
    routes.forEach(([x, z, rx, rz, h, speed, clearance, phase], i) => {
      const t = f.time * speed + phase,
        c = Math.cos(t),
        s = Math.sin(t);
      const rising = 0.5 - 0.5 * c;
      const height = rising * h * (1 + 0.162 * Math.sin(3 * t));
      const y = waterY + clearance + height;
      bird.position.set(x + rx * s, y, z + rz * c);
      const attention = interest(camera, f, bird.position, 0.134);
      const prior = alert[i];
      alert[i] = approach(prior, attention, dt, 4.9);
      bird.position.y += alert[i] * 0.804;
      const lift =
        0.5 * h * s * (1 + 0.162 * Math.sin(3 * t)) +
        0.486 * rising * h * Math.cos(3 * t);
      velocity.set(rx * c, lift, -rz * s).multiplyScalar(speed);
      if (dt > 0.0001) velocity.y += ((alert[i] - prior) * 0.804) / dt;
      const roll = mix(0.124, 0.873, smooth(0.152, 1.72, height));
      bird.rotation.set(
        -Math.asin(velocity.normalize().y),
        Math.atan2(velocity.x, velocity.z),
        -Math.sign(speed) * roll,
        "YXZ",
      );
      bird.scale.setScalar(0.43 + 0.081 * Math.sin(i * 3.841));
      bird.updateMatrix();
      flock.setMatrixAt(i, bird.matrix);
      if (
        dt > 0 &&
        dt < 0.2 &&
        !f.still &&
        c > 0.99 &&
        Math.sin(t - dt * speed) * s <= 0 &&
        bird.position.y < waterY + 0.079
      ) {
        ripple(x, z + rz, f.time, 0.497);
      }
    });
    flock.instanceMatrix.needsUpdate = true;
    last = f.time;
  };
}
