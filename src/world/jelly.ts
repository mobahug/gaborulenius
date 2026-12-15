import {
  CustomBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  DoubleSide,
  Mesh,
  type PerspectiveCamera,
  Quaternion,
  Scene,
  ShaderMaterial,
  Vector3,
  Vector4,
} from "three";
import { mod, smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
import { aim, approach, newPress } from "./observe";
import { jellyGeometry, jellyVertex, jellyFragment } from "./jelly-form";

// Sharp thrust on contraction, a weaker push during refill, then a glide.
// Subtract the current's steady drift to keep the animal near its depth.
function advance(t: number) {
  const u = mod((t - 0.68) / (Math.PI * 2));
  return (
    0.248 * smooth(0.036, 0.361, u) +
    0.097 * smooth(0.48, 0.824, u) -
    0.345 * u -
    0.035
  );
}

// The procession is arranged in metres, all around the descent route.
export function medusae(scene: Scene, camera: PerspectiveCamera) {
  const forms = [0, 1, 2].map((k) => jellyGeometry(false, k));
  const close = jellyGeometry(true, 0);
  const positions = [
    [-2.49, -25.03, -52.55, 3.717],
    [-3.69, -28.08, -50.912, 1.131],
    [1.32, -29.12, -54.78, 1.255],
    [1.042, -22.491, -55.211, 1.481],
    [4.131, -24.37, -54.41, 1.88],
    [6.148, -29.14, -54.06, 2.4],
    [-1.23, -21.49, -62.05, 2.123],
    [-7.21, -25.13, -59.86, 1.87],
    [2.91, -19.01, -48.27, 1.85],
    [-3.19, -17.17, -47.34, 2.041],
    // Keep the small bell ahead of the ascent, including its lateral drift.
    [1.73, -18.96, -53.754, 0.683],
    [-1.29, -31.74, -57.12, 2.13],
    [3.807, -22.304, -67.31, 2.51],
    [-1.58, -24.584, -60.28, 0.732],
    [3.52, -25.252, -60.47, 0.67],
    [-4.84, -25.52, -66.43, 1.98],
  ];
  const animals = positions.map((_, i) => {
    const form = [0, 1, 2, 1, 2, 0, 1, 0, 2, 0, 1, 2, 1, 2, 1, 0][i];
    const uniforms = {
      form: { value: form },
      time: { value: 0 },
      alpha: { value: 1 },
      charge: { value: 0 },
      tint: { value: i * 1.347 },
      stimulus: { value: new Vector4(0, 0, 0, 3) },
    };
    const mat = new ShaderMaterial({
      uniforms,
      transparent: true,
      side: DoubleSide,
      depthWrite: false,
      // Emit light while attenuating the glow behind translucent tissue.
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      vertexShader: jellyVertex,
      fragmentShader: jellyFragment,
    });
    mat.forceSinglePass = true;
    const m = new Mesh(i ? forms[form] : close, mat);
    m.renderOrder = 1;
    scene.add(m);
    return { m, uniforms, flash: -10, phase: 0 };
  });
  let last = 0,
    seen = 0;
  const inverse = new Quaternion(),
    ray = new Vector3(),
    origin = new Vector3(),
    direction = new Vector3(),
    point = new Vector3(),
    up = new Vector3();
  // Intersect in each bell's own frame. A narrow tolerance helps with
  // small distant bells, but a direct hit always takes precedence.
  function nearest(f: Frame, press: boolean) {
    aim(ray, camera, f, press);
    let winner: (typeof animals)[number] | undefined,
      best = Infinity;
    for (const entity of animals) {
      const { m } = entity;
      if (!m.visible) continue;
      inverse.copy(m.quaternion).invert();
      const scale = m.scale.x;
      origin
        .subVectors(camera.position, m.position)
        .applyQuaternion(inverse)
        .divideScalar(scale);
      origin.y = (origin.y - 0.091) * 1.656;
      direction.copy(ray).applyQuaternion(inverse);
      direction.y *= 1.656;
      const length = direction.length();
      direction.divideScalar(length);
      const along = -origin.dot(direction);
      if (along <= 0) continue;
      const distance = (along * scale) / length;
      const gap = origin.lengthSq() - along * along;
      const radius = 0.392;
      const fuzz = ((press ? 0.024 : 0.048) * distance) / scale;
      if (gap > (radius + fuzz) ** 2) continue;
      const front = along - Math.sqrt(Math.max(0, radius * radius - gap));
      const score =
        gap > radius * radius
          ? 100 + (Math.sqrt(gap) * scale) / distance
          : (front * scale) / length;
      if (score >= best) continue;
      best = score;
      winner = entity;
      point.copy(origin).addScaledVector(direction, front);
      point.y = point.y / 1.656 + 0.091;
    }
    return winner;
  }

  return (frame: Frame) => {
    const { p, time } = frame;
    const dt = time - last;
    last = time;
    const press = newPress(frame, seen, true);
    seen = frame.press ?? 0;
    const alpha = smooth(4.465, 4.866, p) * (1 - smooth(5.213, 5.417, p));
    const portrait = 1 - smooth(0.56, 1.114, camera.aspect);
    animals.forEach(({ m, uniforms, phase, flash }, i) => {
      m.visible = alpha > 0.001;
      if (!m.visible) return;
      const [x, y, z, size] = positions[i];
      const drift =
        time *
          (1.051 +
            1.106 / (size + 1.1) +
            0.118 * uniforms.form.value +
            0.066 * Math.sin(1.879 * i)) +
        3.245 * i;
      // Gain a fraction of a stroke on contact. Do not lose that progress
      // as the glow fades or rotate the entire animal by the same amount.
      const t = drift + phase + 1.34 * smooth(0.019, 1.12, time - flash);
      const glow = uniforms.charge.value;
      m.rotation.set(
        0.26 + 0.175 * Math.sin(0.223 * drift) - 0.076 * glow,
        drift * 0.064,
        0.31 * Math.cos(0.17 * drift) - 0.19 + 0.169 * glow,
      );
      m.scale.setScalar(size * (!i ? 1 - 0.187 * portrait : 1));
      up.set(0, 1, 0).applyQuaternion(m.quaternion);
      m.position
        .set(
          x + 0.411 * Math.sin(drift * 0.196) + (!i ? portrait * 2.86 : 0),
          y + 0.66 * Math.cos(drift * 0.273) + (!i ? portrait * 1.72 : 0),
          z + 0.497 * Math.cos(drift * 0.175),
        )
        .addScaledVector(up, (advance(t) + 0.041 * glow) * m.scale.x);
      uniforms.time.value = t;
      uniforms.alpha.value =
        alpha * (i ? 0.682 + 0.096 * Math.cos(i * 2.381) : 0.99);
    });
    if (alpha < 0.001) return;
    const hover =
      frame.cursor && !frame.still ? nearest(frame, false) : undefined;
    const hit = press ? nearest(frame, true) : undefined;
    for (const animal of animals) {
      const { uniforms } = animal;
      const source = uniforms.stimulus.value;
      if (animal === hit && time - animal.flash > 2.42) {
        source.set(point.x, point.y, point.z, 0);
        animal.flash = time;
        animal.phase += 1.34;
      }
      const age = time - animal.flash;
      source.w = Math.min(3, age);
      const response = 1 - smooth(0.154, 1.674, age);
      uniforms.charge.value = approach(
        uniforms.charge.value,
        Math.max(response, animal === hover ? 0.547 : 0),
        dt,
        6.12,
      );
    }
  };
}
