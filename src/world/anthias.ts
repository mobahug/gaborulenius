import {
  Color,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  Object3D,
  type PerspectiveCamera,
  type Scene,
  ShaderMaterial,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp, mix, mod, random, smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
import { surge } from "./breeze";
import { commonGLSL, type Environment } from "./core";
import { strokePeriod } from "./fish-motion";
import { placeGLSL, type Instances } from "./instances";
import { surface } from "./mesh";
import { approach, interest, newPress } from "./observe";
import { channel, seaLighting } from "./sea";

export interface Shelter {
  center: Vector3;
  radius: number;
  height: number;
}

// Choose broad branching colonies beside the channel, far enough apart
// for each to keep its own small cloud of fish.
export function coralShelters(colonies: Instances[], homes: Vector3[]) {
  const all: Shelter[] = [];
  const size = new Vector3();
  for (const { transforms } of colonies)
    for (const m of transforms) {
      size.setFromMatrixScale(m);
      const center = new Vector3().setFromMatrixPosition(m);
      const gap = Math.abs(center.x - channel(-center.z));
      if (size.x < 0.26 || gap < 1.05 || gap > 2.9) continue;
      if (center.z > -10.4 || center.z < -18.2 || center.y > -1.7) continue;
      // Leave the anemones to their clownfish.
      if (homes.some((home) => home.distanceTo(center) < 1.15)) continue;
      all.push({ center, radius: size.x, height: size.y });
    }
  // Prefer a colony with open water above it, close to the diver's own
  // height, over a larger one tucked below a ledge or another coral.
  const score = ({ center, radius }: Shelter) => {
    const covered = all.some(
      (c) =>
        c.center.y > center.y + 0.12 &&
        Math.hypot(c.center.x - center.x, c.center.z - center.z) <
          0.7 * radius + 0.5 * c.radius,
    );
    const eye = -1.7 + 0.24 * center.z;
    return (
      radius -
      0.42 * Math.abs(center.x - channel(-center.z)) -
      0.4 * Math.abs(center.y - eye) -
      (covered ? 1 : 0)
    );
  };
  const ranked = all.map((site) => ({ site, value: score(site) }));
  const chosen: Shelter[] = [];
  for (const { site } of ranked.sort((a, b) => b.value - a.value))
    if (
      chosen.length < 5 &&
      chosen.every((c) => c.center.distanceTo(site.center) > 2.1)
    )
      chosen.push(site);
  return chosen;
}

// Orange anthias pick at plankton just above their coral. Something large
// coming close sends them down between the branches, the nearest first,
// and they rise again one at a time once it has been quiet for a while.
export function anthiasFamily(
  site: Shelter,
  camera: PerspectiveCamera,
  seed: number,
) {
  const rand = random(seed);
  const { center, radius, height } = site;
  // Gather on the open side, where the current brings the food.
  const inward = 0.16 * Math.sign(channel(-center.z) - center.x);
  const crown = center.clone();
  crown.y += height + 0.09;
  const fish = Array.from({ length: 9 }, (_, i) => ({
    pos: new Vector3(),
    dir: new Vector3(0, 0, 1),
    size: 0.072 + 0.034 * rand(),
    angle: i * 2.399 + rand() * 0.6,
    reach: radius * (0.4 + 0.8 * rand()) + 0.1,
    rise: 0.06 + 0.4 * rand(),
    nerve: rand(),
    yaw: rand() * 6.28,
    pitch: 0,
    stroke: rand() * 6.28,
    effort: 0.3,
    hidden: 0,
  }));
  const target = new Vector3(),
    step = new Vector3();
  let last = -1,
    seen = 0,
    scare = -Infinity;
  return (f: Frame) => {
    const { time } = f;
    const first = last < 0;
    const dt = first ? 0 : clamp(time - last, 0, 0.064);
    last = time;
    const distance = camera.position.distanceTo(crown);
    const span = clamp(0.36 / distance, 0.07, 0.24);
    const tapped = newPress(f, seen, true);
    seen = f.press ?? 0;
    if (
      (!f.still && distance < 1.5) ||
      interest(camera, f, crown, span) > 0.3 ||
      fish.some(({ pos }) => interest(camera, f, pos, 0.55 * span) > 0.3) ||
      (tapped && interest(camera, f, crown, span, true) > 0.1)
    ) {
      // A threat that stays only holds them down. It does not restart
      // the staggered rush for cover.
      if (time - scare > 1.4) scare = time;
      else scare = Math.max(scare, time - 0.6);
    }
    const flow = surge(time, center.x, center.z);
    for (const one of fish) {
      const quiet = time - scare;
      const alarmed = quiet > one.nerve * 0.22 && quiet < 2.3 + 3.4 * one.nerve;
      one.hidden = approach(
        one.hidden,
        alarmed ? 1 : 0,
        dt,
        alarmed ? 7.4 : 0.92,
      );
      const h = smooth(0, 1, one.hidden);
      const a = one.angle + 0.42 * Math.sin(time * 0.23 + one.nerve * 9);
      // Short forward pecks at drifting food break up the slow circling.
      const peck =
        0.05 * Math.pow(0.5 + 0.5 * Math.sin(time * 1.1 + one.angle * 5), 6);
      const reach = mix(one.reach, 0.34 * radius, h);
      target.set(
        center.x +
          inward * (1 - h) +
          Math.cos(a) * reach +
          (1 - h) * (0.05 * flow + peck),
        mix(
          crown.y + one.rise + 0.03 * Math.sin(time * 0.71 + one.angle),
          center.y + height * (0.1 + 0.3 * one.nerve),
          h,
        ),
        center.z + Math.sin(a) * reach + (1 - h) * 0.03 * flow,
      );
      step.subVectors(target, one.pos);
      one.pos.copy(target);
      if (first || dt <= 0) continue;
      const speed = step.length() / dt;
      // Feeding fish hold station nose into the current.
      const travelling = smooth(0.07, 0.21, speed);
      const heading =
        travelling > 0.5
          ? Math.atan2(step.x, step.z)
          : -1.9 + 0.5 * Math.sin(one.angle * 3 + time * 0.17);
      const turn = mod(heading - one.yaw + Math.PI, 2 * Math.PI) - Math.PI;
      one.yaw += clamp(turn * 9, -11, 11) * dt;
      one.pitch = approach(
        one.pitch,
        travelling * clamp(step.y / (speed * dt + 1e-6), -0.75, 0.75),
        dt,
        9,
      );
      one.dir.set(Math.sin(one.yaw), one.pitch, Math.cos(one.yaw)).normalize();
      one.effort = approach(
        one.effort,
        0.26 + 0.74 * smooth(0.05, 0.7, speed),
        dt,
        8,
      );
      one.stroke = mod(one.stroke + dt * (8 + 26 * one.effort), strokePeriod);
    }
    return fish;
  };
}

function body() {
  const depth = (v: number) =>
    0.225 * Math.pow(Math.sin(Math.PI * 0.93 * Math.pow(v, 0.62)), 0.8);
  const trunk = surface(12, 12, (u, v) => {
    const a = u * Math.PI * 2,
      r = depth(v);
    return [0.4 * r * Math.cos(a), r * Math.sin(a), 0.5 - 0.72 * v, u, v, 0];
  });
  const tail = surface(6, 3, (u, v) => {
    const y = 2 * u - 1;
    const z = -0.2 - 0.3 * v * (0.52 + 0.48 * Math.abs(y));
    return [0, y * (0.055 + 0.16 * v), z, u, v, 1];
  });
  const fin = (side: number, from: number, to: number, tall: number) =>
    surface(7, 1, (u, v) => {
      const k = mix(from, to, u);
      const lift =
        tall * v * Math.pow(Math.sin(Math.PI * (0.1 + 0.86 * u)), 0.7);
      return [
        0,
        side * (depth(k) * 0.95 + lift),
        0.5 - 0.72 * k - 0.07 * v,
        u,
        v,
        1,
      ];
    });
  return mergeGeometries([
    trunk,
    tail,
    fin(1, 0.3, 0.92, 0.1),
    fin(-1, 0.55, 0.92, 0.09),
  ]);
}

function coat(env: Environment) {
  const varyings = "varying vec3 vW,vN,local;varying float fin,tone;";
  return new ShaderMaterial({
    name: "anthias",
    uniforms: env,
    side: DoubleSide,
    vertexShader:
      placeGLSL +
      varyings +
      `
      attribute float info;
      void main(){
        vec3 p=position,state=tint();
        local=p;fin=info;tone=state.b;
        float aft=.5-p.z;
        p.x+=(.03+.115*state.g)*aft*aft*sin(state.r-aft*4.6);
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
        float back=smoothstep(-.12,.17,local.y);
        vec3 c=mix(vec3(1.36,.77,.63),vec3(1.42,.5,.16),back);
        c*=mix(vec3(1.,1.12,.8),vec3(1.,.82,1.35),tone);
        c=mix(c,c*vec3(1.05,.95,1.2),fin);
        float pupil=length(vec2(local.y-.028,local.z-.372));
        c=mix(c,vec3(.86,.9,.74),(1.-fin)*(1.-smoothstep(.032,.041,pupil)));
        c=mix(c,vec3(.012),(1.-fin)*(1.-smoothstep(.02,.027,pupil)));
        gl_FragColor=vec4(litWater(c,vW,n,.86,.94),1.);
      }`,
  });
}

export function anthias(
  scene: Scene,
  env: Environment,
  camera: PerspectiveCamera,
  sites: Shelter[],
) {
  const families = sites.map((site, i) => anthiasFamily(site, camera, 71 + i));
  const mesh = new InstancedMesh(body(), coat(env), sites.length * 9);
  const pose = new Object3D(),
    state = new Color(),
    ahead = new Vector3();
  mesh.setMatrixAt(0, new Matrix4());
  mesh.setColorAt(0, state);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return (f: Frame) => {
    mesh.count = 0;
    if (f.p > 2.4 && f.p < 3.8)
      families.forEach((swim, i) => {
        const d = camera.position.z - sites[i].center.z;
        if (d < -1 || d > 12) return;
        // Too small to resolve in the haze farther down the channel.
        const shown = 1 - smooth(9.5, 12, d);
        for (const one of swim(f)) {
          pose.position.copy(one.pos);
          pose.lookAt(ahead.copy(one.pos).add(one.dir));
          pose.scale.setScalar(Math.max(0.0001, one.size * shown));
          pose.updateMatrix();
          mesh.setMatrixAt(mesh.count, pose.matrix);
          mesh.setColorAt(
            mesh.count++,
            state.setRGB(one.stroke, one.effort, one.nerve),
          );
        }
      });
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  };
}
