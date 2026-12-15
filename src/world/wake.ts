import {
  BufferGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Points,
  ShaderMaterial,
  type PerspectiveCamera,
  type Scene,
  Vector3,
} from "three";
import { random } from "../lib/math";
import type { Frame } from "../scene/timeline";
import type { FinMotion } from "./fin-motion";
import { commonGLSL, type Environment } from "./core";

// One bounded stream of suspended matter. Keep old samples in the
// moving water when the fluke changes direction, never on a bone.
export function wake(
  scene: Scene,
  env: Environment,
  eye: PerspectiveCamera,
  current: Vector3,
) {
  const capacity = 1696,
    rand = random(31393);
  const geometry = new BufferGeometry();
  const samples = (size: number) =>
    new Float32BufferAttribute(
      new Float32Array(size * capacity),
      size,
    ).setUsage(DynamicDrawUsage);
  const position = samples(3),
    flow = samples(3),
    seed = samples(4);
  geometry.setAttribute("position", position);
  geometry.setAttribute("flow", flow);
  geometry.setAttribute("seed", seed);
  const cloud = new Points(
    geometry,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...env, current: { value: current } },
      vertexShader:
        commonGLSL +
        `
    uniform vec3 current;
    attribute vec3 flow;
    attribute vec4 seed;
    varying float alpha;
    varying vec3 tint;
    void main(){
       float age=seconds-seed.x;
       float u=age*seed.w;
       if(u>=1.||u<=0.||seed.z==0.){gl_Position=vec4(3.,1.,0.,1.);return;}
       float phase=seed.y;
       // Positive radius marks the fluke that shed the vortex.
       // Negative radius marks grains loosened at a scrape.
       bool silt=seed.z<0.;
       float r=abs(seed.z);
       float spin=u*4.76+phase;
       vec3 curl=vec3(cos(spin),sin(spin),cos(phase-spin*.419));
       vec3 p=position+current+flow*(1.-exp(-2.87*u))+curl*r*(.169+.351*u);
       if(silt){
         p.y-=u*u*(flow.y+.077);
       }
       vec4 v=viewMatrix*vec4(p,1.);
       gl_Position=projectionMatrix*v;
       float z=max(.147,-v.z);
       float soft=fract(phase*11.17);
       float a=smoothstep(.0,.118,u)*(1.-smoothstep(.19,1.,u));
       alpha=a*(.083+.334*soft)*exp(-z*.079)*smoothstep(.19,.984,z);
       tint=mix(vec3(.253,.567,.631),vec3(.764,.941,.917),soft);
       float extent=screen.y*.00527*(1.+r)*(1.14+.883*soft)/z;
       if(silt){
         float dust=smoothstep(.018,.035,r);
         tint=mix(vec3(.682,.796,.737),vec3(.445,.521,.466),dust);
         alpha=a*mix(.591,.114,dust)*exp(-z*.117);
         extent=screen.y*r*(.615+2.42*u)/z;
       }
       gl_PointSize=clamp(extent,1.21,silt?64.:9.);
    }`,
      fragmentShader: `
    varying float alpha;
    varying vec3 tint;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      gl_FragColor=vec4(tint,alpha*exp(-dot(p,p)*3.81));
    }`,
    }),
  );
  cloud.name = "Suspended plankton";
  cloud.frustumCulled = false;
  cloud.renderOrder = 9;
  scene.add(cloud);
  let last = 0,
    next = 0,
    until = 0,
    changed = false;
  const spot = new Vector3(),
    motion = new Vector3();
  function emit(fin: FinMotion, time: number) {
    const radius = fin.radius;
    const age = 0.526 + rand() * 0.399 + radius * 0.67;
    const angle = rand() * 6.283;
    const extent = radius * (0.21 + rand() * 0.862);
    spot.copy(fin.point).sub(current);
    spot.x += Math.cos(angle) * extent;
    spot.y += Math.sin(angle) * extent;
    spot.z += radius * (rand() - 0.5);
    motion.copy(fin.trail).multiplyScalar(age * (0.167 + 0.241 * rand()));
    motion.addScaledVector(fin.push, 0.096 + 0.31 * rand());
    write(time, angle, radius, age);
  }
  function scrape(site: Vector3, time: number) {
    if (eye.position.distanceToSquared(site) > 100) return;
    for (let i = 0; i < 42; i++) {
      const angle = rand() * 6.283;
      const fine = i < 17;
      const spread = 0.021 + rand() * 0.122;
      spot.copy(site).sub(current);
      motion.set(
        Math.cos(angle) * spread,
        (0.047 + 0.137 * rand()) * (fine ? 1.26 : 1),
        Math.sin(angle) * spread,
      );
      write(
        time,
        angle,
        -(fine ? 0.048 + 0.018 * rand() : 0.005 + 0.008 * rand()),
        (fine ? 1.39 : 0.49) + rand() * 0.438,
      );
    }
  }
  function write(time: number, angle: number, radius: number, age: number) {
    changed = true;
    position.setXYZ(next, spot.x, spot.y, spot.z);
    flow.setXYZ(next, motion.x, motion.y, motion.z);
    seed.setXYZW(next, time, angle, radius, 1 / age);
    next = (next + 1) % capacity;
    until = Math.max(until, time + age);
  }
  function flush(fins: FinMotion[]) {
    changed = false;
    cloud.visible = false;
    for (const fin of fins) fin.sample(0);
    seed.array.fill(0);
    seed.needsUpdate = true;
    next = until = 0;
  }
  function draw(frame: Frame, fins: FinMotion[]) {
    const time = frame.time;
    const dt = time - last;
    last = time;
    if (frame.still || dt < 0 || dt > 0.28) {
      flush(fins);
      return;
    }
    if (dt === 0) return;
    for (const fin of fins) {
      const strength = fin.sample(dt);
      if (strength < 0.021 || fin.point.distanceToSquared(eye.position) > 612)
        continue;
      fin.accumulator += dt * (28 + 91 * fin.radius) * strength;
      while (fin.accumulator >= 1) {
        emit(fin, time);
        fin.accumulator--;
      }
    }
    if (changed)
      position.needsUpdate = flow.needsUpdate = seed.needsUpdate = true;
    changed = false;
    cloud.visible = until > time;
  }
  return { scrape, draw };
}
