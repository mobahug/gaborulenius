import {
  BufferGeometry,
  Color,
  Vector3,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  Scene,
  ShaderMaterial,
} from "three";
import {
  deckLength as length,
  plankCount,
  plankPitch as pitch,
} from "../scene/trail";
import type { Garden } from "./hanging";
import { random } from "../lib/math";

import type { Resources } from "./resources";
import { commonGLSL, heightGLSL, type Environment } from "./core";
import { Branches } from "./mesh";
import { wood } from "./wood";
import { lightingGLSL } from "./sun";

// World units in metres. Both anchor points are permanently fixed.
// Individual wooden slats are rigid and the rope follows a fixed catenary.
export { length };
const postX = 0.937;
export const nearPost = new Vector3(postX + 0.016, 1.5, 0);
const halfWidth = 0.805;
const sag = 1.263;
export const height = (z: number) =>
  (sag * (Math.cosh((z - length * 0.5) / 32) - Math.cosh(length / 64))) /
  (Math.cosh(length / 64) - 1);

const outside = (side: number, z: number, v: number) =>
  side * (halfWidth - 0.027 + 0.18 * v + 0.009 * Math.sin(z * 1.3));
const railRise = (s: number) => 1.162 + 0.004 * Math.sin(s * 4.38);
export function handrail(side: number, along: number) {
  return new Vector3(
    outside(side, along, 0.921),
    height(along) + railRise(along),
    -along,
  );
}

function crossingMesh(garden: Garden) {
  const rand = random(134118);
  const position: number[] = [],
    uv: number[] = [],
    attr: number[] = [],
    indices: number[] = [];
  function vertex(
    x: number,
    y: number,
    z: number,
    u: number,
    v: number,
    part: number,
    shade: number,
  ) {
    position.push(x, height(z) + y, -z);
    uv.push(u, v);
    attr.push(part, shade);
  }
  function quad() {
    const a = position.length / 3 - 4;
    indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  // Match the six individual boards of the material, avoiding the seams.
  const ranges = [0, 0.17, 0.337, 0.5, 0.668, 0.823, 0.997];
  for (let n = 0; n < plankCount; n++) {
    const slot = Math.floor(rand() * 6);
    const flip = rand() > 0.5;
    const shift = (rand() - 0.5) * 0.043;
    const width = halfWidth + 0.035 * rand();
    const y = (rand() - 0.5) * 0.019;
    const start = pitch * n + 0.004 + rand() * 0.011;
    const end = pitch * (n + 1) - 0.002;
    const light = 0.84 + rand() * 0.26;
    const roll = (rand() - 0.5) * 0.023;
    for (const z of [start, end]) {
      for (const sign of [-1, 1]) {
        const v =
          1 - (z === end ? ranges[slot] + 0.007 : ranges[slot + 1] - 0.006);
        vertex(
          shift + sign * width,
          y + sign * roll,
          z,
          ((flip ? -1 : 1) * sign + 1) / 2,
          v,
          0,
          light,
        );
      }
    }
    quad();
    for (const offset of [0, -0.076]) {
      for (const sign of [-1, 1]) {
        vertex(
          shift + sign * width,
          y + sign * roll + offset,
          start,
          0.5 + 0.49 * sign,
          ranges[slot] + 0.016 - offset,
          0,
          offset ? 0.078 : 0.37,
        );
      }
    }
    quad();
  }
  // The woven side panels have a little rake. Round cables catch the light
  // on the top surface even as they slide past the camera at grazing angles.
  const spans = 9;
  const span = length / spans;
  for (const side of [-1, 1]) {
    for (let i = 0; i < spans; i++) {
      const n = 24;
      const flip = (i + (side === 1 ? 1 : 0)) % 3 === 0;
      for (let j = 0; j <= n; j++) {
        const along = j / n;
        const z = span * (i + along);
        const u = 0.053 + 0.894 * (flip ? 1 - along : along);
        for (const v of [0, 1]) {
          vertex(outside(side, z, v), -0.132 + v * 1.404, z, u, v, 1, 1);
        }
        if (j) quad();
      }
      const sides = 12;
      for (let j = 0; j <= n; j++) {
        const along = j / n;
        const z = span * (i + along);
        const u = 0.053 + 0.894 * (flip ? 1 - along : along);
        const knot = Math.pow(
          Math.max(Math.cos(along * 4 * Math.PI * 2), 0),
          8,
        );
        const r = 0.045 + 0.014 * knot;
        const x = outside(side, z, 0.921);
        const y = railRise(z);
        for (let k = 0; k <= sides; k++) {
          const a = (k / sides) * Math.PI * 2;
          const vx = Math.cos(a),
            vy = Math.sin(a);
          const light =
            0.59 +
            0.51 * Math.max(0, 0.66 * vx + 0.84 * vy) +
            0.37 * Math.max(0, vy);
          const point = position.length / 3;
          vertex(x + r * vx, y + r * vy, z, u, 0.921 + 0.033 * vy, 2, light);
          if (k && j) {
            const q = point - sides - 1;
            indices.push(q - 1, point - 1, q, point - 1, point, q);
          }
        }
      }
    }
  }
  // Rope lashings wind around the handrail at the head of each stay.
  // Vary their tension and the angle of the turn along the crossing.
  const segments = 24,
    strands = 5;
  for (const side of [-1, 1]) {
    for (let i = 1; i < spans * 4; i++) {
      const anchor = (i * span) / 4;
      const turns = 1.975 + rand() * 0.566;
      const seed = rand() * Math.PI * 2;
      for (let j = 0; j <= segments; j++) {
        const f = j / segments;
        const theta = seed + side * f * turns * Math.PI * 2;
        const centre = anchor + 0.098 * (f - 0.5) + 0.011 * Math.sin(theta);
        const x = outside(side, centre, 0.921);
        const y = railRise(centre);
        const u = 0.219 + 0.416 * f;
        for (let k = 0; k <= strands; k++) {
          const a = (k * 2 * Math.PI) / strands;
          const r =
            0.056 + 0.003 * Math.cos(theta * 3.1) + 0.0121 * Math.cos(a);
          const light = 0.697 + 0.376 * Math.sin(theta) + 0.148 * Math.cos(a);
          const along = centre + 0.0121 * Math.sin(a);
          const idx = position.length / 3,
            skip = strands + 1;
          vertex(
            x + r * Math.cos(theta),
            y + r * Math.sin(theta),
            along,
            u,
            0.922 + 0.016 * Math.sin(a),
            2,
            light,
          );
          if (j && k)
            indices.push(
              idx - skip - 1,
              idx - 1,
              idx,
              idx - skip - 1,
              idx,
              idx - skip,
            );
        }
      }
      if (rand() < 0.196) {
        const p = new Vector3(
          outside(side, anchor, 0.921),
          height(anchor) + 1.126,
          -anchor,
        );
        garden.hang(p, 0.157 + 0.312 * rand(), -side * 0.855, i % 2);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(position, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geo.setAttribute("materialInfo", new Float32BufferAttribute(attr, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const vertexShader = `
  attribute vec2 materialInfo;
  varying vec2 tex,info;
  varying vec3 world;
  varying vec3 vNormal;
  void main(){
    tex=uv;info=materialInfo;
    world=position;
    vec4 view=modelViewMatrix*vec4(position,1.);
    vNormal=normal;
    gl_Position=projectionMatrix*view;
  }`;
const fragmentShader =
  commonGLSL +
  heightGLSL +
  lightingGLSL +
  `
  uniform sampler2D timber,hemp;

  varying vec2 tex,info;
  varying vec3 world;
  varying vec3 vNormal;
  void main(){
    vec4 sampleColor=info.x<.5?texture2D(timber,tex):texture2D(hemp,tex);
    if(sampleColor.a<.407)discard;
    if(baking){gl_FragColor=vec4(0.);return;}
    vec3 color=sampleColor.rgb;
    vec3 n=normalize(vNormal);
    vec3 eye=normalize(cameraPosition-world);
    float fibre=dot(sampleColor.rgb,vec3(.219,.713,.068));
    n=faceforward(n,-eye,n);
    n=heightNormal(world,n,.0067*fibre);
    if(info.x<.5){
      color=mix(color,vec3(fibre),.217);
      float wet=smoothstep(.193,.437,sampleColor.b+.073*noise(world.zx*5.18));
      // A film of rainwater on the grain catches a broken reflection
      // of the bright opening directly above the bridge.
      vec3 r=reflect(-eye,n);
      float sky=smoothstep(.045,.327,r.y)*(1.-smoothstep(.096,.467,abs(r.x)));
      float sheen=pow(1.-sat(dot(n,eye)),3.);
      float flecks=.38+.62*noise(world.xz*vec2(7.81,31.));
      vec3 highlight=vec3(.907,.94,.942)*(.067+.393*sheen)*sky*flecks;
      float fade=1.-.382*smoothstep(.503,.817,abs(world.x));
      vec3 c=directDay(color,n,world,.179+.427*wet,fade,.036);
      color=c+highlight*(.556+wet)*fade;
    }else{
      float dapple=leafLight(world)*shadow(world,vec3(0.,1.,0.));
      float side=smoothstep(-.83,.91,world.x);
      vec3 light=vec3(1.,.817,.537)*(.331+.694*side)*(.271+.836*dapple);
      color*=vec3(.482,.478,.459)+light;
      if(info.x>1.5)color+=vec3(.122,.124,.082)*dapple;
    }
    color*=info.y;
    gl_FragColor=vec4(color,1.);
  }`;

export function bridge(
  scene: Scene,
  env: Environment,
  res: Resources,
  garden: Garden,
) {
  const timber = res.get("/scene/timber.webp"),
    rope = res.get("/scene/lashings.webp");
  rope.anisotropy = 8;
  const mat = new ShaderMaterial({
    name: "timber",
    uniforms: { ...env, timber: { value: timber }, hemp: { value: rope } },
    vertexShader,
    fragmentShader,
    side: DoubleSide,
  });
  // Keep the gaps between strands open in the sun's depth map.
  mat.allowOverride = false;
  const mesh = new Mesh(crossingMesh(garden), mat);
  mesh.renderOrder = -2;
  scene.add(mesh);
  const post = new Branches();
  const cedar = new Color(1.43, 1.051, 0.647);
  const straw = new Color(1.476, 1.219, 0.801);
  for (const s of [0, length]) {
    const outside = s === 0 ? 1 : -1;
    for (const dir of [-1, 1]) {
      const root = dir * postX;
      const v = (x: number, y: number, d: number) =>
        new Vector3(root + x * dir, y, -s + outside * d);
      post.tube(
        [
          v(0.017, -0.633, 0.0),
          v(0, 0.01, 0),
          v(0, 0.848, 0),
          v(0.022, 1.457, 0),
          v(0.019, 1.498, 0),
          v(nearPost.x - postX, nearPost.y, 0),
        ],
        [0.169, 0.144, 0.123, 0.119, 0.101, 0.001],
        12,
        cedar,
        1.15,
      );
      post.tube(
        [v(0.012, 1.14, 0), v(0.318, 0.594, 0.62), v(0.736, -0.198, 1.46)],
        [0.044, 0.043, 0.042],
        8,
        straw,
        2.1,
      );
      const cable = [],
        radius = [];
      for (let j = 0; j <= 96; j++) {
        const a = (j * Math.PI) / 8;
        cable.push(
          v(
            0.016 + Math.cos(a) * 0.128,
            0.971 + (0.347 * j) / 96,
            0.132 * Math.sin(a),
          ),
        );
        radius.push(0.0341);
      }
      post.tube(cable, radius, 6, straw, 1.28);
    }
  }
  const stanchions = new Mesh(post.geometry(), wood(env, res));
  scene.add(stanchions);
  return (s: number) => {
    stanchions.visible = mesh.visible = s < length + 1.9;
  };
}
