import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Points,
  Scene,
  ShaderMaterial,
} from "three";
import { random } from "../lib/math";

import { commonGLSL, type Environment } from "./core";

// Distribute suspended specks in a repeating volume. Wrapping happens at
// zero opacity on each of its six faces, even when travelling backwards.
export function motes(scene: Scene, env: Environment, marine: boolean) {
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
      uniforms: env,
      defines: marine ? { SEA: 1 } : {},
      depthWrite: false,
      transparent: true,
      blending: AdditiveBlending,
      vertexShader:
        commonGLSL +
        `
      attribute vec3 seed;
      varying vec3 shade;
      varying float strength,soft;
      void main(){
        vec3 span=vec3(23.,17.,23.);
        float phase=seconds*.38+seed.x;
        vec3 ripple=vec3(cos(phase*.42),.55*sin(phase+seed.y),.4*sin(phase));
        vec3 p=span*position+ripple;
        #ifdef SEA
          p.y+=seconds*(seed.z-.49)*.282;
          p.x+=.103*seconds;
        #else
          p+=vec3(seconds*.118,seconds*(.137+.082*seed.z),seconds*.053);
        #endif
        vec3 corner=vec3(.5,.5,.928);
        vec3 offset=fract((p-cameraPosition)/span);
        vec3 loc=cameraPosition+(offset-corner)*span;
        vec4 v=modelViewMatrix*vec4(loc,1.);
        gl_Position=projectionMatrix*v;
        if(pointer.z>.009&&-v.z>.001){
          vec2 away=(gl_Position.xy/gl_Position.w-pointer.xy)*vec2(lens.x/lens.y,1.);
          float close=1.-smoothstep(.04,.44,length(away));
          float kick=close*(pointer.z+.719*pointer.w)*(1.-smoothstep(1.,10.,-v.z));
          gl_Position.xy+=kick*(away*.415+.092*vec2(-away.y,away.x))*gl_Position.w;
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
