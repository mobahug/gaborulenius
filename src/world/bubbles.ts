import {
  BufferGeometry,
  Float32BufferAttribute,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  type PerspectiveCamera,
  type Object3D,
} from "three";
import { random, smooth } from "../lib/math";
import { type Frame } from "../scene/timeline";
import { aim, newPress } from "./observe";

// Keep each trail in world space. Larger pockets of air rise faster and
// flatten slightly at their poles. The camera moves through them on the dive.
const vertexShader = `
  uniform float t,intensity;
  uniform vec3 current;
  uniform vec2 resolution;
  varying float opacity,eccentricity;
  attribute vec2 bubble;
  void main(){
    float seed=bubble.x;
    float diameter=bubble.y;
    float concentration=smoothstep(.04,.31,intensity-fract(seed*.761)*.74);
    float phase=t*(1.9+diameter*17.)+seed;
    vec3 box=vec3(11.,9.,10.);
    vec3 v=vec3(position.x*11.+.081*sin(phase)+.153*sin(t+seed*.09),
        position.y*9.+t*(.746+diameter*14.43),position.z*1.11);
    vec3 rel=mod(v+current-cameraPosition,box)-vec3(5.5,4.5,9.95);
    vec3 loc=cameraPosition+rel;
    vec4 render=modelViewMatrix*vec4(loc,1.);
    float depth=-render.z;
    gl_Position=projectionMatrix*render;
    eccentricity=1.+diameter*(2.2+1.6*sin(phase*1.56));
    gl_PointSize=clamp(resolution.y*diameter/depth,1.35,57.);
    float fade=smoothstep(1.,1.79,depth)*(1.-smoothstep(6.6,10.,depth));
    float border=(1.-smoothstep(3.8,4.5,abs(rel.y)))*(1.-smoothstep(4.5,5.5,abs(rel.x)));
    opacity=concentration*border*fade*(.7+.3*sin(seed)*sin(seed));
  }
`;

const fragmentShader = `
  varying float opacity,eccentricity;

  void main(){
    vec2 d=(gl_PointCoord*2.-1.)*vec2(1.,-eccentricity);
    float r=dot(d,d);
    float aa=max(fwidth(r),.001);
    if(opacity<.003||r>1.) discard;
    vec3 normal=vec3(d,sqrt(max(0.,1.-r)));
    vec3 reflected=reflect(vec3(0.,0.,-1.),normal);
    float sky=smoothstep(-.25,.78,reflected.y);
    float internal=smoothstep(.49,.69,r);
    float sun=pow(max(0.,dot(normal,normalize(vec3(-.41,.63,.64)))),20.);
    float caustic=pow(max(0.,dot(normal,normalize(vec3(.32,-.78,.53)))),13.);
    float rim=smoothstep(.76,.93,r);
    vec3 incident=mix(vec3(.014,.075,.142),vec3(.48,.86,.93),sky);
    vec3 color=mix(vec3(.015,.12,.19),incident,internal)+rim*vec3(.23,.52,.62);
    color+=sun*vec3(1.11,1.04,.92)+caustic*vec3(.55,.89,1.);
    float alpha=.218+.583*internal+sun+.49*caustic;
    alpha*=1.-smoothstep(1.-aa*.525,1.,r);
    gl_FragColor=vec4(color,opacity*alpha);
  }
`;

// A tap releases a pocket of small air bubbles at the ray's focal point.
// Rise is in world Y, so it remains vertical when the camera rolls.
function pockets(scene: Scene, camera: PerspectiveCamera, current: Vector3) {
  const origins = Array.from({ length: 5 }, () => new Vector4(0, 0, 0, -12));
  const sizes = new Float32Array(origins.length).fill(1);
  const rand = random(149);
  const buffer = Array.from({ length: origins.length * 17 }, () => [
    rand() * 6.28,
    rand(),
    rand(),
  ]).flat();
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(buffer, 3));
  const uniforms = {
    origins: { value: origins },
    current: { value: current },
    sizes: { value: sizes },
    t: { value: 0 },
    resolution: { value: 1 },
  };
  const particles = new Points(
    geometry,
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      fragmentShader,
      vertexShader: `
    varying float opacity,eccentricity;
    uniform vec4 origins[5];
    uniform vec3 current;
    uniform float sizes[5];
    uniform float t,resolution;
    void main(){
      vec4 birth=origins[gl_VertexID/17];
      float scale=sizes[gl_VertexID/17];
      float age=max(0.,t-birth.w-position.z*.243);
      float a=position.x;
      float radius=scale*(.063+.247*position.y)*(1.-exp(-4.4*age));
      float size=scale*(.013+.042*position.z*position.z);
      vec3 p=birth.xyz+current;
      p.x+=radius*sin(a)+.053*sin(t*4.25+a)*age;
      p.z+=radius*cos(a)+.027*cos(t*3.47+a)*age;
      p.y+=age*(.57+size*15.)+sin(a*1.72)*.081;
      vec4 v=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*v;
      opacity=smoothstep(.0,.08,age)*(1.-smoothstep(1.235,2.351,age))*(1.-smoothstep(-.18,0.,p.y));
      opacity*=smoothstep(.277,.73,-v.z)*exp(-.04*max(0.,-v.z-3.));
      eccentricity=1.+size*(2.45+1.9*sin(a+8.78*age));
      gl_PointSize=clamp(resolution*size/max(.26,-v.z),1.,53.);
    }`,
    }),
  );
  particles.frustumCulled = false;
  particles.renderOrder = 13;
  scene.add(particles);
  let index = 0,
    seen = 0,
    last = -12;
  const point = new Vector3();
  let trail: Object3D | undefined;
  let remaining = 0;
  function release(p: Vector3, time: number, scale = 1) {
    sizes[index] = scale;
    origins[index].set(p.x - current.x, p.y, p.z - current.z, time);
    index = (index + 1) % origins.length;
    last = time;
  }
  return (f: Frame, h: number, outlet: Object3D | void) => {
    if (newPress(f, seen, true)) {
      seen = f.press!;
      if (outlet) {
        // Sample the moving outlet over a fraction of a stroke. Once
        // detached, each pulse rises independently through the water.
        trail = outlet;
        remaining = 3;
      } else {
        trail = undefined;
        aim(point, camera, f, true).multiplyScalar(2.46).add(camera.position);
        if (point.y < -0.126) {
          release(point, f.time);
          f.sound?.("bubbles", f.hitX ?? 0);
        }
      }
    }
    if (trail && (remaining === 3 || f.time - last > 0.104)) {
      if (remaining < 3 && f.time - last > 0.35) trail = undefined;
      else {
        const scale = trail.getWorldScale(point).x;
        release(trail.getWorldPosition(point), f.time, scale);
        if (--remaining === 0) trail = undefined;
      }
    }
    particles.visible = f.time - last < 2.66;
    uniforms.t.value = f.time;
    uniforms.resolution.value = h;
  };
}

export function bubbles(
  scene: Scene,
  camera: PerspectiveCamera,
  current: Vector3,
) {
  const interact = pockets(scene, camera, current);
  const rand = random(824);
  const points: number[] = [],
    attributes: number[] = [];
  for (let i = 0; i < 72; i++) {
    const x = rand() - 0.5,
      z = rand() * 9,
      y = rand();
    for (let k = 0; k < 15; k++) {
      points.push(
        x + 0.089 * (rand() - 0.5),
        y + rand() * 0.239,
        z + rand() * 0.67,
      );
      attributes.push(rand() * 352, 0.018 + 0.066 * Math.pow(rand(), 2.72));
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.setAttribute("bubble", new Float32BufferAttribute(attributes, 2));
  const uniforms = {
    t: { value: 0 },

    intensity: { value: 0 },
    current: { value: current },

    resolution: { value: new Vector2() },
  };
  const air = new Points(
    geometry,
    new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      depthWrite: false,
      depthTest: true,
    }),
  );
  air.frustumCulled = false;
  air.renderOrder = 12;
  scene.add(air);
  return (f: Frame, width: number, height: number, outlet: Object3D | void) => {
    interact(f, height, outlet);
    const { time, p } = f;
    const dive = smooth(2.36, 2.536, p) * (1 - smooth(2.62, 2.978, p));
    const rise = smooth(5.17, 5.424, p) * (1 - smooth(5.51, 5.736, p));
    const strength = dive + 0.74 * rise;
    air.visible = strength > 0.03;
    if (!air.visible) return;
    uniforms.resolution.value.set(width, height);
    uniforms.t.value = time;
    uniforms.intensity.value = strength;
  };
}
