import {
  AdditiveBlending,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  type PerspectiveCamera,
  Mesh,
  Points,
  Scene,
  ShaderMaterial,
  Vector3,
} from "three";
import { random, smooth } from "../lib/math";
import { type Frame } from "../scene/timeline";
import { surgeGLSL } from "./breeze";
import { commonGLSL, type Environment } from "./core";
import { seaLighting } from "./sea";
import { approach, interest, newPress } from "./observe";

// Build a gorgonian fan like a dendritic tree. Store geodesic distance along
// each branch so light travels through the forks instead of across the screen.
export function coral(
  scene: Scene,
  camera: PerspectiveCamera,
  env: Environment,
) {
  const rand = random(1042026);
  const pos: number[] = [],
    normals: number[] = [],
    path: number[] = [],
    index: number[] = [],
    tips: number[] = [],
    attributes: number[] = [];
  const sides = 5;
  function branch(
    origin: Vector3,
    angle: number,
    length: number,
    radius: number,
    depth: number,
    distance: number,
  ) {
    const n = depth < 2 ? 5 : 7;
    const dir = rand() - 0.5;
    const p = origin.clone();
    const step = length / n;
    const turn = (rand() - 0.5) * 0.49;
    const slope = rand() * 0.45 - 0.225;
    for (let i = 0; i <= n; i++) {
      const v = i / n;
      angle += turn / n + (rand() - 0.5) * 0.145;
      if (i) {
        p.x += Math.sin(angle) * step;
        p.y += Math.cos(angle) * step;
        p.z += slope * step;
      }
      const size =
        radius * (1 - v * 0.34) * (1 + 0.114 * Math.cos(4 * i + dir));
      const base = pos.length / 3;
      for (let j = 0; j < sides; j++) {
        const a = (Math.PI * 2 * j) / sides;
        const x = Math.cos(a) * Math.cos(angle),
          y = -Math.cos(a) * Math.sin(angle),
          z = Math.sin(a);
        pos.push(p.x + size * x, p.y + size * y, p.z + size * z);
        normals.push(x, y, z);
        path.push(distance + length * v, dir, depth);
        if (i > 0) {
          const k = base + j,
            q = base + ((j + 1) % sides);
          index.push(k - sides, q - sides, k, k, q - sides, q);
        }
      }
      if (
        (depth < 3 && i % 3 === 0) ||
        (depth >= 3 && i === 5) ||
        (i === n && depth === 0)
      ) {
        tips.push(p.x, p.y, p.z);
        attributes.push(distance + length * v, rand(), i === n ? 1 : 0.52);
      }
    }
    if (!depth) return;
    const next = length * (0.69 + 0.14 * rand());
    const nextAngle = angle * 0.92;
    branch(
      p,
      nextAngle + 0.21 + 0.36 * rand(),
      next,
      radius * 0.68,
      depth - 1,
      distance + length,
    );
    branch(
      p,
      nextAngle - 0.2 - 0.39 * rand(),
      length * (0.66 + 0.21 * rand()),
      radius * 0.67,
      depth - 1,
      distance + length,
    );
    if (depth > 3 && rand() > 0.44)
      branch(
        p,
        nextAngle + dir * 0.2,
        next * 0.88,
        radius * 0.52,
        depth - 1,
        distance + length,
      );
  }
  branch(new Vector3(0, 0, 0), 0.34, 0.226, 0.021, 7, 0);
  branch(new Vector3(0.012, 0.065, 0.016), -0.451, 0.183, 0.016, 6, 0.06);
  branch(new Vector3(0.01, 0.07, -0.04), 1.19, 0.178, 0.015, 6, 0.07);
  // Extend the rooted end below the nearest outcrop, including on tall crops.
  branch(new Vector3(0.002, 0.047, 0.004), -2.95, 0.685, 0.025, 0, -0.67);
  const uniforms = {
    ...env,
    time: { value: 0 },
    alpha: { value: 1 },
    flow: { value: 0 },
    charge: { value: 0 },
    activation: { value: -6 },
    size: { value: 1 },
  };
  const common =
    surgeGLSL +
    `
    uniform float time,alpha,flow,charge,activation;
    attribute vec3 along;
    varying float energy;
    vec3 sway(vec3 v){
      float d=along.x;
      float crest=fract(time*.162+flow*1.6);
      float pulse=abs(crest-d*.78);
      float wave=abs((time-activation)*1.19-d);
      energy=(.045+charge*.41)*(exp(-pulse*22.)+.38*exp(-abs(pulse-.085)*45.));
      energy+=.874*exp(-wave*13.)+.153*charge*along.y;
      v.x+=d*(.046+.133*charge+.034*energy)*sin(v.y*2.7+time*.77+v.z*2.);
      v.z+=d*.023*sin(v.x*4.+time*.53);
      v.xz+=d*vec2(.074,.038)*surge(modelMatrix[3].xz,time);
      return v;
    }`;
  const branchGeo = new BufferGeometry();
  branchGeo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  branchGeo.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  branchGeo.setAttribute("along", new Float32BufferAttribute(path, 3));
  branchGeo.setIndex(index);
  const stems = new Mesh(
    branchGeo,
    new ShaderMaterial({
      uniforms,
      side: DoubleSide,
      vertexShader:
        common +
        `
    varying vec3 vN,vW; varying float edge;
    void main(){
      vec3 p=sway(position);
      vN=mat3(modelMatrix)*normal;
      vW=(modelMatrix*vec4(p,1.)).xyz;
      edge=max(.0,along.x);
      gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
    }`,
      fragmentShader:
        commonGLSL +
        seaLighting +
        `
    varying vec3 vN,vW; varying float energy,edge;
    void main(){
      vec3 n=normalize(vN);
      float depth=smoothstep(.058,.869,edge);
      float pores=noise(vW.xy*208.+vW.z*83.);
      vec3 stem=mix(vec3(.423,.158,.146),vec3(1.134,.425,.213),depth);
      vec3 pigment=stem*(.664+.714*pores);
      pigment+=vec3(.385,.331,.174)*smoothstep(.651,.867,pores)*depth;
      vec3 col=litWater(pigment,vW,n,.173,.89);
      col+=vec3(.23,.114,.044)*energy;
      gl_FragColor=vec4(col,1.);
    }`,
    }),
  );
  const buds = new BufferGeometry();
  buds.setAttribute("position", new Float32BufferAttribute(tips, 3));
  buds.setAttribute("along", new Float32BufferAttribute(attributes, 3));
  const signals = new Points(
    buds,
    new ShaderMaterial({
      uniforms,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      vertexShader:
        common +
        `
      uniform float size;varying float flicker;
      void main(){
        vec3 p=sway(position);
        flicker=along.y*(.6+.4*sin(time*2.3+along.y*86.));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        float z=max(.25,-(modelViewMatrix*vec4(p,1.)).z);
        gl_PointSize=clamp(size*(.53+.67*flicker+energy*1.08)*along.z/z,1.,48.);
      }`,
      fragmentShader: `
      varying float energy,flicker;uniform float alpha;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        vec3 glow=mix(vec3(.618,.227,.157),vec3(.99,.749,.538),flicker);
        float a=exp(-r*r*5.)*.26+exp(-r*r*48.);
        gl_FragColor=vec4(glow,alpha*a*(.223+.36*flicker+energy*.814));
      }`,
    }),
  );
  const group = new Group();
  group.add(stems, signals);
  scene.add(group);
  stems.renderOrder = 5;
  signals.renderOrder = 6;
  group.position.set(-1.647, -6.013, -11.648);
  group.rotation.set(0.16, 0.29, -0.09);
  group.scale.setScalar(1.914);
  const crown = new Vector3(-1.672, -4.925, -11.646);
  let charge = 0,
    last = 0,
    seen = 0;
  return (f: Frame, height: number) => {
    const { time, p, pointerX } = f;
    const touch = interest(camera, f, crown, 0.24);
    if (
      (charge < 0.237 &&
        touch > 0.36 &&
        time - uniforms.activation.value > 1.3) ||
      (newPress(f, seen, true) &&
        interest(camera, f, crown, 0.243, true) > 0.012)
    ) {
      uniforms.activation.value = time;
    }
    seen = f.press ?? 0;
    charge = approach(charge, touch, time - last, 3.519);
    last = time;
    uniforms.charge.value = charge;
    group.visible = p < 3.36;
    uniforms.size.value = height * 0.031;
    uniforms.time.value = time;
    uniforms.alpha.value = 0.43 + 0.69 * smooth(2.46, 2.973, p);
    uniforms.flow.value = p - 2.7 + 0.02 * pointerX;
  };
}
