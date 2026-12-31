import {
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedMesh,
  Object3D,
  Scene,
  ShaderMaterial,
  Vector3,
  type PerspectiveCamera,
} from "three";
import { mix, mod, smooth } from "../lib/math";
import { type Frame } from "../scene/timeline";
import { commonGLSL, type Environment } from "./core";
import { placeGLSL } from "./instances";
import { flockMesh, fly } from "./flock";
import { chitin, exoskeleton } from "./insect";
import { Branches, surface } from "./mesh";
import { approach, interest, newPress } from "./observe";
import { waterLilies } from "./water-lilies";
import { waterY } from "./route";
import type { Ripple } from "./water-contact";

function darner() {
  const shell = new Branches();
  const body = new Color(0.074, 0.686, 0.739),
    eye = new Color(0.058, 0.414, 0.342);
  const a = (x: number, y: number, z: number) => new Vector3(x, y, z);
  const points = [],
    radius = [];
  for (let i = 0; i < 20; i++) {
    const phase = i / 19;
    points.push(a(0, 0.044 * phase ** 2, 0.09 - 0.81 * phase));
    radius.push(0.016 + 0.014 * (i % 2) + 0.002 * Math.sin(i));
  }
  shell.tube(points, radius, 7, body);
  shell.tube(
    [
      a(0, 0.0, -0.076),
      a(0, 0.013, 0.043),
      a(0, 0.015, 0.11),
      a(0, 0.0, 0.19),
      a(0, 0.044, 0.247),
    ],
    [0.036, 0.077, 0.081, 0.047, 0.009],
    8,
    body,
  );
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = -0.053 + 0.066 * i;
      shell.tube(
        [
          a(0, -0.016, z),
          a(s * 0.063, -0.08, z),
          a(s * 0.067, -0.107, z + 0.146),
        ],
        [0.008, 0.007, 0.002],
        4,
        eye,
      );
    }
  }
  return exoskeleton(
    shell,
    a(0.047, 0.024, 0.219),
    a(0.051, 0.057, 0.055),
    eye,
  );
}

export function dragonflies(
  scene: Scene,
  camera: PerspectiveCamera,
  env: Environment,
  rippleHeight: (x: number, z: number) => number,
) {
  const lilies = waterLilies(scene, env, rippleHeight);
  const bases: { at: Vector3; up?: Vector3; span: number }[] = [
    { at: new Vector3(1.328, 0.564, -24.873), span: 0.164 },
    { at: new Vector3(-1.53, -1.89, -38.812), span: 0.151 },
    ...lilies.perches.map((site, i) => ({ ...site, span: i ? 0.148 : 0.153 })),
    { at: new Vector3(-0.72, waterY + 0.421, -48.9), span: 0.177 },
    { at: new Vector3(1.062, waterY + 0.336, -49.59), span: 0.168 },
    { at: new Vector3(-0.473, waterY + 0.319, -51.775), span: 0.146 },
    { at: new Vector3(0.367, waterY + 0.453, -54.39), span: 0.169 },
  ];
  const body = new InstancedMesh(darner(), chitin(env, true), bases.length);
  body.name = "Dragonflies";
  const shape = surface(6, 13, (u, v) => {
    const chord = Math.sin(Math.PI * (0.057 + v * 0.94)) ** 0.683;
    return [
      0.667 * v,
      0.033 * v * (1 - v) + 0.014 * (0.5 - u),
      0.187 * (u - 0.5) * chord - 0.124 * v,
      u,
      v,
    ];
  });
  const flight = new InstancedBufferAttribute(
    new Float32Array(bases.length * 4),
    1,
  );
  shape.setAttribute("flight", flight);
  const wings = new InstancedMesh(
    shape,
    new ShaderMaterial({
      name: "wildlife",
      uniforms: env,
      transparent: true,
      side: DoubleSide,
      depthWrite: false,
      vertexShader:
        commonGLSL +
        placeGLSL +
        `
      attribute float flight;
      varying vec2 coord;
      varying float flash,warm;
      void main(){
        float index=float(gl_InstanceID);
        float s=mod(index,2.)<.5?-1.:1.;
        float back=mod(floor(index*.5),2.);
        float variant=fract(.618034*floor(index*.25));
        warm=smoothstep(.382,.771,variant);
        float t=seconds*(68.+6.21*variant)+floor(index*.25)*3.63+back*1.387;
        float a=mix(.07+.023*sin(seconds*2.7+back),.532*sin(t-uv.y*.394)+.121,flight);
        vec3 p=vec3(s*position.x*cos(a),.044+position.y+position.x*sin(a),.157+position.z+position.x*(.39-.56*back)-back*.234);
        flash=.54+.417*cos(a*3.);
        coord=uv;
        gl_Position=projectionMatrix*viewMatrix*worldPoint(p);
      }
    `,
      fragmentShader:
        commonGLSL +
        `
      varying vec2 coord;
      varying float flash,warm;
      uniform bool baking;
      void main(){
        float vein=abs(sin(coord.x*15.+.485*sin(coord.y*86.)+coord.y*3.1));
        float lines=smoothstep(.754,.978,vein)+.63*smoothstep(.696,.983,sin(coord.y*103.+coord.x*4.));
        float band=smoothstep(.795,.811,coord.y)*(1.-smoothstep(.891,.912,coord.y))*smoothstep(.56,.71,coord.x);
        if(baking){
          // The clear membrane transmits light. Veins and the dark
          // patch near the tip are the only dense parts of the wing.
          if(max(lines*.76,band)<.83)discard;
          gl_FragColor=vec4(0.);
          return;
        }
        vec3 c=mix(vec3(.16,.967,.921),vec3(.928,.996,.82),flash);
        float wingTint=warm*(1.-smoothstep(.111,.57,coord.y));
        c=mix(c,vec3(.886,.427,.068),.773*wingTint);
        gl_FragColor=vec4(mix(c,vec3(.028,.106,.133),band),(.104+.201*flash+.097*lines+.261*band+.305*wingTint)*smoothstep(.035,.138,coord.y));
      }
    `,
    }),
    bases.length * 4,
  );
  wings.name = "Dragonfly wings";
  wings.material.forceSinglePass = true;
  wings.onBeforeRender = () => {
    wings.material.depthWrite = env.baking.value;
  };
  body.frustumCulled = wings.frustumCulled = false;
  scene.add(body, wings);
  const feet = new Vector3(),
    vertical = new Vector3(0, 1, 0);
  const dummy = new Object3D(),
    focus = bases.map(() => 0),
    flush = bases.map(() => -1),
    startle = bases.map(() => 0);
  let stamp = 0,
    seen = 0;
  return (f: Frame) => {
    const dt = f.time - stamp;
    stamp = f.time;
    lilies.update(stamp, camera);
    const pressed = newPress(f, seen);
    if (pressed) seen = f.press!;
    const slim = 1 - smooth(0.59, 1.3, camera.aspect);
    for (let i = 0; i < bases.length; i++) {
      const { at, up, span } = bases[i];
      const { x, y, z } = at;
      const behind = z - camera.position.z;
      const side = Math.sign(x);
      const size = span * 0.756 * (1 - smooth(15.16, 28, -behind));
      // Retain every slot so wing phases never change as an insect leaves.
      const t = stamp * (1.042 + 0.169 * Math.cos(i)) + 3.476 * i;
      let rest = 0,
        yaw = 0;
      if (up) {
        // A short sally out over the pool. Turn along the tangent of
        // the loop, brake above the leaf, then lower the feet.
        const age = mod(
          stamp + (side > 0 ? 4.332 : 0),
          11.749 + (side > 0 ? 0.637 : 0),
        );
        const phase = smooth(4.456, 9.94, age) * Math.PI * 2;
        rest = 1 - smooth(4.29, 4.997, age) * (1 - smooth(9.49, 10.18, age));
        const s = Math.sin(phase),
          c = Math.cos(phase);
        dummy.position.copy(at);
        dummy.position.x -= side * (0.356 * s + 0.188 * (1 - c));
        dummy.position.z += 0.476 * (1 - c) - 0.187 * s;
        dummy.position.y +=
          (1 - rest) * (0.217 + 0.089 * Math.sin(t * 5.24)) + 0.146 * (1 - c);
        yaw =
          Math.atan2(-side * (0.356 * c + 0.188 * s), 0.476 * s - 0.187 * c) +
          side * 0.673 * rest;
      } else {
        const probe = smooth(0.259, 0.867, Math.sin(0.753 * t + 2.831));
        const fly =
          0.723 * Math.sin(1.812 * t + 0.17) +
          0.124 * Math.cos(4.16 * t + 0.243);
        const near = 1 - smooth(0.25, 1.093, Math.abs(behind));
        const height = y + 0.112 * Math.sin(t) + 0.067 * Math.sin(t * 4.19);
        dummy.position.set(
          x * (1 - 0.472 * slim) + 0.42 * fly + 0.836 * near * side,
          i < 2 ? height : mix(height, waterY + 0.089, 0.845 * probe),
          z + 0.291 * Math.cos(t * 2.113),
        );
      }
      focus[i] = approach(
        focus[i],
        interest(camera, f, dummy.position, 0.22),
        dt,
        5.47,
      );
      // Only a disturbance underneath a low pass makes it dart up.
      const level = dummy.position.y - waterY;
      const crest =
        level < 0.55
          ? Math.abs(rippleHeight(dummy.position.x, dummy.position.z))
          : 0;
      if (pressed && interest(camera, f, dummy.position, 0.096, true) > 0.3)
        flush[i] = stamp + 0.324;
      const alarm = Math.max(
        smooth(0.001, 0.008, crest) * (1 - smooth(0.2, 0.55, level)),
        stamp < flush[i] ? 1 : 0,
      );
      startle[i] = approach(
        startle[i],
        alarm,
        dt,
        alarm > startle[i] ? 21 : 3.29,
      );
      dummy.position.y += focus[i] * 0.371 + startle[i] * 0.32;
      dummy.position.x += side * startle[i] * 0.147;
      if (up) {
        rest *= 1 - smooth(0.002, 0.193, Math.max(focus[i], startle[i]));
        const tilt = feet.copy(vertical).lerp(up, rest).normalize();
        dummy.quaternion.setFromUnitVectors(vertical, tilt);
        dummy.rotateY(yaw + 0.053 * Math.cos(t * 1.72));
        dummy.rotateX(
          (1 - rest) * (0.149 + 0.108 * Math.sin(t) - 0.462 * startle[i]),
        );
        dummy.rotateZ((1 - rest) * 0.283 * Math.cos(t * 2.54));
        feet.set(0, -0.107, 0.159).applyQuaternion(dummy.quaternion);
        dummy.position.addScaledVector(feet, -size);
      } else {
        dummy.rotation.set(
          0.311 + 0.113 * Math.cos(t * 3.17) - 0.478 * startle[i],
          1.389 * Math.cos(t * 0.792) + 2.23 * i,
          0.264 * Math.cos(t * 2.619),
          "YXZ",
        );
      }
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      body.setMatrixAt(i, dummy.matrix);
      for (let j = 0; j < 4; j++) {
        wings.setMatrixAt(i * 4 + j, dummy.matrix);
        flight.setX(i * 4 + j, 1 - rest);
      }
    }
    flight.needsUpdate = true;
    body.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
  };
}

// The lower birds fish as they cross the near side of their circle. They
// swing towards the visitor, touch the water once and climb away.
const fishing = [5, 7];
const strike = Math.PI / 2;
function soar(i: number, time: number, out: Vector3) {
  const trail = i >= 5;
  const a =
    time * (trail ? 0.192 : 0.148) +
    (trail ? 3.11 : 1.281) +
    0.096 * i +
    0.049 * Math.sin(i * 3.411);
  const spread = i % 2 ? -1 : 1;
  out.set(
    19.73 * Math.cos(a) - 1.174,
    waterY +
      (trail ? 2.447 : 5.443) +
      0.76 * Math.sin(a * 5.261 + i) +
      0.349 * spread * i,
    -38.24 + 9.4 * Math.sin(a) + 0.549 * spread * i,
  );
  if (!fishing.includes(i)) return Infinity;
  out.y = waterY + 2.9 + 0.4 * Math.sin(a * 3 + i);
  const from = mod(a - strike + Math.PI, 2 * Math.PI) - Math.PI;
  const dip = Math.exp(-((from / 0.21) ** 2));
  out.y = mix(out.y, waterY + 0.07, dip);
  out.z += 5.6 * Math.exp(-((from / 0.52) ** 2));
  return from;
}

// A small flock over the headland at sundown. A raised wrist and longer
// primary feathers give a readable outline against the last strip of sky.
export function seabirds(scene: Scene, env: Environment, ripple?: Ripple) {
  const flock = flockMesh(scene, env, 8, "coast");
  const object = new Object3D();
  const passed = Array.from({ length: flock.count }, () => 0);
  return ({ time, still }: Frame) => {
    for (let i = 0; i < flock.count; i++) {
      let from = Infinity;
      const climb = fly(
        object,
        (t, out) => {
          const angle = soar(i, t, out);
          if (t === time) from = angle;
        },
        time,
      );
      if (!still && passed[i] < 0 && from >= 0 && from < 0.05)
        ripple?.(object.position.x, object.position.z, time, 0.83);
      passed[i] = from;
      object.rotation.z += 0.06 * Math.sin(time * 0.57 + i);
      object.scale.setScalar(
        (i >= 5 ? 1.079 : 1.34) + 0.232 * Math.sin(1.713 * i),
      );
      // A few lazy beats now and then in level flight.
      const lazy = 0.09 * Math.sin(time * 0.61 + 2.4 * i);
      flock.put(i, object, smooth(-0.06, 0.22, climb + lazy));
    }
    flock.commit();
  };
}
