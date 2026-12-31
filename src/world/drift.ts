import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Points,
  Scene,
  ShaderMaterial,
  Vector3,
} from "three";
import { clamp, random, smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";

import { commonGLSL, type Environment } from "./core";
import { waterY } from "./route";

// The camera tracks the passing animals. Let particles and detached
// bubbles stream past together to show the water moving relative to them.
// Integrate velocity instead of multiplying the chapter by elapsed time,
// which would sweep the whole volume sideways on a scroll or tab resume.
export function seaCurrent() {
  const offset = new Vector3();
  let stamp = 0;
  function carry({ time, p, still }: Frame) {
    const dt = still ? 0 : clamp(time - stamp, 0, 0.104);
    stamp = time;
    const channel = smooth(3.38, 3.951, p) * (1 - smooth(4.398, 4.604, p));
    const deep = smooth(4.397, 4.611, p) * (1 - smooth(4.819, 5.206, p));
    offset.x += dt * (0.103 + 0.577 * channel - 0.636 * deep);
    const inlet = 1 - smooth(2.824, 3.257, p);
    offset.z -= dt * (0.247 * inlet + 0.093 * channel + 0.518 * deep);
    return offset;
  }
  return { offset, carry };
}

// Distribute suspended specks in a repeating volume. Wrapping happens at
// zero opacity on each of its six faces, even when travelling backwards.
export function motes(scene: Scene, env: Environment, marine?: Vector3) {
  const rand = random(marine ? 1936 : 24);
  const coords: number[] = [],
    vals: number[] = [];
  for (let i = 0; i < (marine ? 5100 : 1900); i++) {
    coords.push(rand(), rand(), rand());
    vals.push(rand() * 43, rand() ** 3, rand());
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(coords, 3));
  geo.setAttribute("seed", new Float32BufferAttribute(vals, 3));
  const particles = new Points(
    geo,
    new ShaderMaterial({
      uniforms: marine ? { ...env, current: { value: marine } } : env,
      defines: marine ? { SEA: 1 } : {},
      depthWrite: false,
      transparent: true,
      blending: AdditiveBlending,
      vertexShader:
        commonGLSL +
        `
      attribute vec3 seed;
      #ifdef SEA
        uniform vec3 current;
      #endif
      varying vec3 shade;
      varying float strength,soft;
      void main(){
        vec3 span=vec3(23.,17.,23.);
        float phase=seconds*.38+seed.x;
        vec3 ripple=vec3(cos(phase*.42),.55*sin(phase+seed.y),.4*sin(phase));
        vec3 p=span*position+ripple;
        #ifdef SEA
          p.y+=seconds*(seed.z-.49)*.282;
          p+=current;
        #else
          p+=vec3(seconds*.118,seconds*(.137+.082*seed.z),seconds*.053);
        #endif
        vec3 corner=vec3(.5,.5,.928);
        vec3 offset=fract((p-cameraPosition)/span);
        vec3 loc=cameraPosition+(offset-corner)*span;
        vec4 v=modelViewMatrix*vec4(loc,1.);
        gl_Position=projectionMatrix*v;
        float spark=0.;
        if(pointer.z>.009&&-v.z>.001){
          vec2 away=(gl_Position.xy/gl_Position.w-pointer.xy)*vec2(lens.x/lens.y,1.);
          float close=1.-smoothstep(.04,.44,length(away));
          float kick=close*(pointer.z+.719*pointer.w)*(1.-smoothstep(1.,10.,-v.z));
          gl_Position.xy+=kick*(away*.415+.092*vec2(-away.y,away.x))*gl_Position.w;
          spark=close*(pointer.z+.719*pointer.w)*(1.-smoothstep(5.,17.,-v.z));
        }
        float z=max(.18,-v.z);
        vec3 fade=smoothstep(vec3(.0),vec3(.092),min(offset,1.-offset));
        strength=fade.x*fade.y*fade.z*smoothstep(.22,1.,z);
        strength*=.56+.44*sin(phase*(.68+seed.z));
        float alignment=sat(dot(normalize(loc-cameraPosition),sun));
        soft=1.-smoothstep(.45,3.,z);
        #ifdef SEA
          shade=mix(vec3(.262,.742,.888),vec3(.32,.772,1.05),dark);
          shade+=seed.z*vec3(.37,.33,.23);
          strength*=(.15+.66*seed.y)*(.63+.475*alignment+dark*.71)*exp(-z*.058);
          float extent=(1.+seed.y*2.7+soft*4.)*(.46+.41*dark);
          // In the dark some of the plankton flashes blue by itself, and
          // all of it lights up in water stirred by a hand.
          float flash=step(.3,seed.z)*pow(.5+.5*sin(seconds*(.41+.5*seed.y)+seed.x*7.),7.);
          float glow=dark*(1.4*flash+3.2*spark)*fade.x*fade.y*fade.z*smoothstep(.4,1.6,z)*exp(-z*.047);
          shade=mix(shade,vec3(.11,.68,1.12),sat(glow*3.));
          strength+=glow;
          extent+=7.*sat(glow)*smoothstep(1.5,5.,z);
        #else
          shade=mix(vec3(.97,.785,.335),vec3(.992,.986,.671),seed.z);
          strength*=.095+.88*seed.y*pow(sat(alignment+.15),3.);
          float extent=.64+seed.y*2.86+soft*5.81;
        #endif
        gl_PointSize=clamp(screen.y*.0091*extent/z,1.,36.);
      }`,
      fragmentShader: `
      varying vec3 shade;
      varying float strength,soft;
      void main(){
        vec2 st=gl_PointCoord*2.-1.;
        float r=dot(st,st);
        float a=(.86-.48*soft)*exp(-r*(7.-4.*soft))+.18*exp(-r*2.);
        gl_FragColor=vec4(shade,a*strength);
      }`,
    }),
  );
  particles.renderOrder = 10;
  particles.frustumCulled = false;
  scene.add(particles);
}

// Fireflies wander low among the palms on both sides of the sunset shore.
// Each keeps its own rhythm, dark for most of the cycle.
export function fireflies(scene: Scene, env: Environment) {
  const rand = random(7219);
  const coords: number[] = [],
    vals: number[] = [];
  for (let i = 0; i < 72; i++) {
    const side = i % 2 ? 1 : -1;
    coords.push(
      side * (2.7 + 6.4 * rand()) + 0.4,
      waterY + 0.5 + 2.5 * rand() ** 1.6,
      -14.6 - 9.5 * rand(),
    );
    vals.push(rand() * 43, rand(), rand());
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(coords, 3));
  geo.setAttribute("seed", new Float32BufferAttribute(vals, 3));
  const lights = new Points(
    geo,
    new ShaderMaterial({
      uniforms: env,
      depthWrite: false,
      transparent: true,
      blending: AdditiveBlending,
      vertexShader:
        commonGLSL +
        `
      attribute vec3 seed;
      varying float strength;
      void main(){
        float t=seconds*(.31+.17*seed.y)+seed.x;
        vec3 p=position+vec3(.71*sin(t)+.23*sin(2.7*t),.27*sin(1.63*t+seed.x),.58*cos(.83*t));
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        float pulse=.5+.5*sin(seconds*(1.13+.62*seed.z)+seed.x*3.);
        strength=.1+1.1*pow(pulse,3.);
        gl_PointSize=clamp(screen.y*.21*(.7+.5*seed.y)/max(.5,-v.z),3.,44.);
      }`,
      fragmentShader: `
      varying float strength;
      void main(){
        vec2 st=gl_PointCoord*2.-1.;
        float r=dot(st,st);
        float core=exp(-r*34.),halo=.27*exp(-r*5.)*(1.-smoothstep(.6,1.,r));
        gl_FragColor=vec4(mix(vec3(.87,.92,.23),vec3(1.,.98,.72),core),(core+halo)*strength);
      }`,
    }),
  );
  lights.name = "Fireflies";
  lights.renderOrder = 10;
  lights.frustumCulled = false;
  scene.add(lights);
}
