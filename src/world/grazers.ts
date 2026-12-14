import { type PerspectiveCamera, type Scene, Vector3 } from "three";
import { clamp, mix, mod, smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
import type { Environment } from "./core";
import { approach, interest, newPress } from "./observe";
import type { Specimen } from "./resources";
import { shoal } from "./shoal";
import { bands } from "./waterline";

function scrape(t: number, at: number) {
  return smooth(at - 0.354, at, t) * (1 - smooth(at + 0.046, at + 0.291, t));
}

// Brief scraping bouts alternate with a circuit of the feeding rock. The
// beak is at (0, -.034, .495) on the normalised parrotfish mesh.
export function grazer(site: Vector3, index: number) {
  const side = index ? -1 : 1,
    size = index ? 0.471 : 0.429,
    period = index ? 9.527 : 11.086;
  const radius = index ? 0.51 : 0.449;
  const phase = index ? 4.8 : 1.75;
  const pos = site.clone(),
    dir = new Vector3();
  const body = { pos, dir, size, phase, stroke: phase, bank: 0 };
  let last = -1,
    alarm = 0,
    flee = -10,
    seen = 0,
    advance = 0;
  return (camera: PerspectiveCamera, f: Frame) => {
    const { time } = f;
    const dt = last < 0 ? 0 : clamp(time - last, 0, 0.06);
    last = time;
    const touch = newPress(f, seen, true);
    seen = f.press ?? 0;
    if (touch && interest(camera, f, pos, 0.132, true) > 0.26) flee = time;
    const caution = f.activity * interest(camera, f, pos, 0.18);
    const visitor = 1 - smooth(1.09, 2.1, site.distanceTo(camera.position));
    const danger = Math.max(
      0.82 * caution,
      visitor,
      1 - smooth(0.422, 1.63, time - flee),
    );
    alarm = approach(alarm, danger, dt, danger > alarm ? 7.46 : 2.86);
    advance += dt * alarm * 1.35;
    const t = mod(time + advance - (index ? 48.44 : 42.71), period);
    const angle = Math.PI * 2 * smooth(2.31, period - 0.29, t);
    const patrol = 0.5 - 0.5 * Math.cos(angle);
    const bite =
      (scrape(t, 0.542) + scrape(t, 1.311) + (index ? 0 : scrape(t, 2.194))) *
      (1 - alarm);
    const feed =
      (1 - smooth(2.165, 3.55, t) + smooth(period - 1.42, period, t)) *
      (1 - alarm);
    const pitch = mix(
      0.114 * Math.sin(2.136 * time + phase) + 0.386 * feed - 0.38 * alarm,
      0.916,
      bite,
    );
    const yaw = angle + 0.491 * alarm;
    dir.set(
      side * Math.cos(yaw) * Math.cos(pitch),
      -Math.sin(pitch),
      -Math.sin(yaw) * Math.cos(pitch),
    );
    const offset = size * mix(0.44, 0.277, bite);
    const rise = mix(
      0.361 - 0.088 * feed + 0.037 * Math.sin(time * 1.904 + phase),
      0.412 * size + 0.004,
      bite,
    );
    pos.set(
      site.x + side * (radius * Math.sin(angle) - offset + 0.127 * alarm),
      site.y + rise + 0.212 * alarm,
      site.z - 2 * radius * patrol - 0.172 * alarm,
    );
    body.stroke =
      (body.stroke + dt * (6.37 - 2.81 * feed + 6.734 * alarm)) % (Math.PI * 2);
    body.bank = side * (-0.54 * patrol + 0.517 * alarm + 0.18 * bite);
    return body;
  };
}

export function grazers(
  scene: Scene,
  env: Environment,
  camera: PerspectiveCamera,
  skin: Specimen,
  sites: Vector3[],
) {
  const swimmers = sites.map(grazer);
  const batch = shoal(scene, env, camera, skin, "parrotfish", swimmers.length);
  return (frame: Frame) => {
    const water = frame.p < 3.65 ? bands(frame.p).wetEnd : 0;
    batch.start(water);
    if (!water) return;
    for (const swim of swimmers) {
      const { pos, dir, size, phase, stroke, bank } = swim(camera, frame);
      batch.put(pos, dir, size, phase, stroke, bank, frame.time);
    }
    batch.commit();
  };
}
