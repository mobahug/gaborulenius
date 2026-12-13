import {
  AdditiveBlending,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  type PerspectiveCamera,
  Scene,
  ShaderMaterial,
} from "three";
import { random, smooth } from "../lib/math";
import { type Frame } from "../scene/timeline";
import { approach, interest, newPress } from "./observe";

// An open, pleated bell, four frilled oral arms and fine peripheral tentacles.
// Pulse travels from the apex through the bell rim and down each filament.
function jellyGeometry() {
  const rand = random(1034);
  const coords: number[] = [],
    indexes: number[] = [];
  function surface(
    n: number,
    m: number,
    fn: (x: number, y: number) => number[],
  ) {
    const first = coords.length / 3;
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        coords.push(...fn(i / n, j / m));
        const q = first + i * (m + 1) + j;
        if (i < n && j < m)
          indexes.push(q, q + 1, q + m + 1, q + 1, q + m + 2, q + m + 1);
      }
  }
  surface(160, 34, (u, v) => [u * Math.PI * 2, v, 0]);
  for (let i = 0; i < 42; i++) {
    const length = 0.53 + rand() * 0.65;
    const side = rand() * 6.28;
    surface(1, 56, (u, v) => [
      side + (u - 0.5) * (0.008 + rand() * 0.009),
      v * length,
      1,
    ]);
  }
  for (let i = 0; i < 4; i++) {
    const length = 0.65 + rand() * 0.32;
    surface(7, 142, (u, v) => [i * Math.PI * 0.5, v * length, 2 + u]);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(coords, 3));
  geo.setIndex(indexes);
  return geo;
}

const vertexShader = `
  uniform float time;
  varying vec3 uvw;
  varying float glow;
  void main(){
    float a=position.x;
    float v=position.y;
    float phase=time-v*.85;
    float r=.36+.038*sin(phase);
    float y=.0;
    uvw=position;
    if(position.z==0.){
      // Rim scallops and thin meridional canals stay coupled to the stroke.
      float edge=pow(v,5.);
      r*=sin(v*1.85)*(.988+.023*sin(14.*a)*v+.01*sin(42.*a+v)*edge);
      y=cos(v*1.85)*.31+.015*sin(14.*a)*v*v+.004*sin(42.*a)*edge+.04*cos(phase);
      glow=.12+.14*pow(max(0.,cos(14.*a)),5.)+.3*pow(v,13.);
    }else if(position.z==1.){
      float stroke=time-.85-4.2*v;
      r=(.353+.037*sin(stroke))*(.984+.029*sin(14.*a))*exp(-v*1.15);
      y=-.086-v*1.22+.04*cos(stroke)+.015*sin(14.*a);
      r+=.022*sin(v*14.+a*4.+time*.85)*smoothstep(.0,.21,v);
      glow=(.52+.22*sin(a*22.))*(1.-smoothstep(.04,1.08,v));
    }else{
      float w=position.z-2.;
      float phaseArm=100.*v+a+time*1.12+sin(25.*v+3.*w);
      a+=v*4.8+.28*sin(7.*v+time+a)+.21*w*sin(phaseArm);
      float fold=cos(phaseArm+.75*w);
      r=(.017+.131*w+.046*w*fold)*exp(-v*1.92);
      y=.095-v*1.35+.026*cos(time-4.*v)+.024*w*fold;
      glow=(.09+.13*w*w+.05*fold)*(1.-smoothstep(.22,.91,v));
    }
    vec3 b=vec3(r*cos(a),y,r*sin(a));
    float tail=max(0.,-y-.086);
    b.x+=tail*.216*sin(-y*3.-time*.6)+tail*.066*sin(11.*y+a+time*.61);
    b.z+=tail*.13*cos(y*3.-time*.38);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(b,1.);
  }`;
const fragmentShader = `
  varying vec3 uvw;
  varying float glow;
  uniform float alpha,time,charge;
  float hash(vec2 p){
    vec3 a=fract(vec3(p.xyx)*.1031);
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  void main(){
    vec3 c=mix(vec3(.39,.36,.95),vec3(.18,.92,1.),sin(uvw.x*2.+time*.18)*.38+.5);
    float light=glow;
    float a=uvw.x,v=uvw.y;
    if(uvw.z<.5){
      float arc=a*14.+.13*sin(v*33.+sin(a*25.));
      float rib=pow(max(0.,cos(arc)),78.);
      float fork=pow(max(0.,cos(arc*2.+v*.83)),32.)*smoothstep(.2,.8,v);
      float line=pow(max(0.,cos(arc*4.+sin(v*26.))),8.)*smoothstep(.81,1.,v);
      vec2 cell=vec2(57.*a,44.*v);
      float spot=hash(floor(cell));
      vec2 q=fract(cell)-.5;
      float dots=exp(-dot(q,q)*22.)*smoothstep(.44,.94,spot);
      float pulse=exp(-abs(fract(time*.159-v*.64)-.5)*15.);
      light+=(rib*.33+fork*.138+line*.25+dots*.62)*(.68+.74*pulse)*smoothstep(.05,.4,v);
      light+=.37*smoothstep(.972,1.,v);
      c+=vec3(.45,.32,.11)*(dots+rib*.23+smoothstep(.926,1.,v));
    }else if(uvw.z>1.5){
      float edge=smoothstep(.84,1.,uvw.z-2.);
      c=mix(vec3(.47,.36,1.),vec3(.93,.51,.84),.5+.5*sin(6.*v+time*.34));
      light*=.66+.86*edge;
    }
    float pulse=smoothstep(.35,1.,.51+.49*sin(time*2.39-v*7.));
    c=mix(c,vec3(.136,.897,1.),charge*pulse*.745);
    gl_FragColor=vec4(c,alpha*light*(1.+charge*(.518+.491*pulse)));
  }`;
// The procession is arranged in metres, all around the descent route.
export function medusae(scene: Scene, camera: PerspectiveCamera) {
  const geo = jellyGeometry();
  const positions = [
    [-2.49, -25.03, -52.55, 3.717],
    [-3.69, -28.08, -50.912, 1.131],
    [1.32, -29.12, -54.78, 1.255],
    [1.042, -22.491, -55.211, 1.481],
    [4.131, -24.37, -54.41, 1.88],
    [6.148, -29.14, -54.06, 2.4],
    [-1.23, -21.49, -62.05, 2.123],
    [-7.21, -25.13, -59.86, 1.87],
    [2.91, -19.01, -48.27, 1.85],
    [-3.19, -17.17, -47.34, 2.041],
    // Keep the small bell ahead of the ascent, including its lateral drift.
    [1.73, -18.96, -53.754, 0.683],
    [-1.29, -31.74, -57.12, 2.13],
    [3.807, -22.304, -67.31, 2.51],
    [-1.58, -24.584, -60.28, 0.732],
    [3.52, -25.252, -60.47, 0.67],
    [-4.84, -25.52, -66.43, 1.98],
  ];
  const animals = positions.map(() => {
    const uniforms = {
      time: { value: 0 },
      alpha: { value: 1 },
      charge: { value: 0 },
    };
    const mat = new ShaderMaterial({
      uniforms,
      transparent: true,
      side: DoubleSide,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader,
      fragmentShader,
    });
    mat.forceSinglePass = true;
    const m = new Mesh(geo, mat);
    m.renderOrder = 1;
    m.frustumCulled = false;
    scene.add(m);
    return { m, uniforms, flash: -10 };
  });
  let last = 0,
    seen = 0;
  return (frame: Frame) => {
    const { p, time } = frame;
    const aspect = camera.aspect;
    const dt = time - last;
    last = time;
    const press = newPress(frame, seen, true);
    seen = frame.press ?? 0;
    const alpha = smooth(4.465, 4.866, p) * (1 - smooth(5.213, 5.417, p));
    const portrait = 1 - smooth(0.56, 1.114, aspect);
    animals.forEach((entity, i) => {
      const { m, uniforms } = entity;
      m.visible = alpha > 0.001;
      if (!m.visible) return;
      const [x, y, z, size] = positions[i];
      const t = time * (1.051 + 1.106 / (size + 1.1)) + 3.245 * i;
      m.position.set(
        x + 0.411 * Math.sin(t * 0.196) + (!i ? portrait * 2.86 : 0),
        y +
          0.66 * Math.cos(t * 0.273) +
          0.091 * Math.cos(t) +
          (!i ? portrait * 1.72 : 0),
        z + 0.497 * Math.cos(t * 0.175),
      );
      const reach = i ? 0.123 : 0.261;
      const touch = interest(camera, frame, m.position, reach);
      if (press && interest(camera, frame, m.position, reach, true) > 0.047)
        entity.flash = time;
      const surge = 1 - smooth(0.123, 1.574, time - entity.flash);
      const charge = approach(
        uniforms.charge.value,
        Math.max(surge, touch),
        dt,
        5.75,
      );
      uniforms.charge.value = charge;
      m.position.y += 0.157 * charge;
      m.rotation.set(
        0.26 + 0.175 * Math.sin(0.223 * t) - 0.076 * charge,
        t * 0.064,
        0.31 * Math.cos(0.17 * t) - 0.19 + 0.169 * charge,
      );
      m.scale.setScalar(size * (!i ? 1 - 0.187 * portrait : 1));
      uniforms.time.value = t + 0.567 * charge;
      uniforms.alpha.value = alpha * (i ? 0.526 : 0.907);
    });
  };
}
