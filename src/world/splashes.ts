import {
  BufferGeometry,
  Float32BufferAttribute,
  Points,
  ShaderMaterial,
  Vector4,
  type PerspectiveCamera,
} from "three";
import { random } from "../lib/math";
import type { Frame } from "../scene/timeline";
import { commonGLSL, type Environment } from "./core";
import { waterY } from "./route";
import { disturbances, type Ripple } from "./water-contact";
import { waves } from "./water-shader";
import { WavePatch } from "./wave-patch";

const gravity = 9.81;
const count = 18;
const capacity = 6;

function spray(env: Environment, rings: Vector4[]) {
  const randomUnit = random(3842);
  // Reuse the same launch velocities for the visible drops and their
  // second, much smaller impacts where they meet the pool again.
  const velocities = Array.from({ length: count * capacity }, (_, k) => {
    const angle = (k + randomUnit() * 0.61) * 2.39996;
    const spread = 0.23 + 0.94 * randomUnit();
    return new Vector4(
      Math.cos(angle) * spread,
      0.716 + randomUnit() * 1.31,
      Math.sin(angle) * spread,
      0.009 + randomUnit() * 0.016,
    );
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(
      velocities.flatMap((v) => [v.x, v.y, v.z]),
      3,
    ),
  );
  geometry.setAttribute(
    "diameter",
    new Float32BufferAttribute(
      velocities.map((v) => v.w),
      1,
    ),
  );
  const drops = new Points(
    geometry,
    new ShaderMaterial({
      uniforms: { ...env, rings: { value: rings } },
      transparent: true,
      depthWrite: false,
      vertexShader:
        commonGLSL +
        waves +
        `
      attribute float diameter;
      uniform vec4 rings[${capacity}];
      varying float strength;
      void main(){
        vec4 hit=rings[gl_VertexID/${count}];
        float age=seconds-hit.z;
        float speed=sqrt(hit.w);
        vec3 p=vec3(hit.x,${waterY},hit.y)+position*speed*age;
        float amount=smoothstep(.058,.367,cameraPosition.y-(${waterY}));
        float lift=position.y*speed*age-${gravity * 0.5}*age*age;
        if(lift<0. || hit.w<=0.){
          gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.;strength=0.;return;
        }
        p.y+=wake(p.xz)*(.42+.58*amount)-${gravity * 0.5}*age*age;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        float pixels=diameter*speed*screen.y*.5*projectionMatrix[1][1]/max(.1,gl_Position.w);
        gl_PointSize=clamp(pixels,1.3,17.);
        strength=smoothstep(.0,.015,lift)*min(1.,pixels*.81);
      }`,
      fragmentShader: `
      uniform float dark;
      varying float strength;
      void main(){
        vec2 st=gl_PointCoord*2.-1.;
        st.x*=1.13;
        float r=dot(st,st);
        float glint=exp(-19.*dot(st+vec2(.34,.37),st+vec2(.34,.37)));
        float rim=smoothstep(.29,.83,r)*(.56+.44*st.y);
        vec3 tint=mix(vec3(.71,.951,.962),vec3(1.,.693,.396),dark);
        vec3 bead=tint*(.27+.79*rim+1.39*glint);
        gl_FragColor=vec4(bead,(1.-smoothstep(.59,1.09,r))*strength*(.63+.37*glint));
      }`,
    }),
  );
  drops.layers.set(2);
  drops.frustumCulled = false;
  drops.visible = false;
  return { velocities, drops };
}

export function splashes(env: Environment) {
  const pond = new WavePatch();
  const rings = Array.from(
    { length: capacity },
    () => new Vector4(0, 0, -6, 0),
  );
  const { velocities, drops } = spray(env, rings);
  let index = 0,
    clock = 0,
    until = -1,
    lastHand = -6;
  function advance(time: number) {
    if (time > until || time < clock - 0.02) {
      if (pond.uniforms.disturbed.value) pond.clear();
      clock = time;
      return;
    }
    clock = Math.max(clock, time - 0.133);
    while (clock + 1 / 60 <= time + 0.000001) {
      pond.step();
      const next = clock + 1 / 60;
      for (let i = 0; i < capacity; i++) {
        const hit = rings[i];
        if (clock - hit.z > 0.48 || hit.w <= 0) continue;
        // As the initial cavity closes, the rebounding column falls
        // back through the water, trailing a second, gentler wave.
        const collapse = hit.z + 0.178 * Math.sqrt(hit.w);
        if (collapse > clock && collapse <= next)
          pond.press(hit.x, hit.y, 0.062 + 0.018 * hit.w, 0.008 * hit.w, false);
        const speed = Math.sqrt(hit.w);
        for (let j = i * count; j < (i + 1) * count; j++) {
          const v = velocities[j];
          const flight = (2 * v.y * speed) / gravity;
          if (hit.z + flight > clock && hit.z + flight <= next) {
            pond.press(
              hit.x + flight * v.x * speed,
              hit.y + flight * v.z * speed,
              0.045,
              v.w * 0.179 * hit.w,
              false,
            );
          }
        }
      }
      clock = next;
    }
  }
  const ripple: Ripple = (x, z, time, strength) => {
    advance(time);
    rings[index].set(x, z, time, strength);
    index = (index + 1) % capacity;
    pond.press(x, z, 0.063 + 0.054 * strength, 0.035 * strength);
    until = time + 2.94;
  };
  const touch = disturbances(
    (x, z, t, p) => {
      lastHand = t;
      ripple(x, z, t, p);
    },
    (x, z, u, v, dt) => {
      lastHand = env.seconds.value;
      until = lastHand + 2.94;
      pond.stroke(x, z, u, v, dt);
    },
    env,
  );
  // Don't move the simulation out from under a visitor for a distant bird.
  const skim: Ripple = (x, z, time, strength) => {
    if (
      time - lastHand > 2.94 &&
      Math.abs(z - env.visitorPosition.value.z) < 15
    )
      ripple(x, z, time, strength);
  };
  function update(cam: PerspectiveCamera, f: Frame) {
    if (f.still) until = -1;
    advance(f.time);
    touch(cam, f);
    pond.upload();
    drops.visible =
      !f.still &&
      rings.some((r) => r.w > 0 && f.time >= r.z && f.time - r.z < 0.48);
  }
  return {
    drops,
    update,
    skim,
    height: pond.height.bind(pond),
    uniforms: pond.uniforms,
  };
}
