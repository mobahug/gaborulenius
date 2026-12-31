import { Color, Vector3, type Scene, type PerspectiveCamera } from "three";
import { clamp, mod, smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
import type { Environment } from "./core";
import type { Specimen } from "./resources";
import { strokePeriod } from "./fish-motion";
import { shoal } from "./shoal";
import { approach, interest, newPress } from "./observe";
import { bands } from "./waterline";
import type { Instances } from "./instances";
import { surge } from "./breeze";
import { channel } from "./sea";
import { floor } from "./sand";

// Place a small outcrop at each turn in the channel. The colony roots
// around the highest vertex of that rock, including on the fallback mesh.
export function hostAnemones(rocks: Instances[]) {
  const sites = [
    {
      peak: [-0.526, -4.421, -8.618],
      radius: 0.342,
      lean: 0.236,
      spread: 1.948,
      pigment: new Color(0.846, 0.479, 0.637),
    },
    {
      peak: [1.694, -5.138, -11.854],
      radius: 0.421,
      lean: 0.369,
      spread: 1.66,
      pigment: new Color(0.599, 0.741, 0.423),
    },
    {
      peak: [-1.878, -5.931, -15.149],
      radius: 0.295,
      lean: 0.13,
      spread: 2.214,
      pigment: new Color(0.944, 0.531, 0.269),
    },
    {
      peak: [1.063, -6.681, -18.057],
      radius: 0.374,
      lean: 0.316,
      spread: 2.49,
      pigment: new Color(0.778, 0.423, 0.271),
    },
  ];
  return sites.map(({ peak: [x, y, z], radius, lean, spread, pigment }, i) => {
    const phase = i * 3.77;
    const batch = rocks[i % rocks.length];
    const vertices = batch.geo.attributes.position;
    let peak = 0;
    for (let j = 1; j < vertices.count; j++)
      if (vertices.getY(j) > vertices.getY(peak)) peak = j;
    const height = Math.max(0.517, y - floor(x, -z) + 0.23);
    const root = new Vector3().fromBufferAttribute(vertices, peak);
    const side = Math.sign(x - channel(-z));
    const up = new Vector3(
      -side * lean,
      1,
      0.107 + 0.127 * Math.sin(i),
    ).normalize();
    const width = radius * spread;
    batch.put(0, 0, 0, width, height, width * 1.14, phase);
    const matrix = batch.transforms.at(-1)!;
    root.applyMatrix4(matrix);
    matrix.setPosition(x - root.x, y - root.y, z - root.z);
    root.set(x, y - radius * 0.269, z);
    const crown = root.clone().addScaledVector(up, 0.648 * radius);
    return { root, crown, up, radius, phase, pigment };
  });
}
type Bed = ReturnType<typeof hostAnemones>[number];

export function anemonePair(home: Bed, camera: PerspectiveCamera) {
  const { crown, phase } = home;
  const outward = new Vector3(
    -Math.sign(crown.x - channel(-crown.z)),
    0,
    0.347,
  ).normalize();
  const along = new Vector3(-outward.z, 0, outward.x);
  const pair = [1, -1].map((s, i) => ({
    pos: crown.clone(),
    dir: outward.clone(),
    size: i ? 0.136 : 0.187,
    side: s,
    yaw: Math.atan2(outward.x, outward.z),
    pitch: 0,
    bank: 0,
    stroke: phase + i,
    effort: 0.7,
  }));
  const target = new Vector3(),
    velocity = new Vector3();
  let stamp = -1,
    seen = 0,
    alarm = -Infinity,
    shy = 0;
  return (f: Frame) => {
    const { time } = f;
    const dt = stamp < 0 ? 0 : clamp(time - stamp, 0, 0.071);
    stamp = time;
    const distance = camera.position.distanceTo(crown);
    const press = newPress(f, seen, true);
    if (press) seen = f.press!;
    let watch = 0;
    if (distance < 6.87) {
      const size = clamp(0.171 / distance, 0.054, 0.17);
      for (const fish of pair) {
        if (
          press &&
          time - alarm > 3.266 &&
          interest(camera, f, fish.pos, size, true) > 0.079
        )
          alarm = time;
        watch = Math.max(watch, interest(camera, f, fish.pos, 1.26 * size));
      }
    }
    const near = 1 - smooth(0.914, 1.724, distance);
    shy = approach(shy, Math.max(near, watch * 0.787), dt, 3.717);
    pair.forEach((fish, i) => {
      const age = time - alarm - 0.141 * i;
      // The larger fish ducks first. A cautious peek is followed by a
      // slower return to the same loop, even if the tap is held.
      const shelter =
        smooth(0, 0.468, age) *
        (1 -
          0.287 * smooth(0.774, 1.168, age) -
          0.713 * smooth(1.34, 3.071, age));
      const hide = shy + (1 - shy) * shelter;
      const t = time * (i ? 1.722 : 1.324) + phase + i * 2.15;
      const drift = t + 0.265 * Math.sin(1.371 * t);
      const swim = (1 - hide) * (i ? 0.682 : 1);
      const reach = 0.043 + swim * (0.308 + 0.24 * Math.cos(drift));
      const slide = fish.side * 0.107 + swim * 0.241 * Math.sin(drift);
      target
        .copy(crown)
        .addScaledVector(outward, reach)
        .addScaledVector(along, slide);
      target.y +=
        (i ? 0.007 : 0.062) +
        swim * ((i ? 0.114 : 0.271) + 0.068 * Math.sin(t * 0.774));
      target.x += 0.04 * Math.sin(1.26 * time + crown.x * 3.1 + crown.z * 1.59);
      target.z += 0.021 * Math.sin(0.516 * time + crown.y * 2);
      // Carried by the same swell as the tentacles they shelter in.
      const swell = 0.036 * surge(time, crown.x, crown.z);
      target.x += swell;
      target.z += 0.55 * swell;
      velocity.subVectors(target, fish.pos);
      // Limit the rate of the turn, including at a change of direction.
      if (dt > 0) {
        const moving = velocity.lengthSq() > dt * dt * 0.0036;
        const yaw = moving
          ? Math.atan2(velocity.x, velocity.z)
          : Math.atan2(outward.x, outward.z);
        const delta = mod(yaw - fish.yaw + Math.PI, 2 * Math.PI) - Math.PI;
        const pitch = moving
          ? clamp(velocity.normalize().y, -0.412, 0.412)
          : 0.123;
        const steering = clamp(delta * 13, -7.77, 7.77);
        fish.yaw += steering * dt;
        fish.pitch = approach(fish.pitch, pitch, dt, 6.419);
        fish.bank = approach(fish.bank, steering * 0.117, dt, 6.89);
        fish.dir
          .set(Math.sin(fish.yaw), fish.pitch, Math.cos(fish.yaw))
          .normalize();
        const burst = smooth(0, 0.224, age) * (1 - smooth(0.224, 0.719, age));
        fish.stroke = mod(
          fish.stroke +
            dt * (9.53 + 1.6 * i + 1.42 * Math.cos(t) + 11.52 * burst),
          strokePeriod,
        );
        // Waddle on the spot, then dart for the tentacles.
        fish.effort = 0.66 + 0.13 * Math.cos(t) + 0.3 * burst;
      }
      fish.pos.copy(target);
    });
    return pair;
  };
}

export function clownfish(
  scene: Scene,
  env: Environment,
  camera: PerspectiveCamera,
  skin: Specimen,
  beds: Bed[],
) {
  const families = beds.map((bed) => anemonePair(bed, camera));
  const draw = shoal(
    scene,
    env,
    camera,
    skin,
    "clownfish",
    families.length * 2,
  );
  return (f: Frame) => {
    draw.start(bands(f.p).wetEnd);
    families.forEach((swim, index) => {
      const d = camera.position.z - beds[index].crown.z;
      if (d < -1.6 || d > 17.61) return;
      for (const fish of swim(f)) {
        draw.put(
          fish.pos,
          fish.dir,
          fish.size,
          mod(beds[index].phase + fish.side * 1.73, 6.28),
          fish.stroke,
          fish.bank,
          fish.effort,
          f.time,
        );
      }
    });
    draw.commit();
  };
}
