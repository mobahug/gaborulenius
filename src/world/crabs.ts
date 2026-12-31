import {
  Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  type PerspectiveCamera,
  type Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp, mod, smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
import { commonGLSL, type Environment } from "./core";
import { placeGLSL } from "./instances";
import { Branches } from "./mesh";
import { approach, interest, newPress } from "./observe";
import { channel, seaLighting } from "./sea";
import type { sandBed } from "./sand";

type Sample = ReturnType<typeof sandBed>["sample"];

// Distance along the channel, offset from its middle, bearing of the
// track and carapace width.
const homes = [
  [9.35, 0.52, 0.32, 0.098],
  [10.9, -0.66, -0.41, 0.084],
  [12.15, 0.31, 0.12, 0.091],
  [13.7, -0.48, 0.55, 0.104],
  [15.6, 0.6, -0.27, 0.088],
  [17.1, -0.35, 0.21, 0.096],
];
const range = 0.46;
const chance = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

// A crab sidles along one short track without turning its body. It walks
// a little, waits, and walks again. A hand or a diver sends it running to
// the far end, where it stands with its claws up until left alone.
export function sidling(
  index: number,
  sample: Sample,
  camera: PerspectiveCamera,
) {
  const [s, offset, bearing, size] = homes[index];
  const x = channel(s) + offset;
  const track = new Vector3(Math.cos(bearing), 0, Math.sin(bearing));
  const crab = {
    pos: new Vector3(),
    pose: new Matrix4(),
    step: 0,
    gait: 0,
    alert: 0,
    along: 0,
  };
  const up = new Vector3(),
    side = new Vector3(),
    front = new Vector3(),
    right = new Vector3();
  let last = -1,
    seen = 0,
    scare = -Infinity,
    refuge = 1;
  function place() {
    const px = x + track.x * crab.along,
      pz = -s + track.z * crab.along;
    sample(px, -pz, crab.pos, up);
    // The ripples are narrower than the crab. Follow half of their slope.
    up.x *= 0.5;
    up.z *= 0.5;
    up.normalize();
    side.copy(track).addScaledVector(up, -track.dot(up)).normalize();
    front.crossVectors(side, up);
    crab.pose
      .makeBasis(side, up, front)
      .scale(right.setScalar(size))
      .setPosition(crab.pos);
  }
  return (f: Frame) => {
    const { time } = f;
    const first = last < 0;
    const dt = first ? 0 : clamp(time - last, 0, 0.064);
    last = time;
    const leg = 3.1 + 1.7 * chance(index);
    const turn = Math.floor(time / leg + index * 0.37);
    let goal = range * (2 * chance(turn * 3.7 + index * 11.3) - 1);
    if (first) {
      crab.along = goal;
      place();
    }
    const distance = camera.position.distanceTo(crab.pos);
    const span = clamp(0.3 / distance, 0.05, 0.2);
    const tapped = newPress(f, seen, true);
    seen = f.press ?? 0;
    if (
      (!f.still && distance < 1.05) ||
      interest(camera, f, crab.pos, span) > 0.3 ||
      (tapped && interest(camera, f, crab.pos, span, true) > 0.1)
    ) {
      // Commit to one direction for the whole escape.
      if (time - scare > 2.4) refuge = crab.along > 0 ? -1 : 1;
      scare = time;
    }
    const age = time - scare;
    const running = age < 2.4;
    if (running) goal = refuge * range;
    const gap = goal - crab.along;
    const pace = running ? 0.72 : 0.105;
    const move = clamp(gap * 6, -pace, pace) * dt;
    crab.along += move;
    const speed = dt > 0 ? Math.abs(move) / dt : 0;
    crab.gait = approach(crab.gait, smooth(0.006, 0.06, speed), dt, 14);
    // The feet cover the same ground as the body.
    crab.step = mod(crab.step + (move / size) * 7.2, Math.PI * 2);
    crab.alert = approach(
      crab.alert,
      1 - smooth(1.6, 3.4, age),
      dt,
      age < 1 ? 9 : 2,
    );
    place();
    return crab;
  };
}

function shell() {
  const body = new Branches();
  const red = new Color(1.02, 0.4, 0.2),
    pale = new Color(1.12, 0.72, 0.48);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const z = 0.17 - 0.14 * j,
        splay = 0.34 - 0.26 * j;
      const long = 1 - 0.09 * Math.abs(j - 1.2);
      body.tube(
        [
          new Vector3(side * 0.34, 0.2, z),
          new Vector3(side * 0.7 * long, 0.42, z + splay * 0.5),
          new Vector3(side * 0.96 * long, 0.22, z + splay * 0.86),
          new Vector3(side * 1.1 * long, -0.01, z + splay),
        ],
        [0.06, 0.052, 0.036, 0.01],
        5,
        j % 2 ? pale : red,
        1,
        2 + j,
      );
    }
    body.tube(
      [
        new Vector3(side * 0.36, 0.2, 0.24),
        new Vector3(side * 0.64, 0.25, 0.43),
        new Vector3(side * 0.5, 0.23, 0.66),
      ],
      [0.06, 0.07, 0.075],
      6,
      red,
      1,
      1,
    );
    for (const [dx, tip] of [
      [0.05, 0.02],
      [-0.075, -0.15],
    ])
      body.tube(
        [
          new Vector3(side * (0.49 + dx * 0.6), 0.23, 0.68),
          new Vector3(side * (0.45 + dx * 1.7), 0.24, 0.81),
          new Vector3(side * (0.36 + tip * 0.35), 0.23, 0.95),
        ],
        [0.07, 0.055, 0.008],
        5,
        pale,
        1,
        1,
      );
    body.tube(
      [
        new Vector3(side * 0.13, 0.27, 0.29),
        new Vector3(side * 0.15, 0.4, 0.34),
      ],
      [0.024, 0.02],
      5,
      pale,
    );
  }
  function blob(at: Vector3, radius: Vector3, pigment: Color) {
    const g = new SphereGeometry(1, 18, 11);
    const { position } = g.attributes;
    const color: number[] = [];
    for (let i = 0; i < position.count; i++) {
      // Broad shoulders narrow towards the rear edge of the carapace.
      const z = position.getZ(i);
      position.setX(i, position.getX(i) * (0.88 + 0.16 * z));
      const spot =
        0.86 + 0.2 * Math.sin(position.getX(i) * 9) * Math.cos(z * 11);
      color.push(pigment.r * spot, pigment.g * spot, pigment.b * spot);
    }
    g.scale(radius.x, radius.y, radius.z);
    g.translate(at.x, at.y, at.z);
    g.setAttribute("color", new Float32BufferAttribute(color, 3));
    g.setAttribute(
      "kind",
      new Float32BufferAttribute(new Float32Array(position.count), 1),
    );
    return g;
  }
  const black = new Color(0.02, 0.018, 0.02);
  return mergeGeometries([
    body.geometry(),
    blob(new Vector3(0, 0.21, 0), new Vector3(0.5, 0.17, 0.34), red),
    ...[-1, 1].map((k) =>
      blob(
        new Vector3(k * 0.15, 0.42, 0.345),
        new Vector3(0.042, 0.048, 0.042),
        black,
      ),
    ),
  ]);
}

function carapace(env: Environment) {
  const varyings = "varying vec3 vW,vN,coat,local;";
  return new ShaderMaterial({
    name: "crab",
    uniforms: env,
    side: DoubleSide,
    vertexColors: true,
    vertexShader:
      placeGLSL +
      varyings +
      `
      attribute float kind;
      void main(){
        vec3 p=position,state=tint();
        coat=color;local=p;
        float limb=smoothstep(.34,1.02,abs(p.x));
        if(kind>1.5){
          // Neighbouring legs, and the two sides, step in turn.
          float phase=state.r+(kind-2.)*3.1416+step(0.,p.x)*1.5708;
          p.x-=.17*limb*state.g*cos(phase);
          p.y+=.2*limb*state.g*max(0.,sin(phase));
        }else if(kind>.5){
          float reach=smoothstep(.2,.95,p.z);
          p.y+=.34*reach*state.b;
          p.x*=1.+.32*reach*state.b;
        }
        vec4 v=worldPoint(p);
        vW=v.xyz;vN=worldNormal(normal);
        gl_Position=projectionMatrix*viewMatrix*v;
      }`,
    fragmentShader:
      commonGLSL +
      seaLighting +
      varyings +
      `
      void main(){
        vec3 eye=normalize(cameraPosition-vW);
        vec3 n=faceforward(normalize(vN),-eye,normalize(vN));
        float grain=noise(local.xz*31.+local.y*17.);
        vec3 c=coat*(.74+.42*grain);
        float shade=.46+.54*smoothstep(-.02,.3,local.y);
        gl_FragColor=vec4(litWater(c,vW,n,.62,shade),1.);
      }`,
  });
}

export function crabs(
  scene: Scene,
  env: Environment,
  camera: PerspectiveCamera,
  sample: Sample,
) {
  const all = homes.map((_, i) => sidling(i, sample, camera));
  const mesh = new InstancedMesh(shell(), carapace(env), all.length);
  const state = new Color();
  mesh.setColorAt(0, state);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return (f: Frame) => {
    mesh.count = 0;
    if (f.p > 2.5 && f.p < 3.7)
      all.forEach((walk, i) => {
        const d = camera.position.z + homes[i][0];
        if (d < -0.8 || d > 9) return;
        const { pose, step, gait, alert } = walk(f);
        mesh.setMatrixAt(mesh.count, pose);
        mesh.setColorAt(mesh.count++, state.setRGB(step, gait, alert));
      });
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  };
}
