import {
  Color,
  DoubleSide,
  InstancedMesh,
  Object3D,
  Scene,
  ShaderMaterial,
  Vector3,
  type PerspectiveCamera,
} from "three";
import { mix, smooth } from "../lib/math";
import { type Frame } from "../scene/timeline";
import { commonGLSL, type Environment } from "./core";
import { placeGLSL } from "./instances";
import { Branches, surface } from "./mesh";
import { approach, interest } from "./observe";
import { waterY } from "./route";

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
    shell.tube(
      [
        a(s * 0.051, 0.023, 0.163),
        a(s * 0.051, 0.023, 0.223),
        a(s * 0.051, 0.025, 0.269),
      ],
      [0.006, 0.052, 0.006],
      8,
      eye,
    );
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
  return shell.geometry();
}

export function dragonflies(
  scene: Scene,
  camera: PerspectiveCamera,
  env: Environment,
) {
  const bases = [
    [1.328, 0.564, -24.873, 0.164],
    [-1.53, -1.89, -38.812, 0.151],
    [-1.46, waterY + 0.57, -45.793, 0.213],
    [1.73, waterY + 0.516, -47.38, 0.197],
    [-0.72, waterY + 0.421, -48.9, 0.213],
    [1.062, waterY + 0.336, -49.59, 0.188],
    [-0.473, waterY + 0.319, -51.775, 0.146],
    [0.367, waterY + 0.453, -54.39, 0.197],
  ];
  const body = new InstancedMesh(
    darner(),
    new ShaderMaterial({
      vertexColors: true,
      vertexShader:
        placeGLSL +
        `
    varying vec3 vN,vC;
    void main(){
      vN=normalMatrix*mat3(instanceMatrix)*normal;
      vC=color;
      gl_Position=projectionMatrix*viewMatrix*worldPoint(position);
    }`,
      fragmentShader: `
    varying vec3 vN,vC;
    void main(){
      vec3 n=normalize(vN);
      float rim=1.-abs(n.z);
      float gloss=pow(max(0.,dot(n,normalize(vec3(.33,.56,.63)))),18.);
      gl_FragColor=vec4((.791+.23*n.y)*vC+vec3(.105,.257,.324)*rim+gloss*.62,1.);
    }`,
    }),
    bases.length,
  );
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
  const wings = new InstancedMesh(
    shape,
    new ShaderMaterial({
      uniforms: env,
      transparent: true,
      side: DoubleSide,
      depthWrite: false,
      vertexShader:
        commonGLSL +
        placeGLSL +
        `
      varying vec2 coord;
      varying float flash;
      void main(){
        float index=float(gl_InstanceID);
        float s=mod(index,2.)<.5?-1.:1.;
        float back=mod(floor(index*.5),2.);
        float t=seconds*71.+floor(index*.25)*3.63+back*1.387;
        float a=.532*sin(t-uv.y*.394)+.121;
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
      varying float flash;
      void main(){
        float vein=abs(sin(coord.x*15.+.485*sin(coord.y*86.)+coord.y*3.1));
        float lines=smoothstep(.754,.978,vein)+.63*smoothstep(.696,.983,sin(coord.y*103.+coord.x*4.));
        float band=smoothstep(.795,.811,coord.y)*(1.-smoothstep(.891,.912,coord.y))*smoothstep(.56,.71,coord.x);
        vec3 c=mix(vec3(.16,.967,.921),vec3(.928,.996,.82),flash);
        gl_FragColor=vec4(mix(c,vec3(.028,.176,.198),band),(.112+.237*flash+.097*lines+.261*band)*smoothstep(.035,.138,coord.y));
      }
    `,
    }),
    bases.length * 4,
  );
  wings.material.forceSinglePass = true;
  body.frustumCulled = wings.frustumCulled = false;
  scene.add(body, wings);
  const dummy = new Object3D(),
    focus = bases.map(() => 0);
  let stamp = 0;
  return (f: Frame) => {
    const dt = f.time - stamp;
    stamp = f.time;
    const slim = 1 - smooth(0.59, 1.3, camera.aspect);
    for (let i = 0; i < bases.length; i++) {
      const [x, y, z, scale] = bases[i];
      const behind = z - camera.position.z;
      // Keep an insect's wing phase stable as its neighbours leave the view.
      // With this small group, retaining each slot costs very little.
      const t = stamp * (1.042 + 0.169 * Math.cos(i)) + 3.476 * i;
      const s = Math.sin(t),
        probe = smooth(0.259, 0.867, Math.sin(0.753 * t + 2.831));
      const fly =
        0.723 * Math.sin(1.812 * t + 0.17) + 0.124 * Math.cos(4.16 * t + 0.243);
      const near = 1 - smooth(0.25, 1.093, Math.abs(behind));
      const height = y + 0.112 * s + 0.067 * Math.sin(t * 4.19);
      dummy.position.set(
        x * (1 - 0.472 * slim) + 0.42 * fly + 0.836 * near * Math.sign(x),
        i < 2 ? height : mix(height, waterY + 0.089, 0.845 * probe),
        z + 0.291 * Math.cos(t * 2.113),
      );
      focus[i] = approach(
        focus[i],
        interest(camera, f, dummy.position, 0.22),
        dt,
        5.47,
      );
      dummy.position.y += focus[i] * 0.371;
      dummy.rotation.set(
        0.311 + 0.113 * Math.cos(t * 3.17),
        1.389 * Math.cos(t * 0.792) + 2.23 * i,
        0.264 * Math.cos(t * 2.619),
        "YXZ",
      );
      dummy.scale.setScalar(scale * 0.756 * (1 - smooth(15.16, 28, -behind)));
      dummy.updateMatrix();
      body.setMatrixAt(i, dummy.matrix);
      for (let j = 0; j < 4; j++) wings.setMatrixAt(i * 4 + j, dummy.matrix);
    }
    body.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
  };
}

// A small flock over the headland at sundown. A raised wrist and longer
// primary feathers give a readable outline against the last strip of sky.
export function seabirds(scene: Scene, env: Environment) {
  const wing = surface(38, 7, (u, v) => {
    const w = 2 * u - 1,
      d = Math.abs(w),
      tip = Math.sin(d * Math.PI);
    const chord =
      0.19 * (1 - Math.pow(d, 2.1)) + 0.134 * Math.exp(-d * 19) + 0.027;
    const elbow = 0.21 * tip - 0.239 * d * d;
    const z =
      elbow +
      chord * (v - 0.58) -
      0.047 * (1 - v) * Math.cos(68 * d) * d +
      0.142 * Math.exp(-d * 14);
    return [w, 0.097 * tip + 0.058 * Math.sin(Math.PI * v), z, u, v];
  });
  const material = new ShaderMaterial({
    uniforms: env,
    side: DoubleSide,
    vertexShader:
      commonGLSL +
      placeGLSL +
      `
      void main(){
        float i=float(gl_InstanceID);
        float w=abs(position.x),t=seconds*(.838+.042*i)+i*21.35;
        float flap=smoothstep(-.24,.879,sin(t));
        vec3 p=position;
        p.y+=w*(.137+.382*flap*sin(t*9.39-1.446*w))-.168*w*w;
        gl_Position=projectionMatrix*viewMatrix*worldPoint(p);
      }
    `,
    fragmentShader: `void main(){gl_FragColor=vec4(.093,.069,.094,1.);}`,
  });
  const flock = new InstancedMesh(wing, material, 8),
    object = new Object3D();
  flock.frustumCulled = false;
  scene.add(flock);
  return ({ time }: Frame) => {
    for (let i = 0; i < flock.count; i++) {
      const a = time * 0.148 + 0.085 * i + 0.049 * Math.sin(i * 3.411) + 1.281;
      const spread = i % 2 ? -1 : 1;
      object.position.set(
        19.73 * Math.cos(a) - 1.174,
        waterY + 5.443 + 0.76 * Math.sin(a * 5.261 + i) + 0.349 * spread * i,
        -38.24 + 9.4 * Math.sin(a) + 0.549 * spread * i,
      );
      object.scale.setScalar(0.67 + 0.116 * Math.sin(1.713 * i));
      object.rotation.set(
        0.118,
        Math.atan2(-19.73 * Math.sin(a), 9.4 * Math.cos(a)),
        0.273 * Math.cos(time * 0.57 + i),
        "YXZ",
      );
      object.updateMatrix();
      flock.setMatrixAt(i, object.matrix);
    }
    flock.instanceMatrix.needsUpdate = true;
  };
}
