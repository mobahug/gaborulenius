import { type PerspectiveCamera, type Scene, Vector3 } from "three";
import { clamp, mix, mod, smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
import type { Environment } from "./core";
import { approach, interest, newPress } from "./observe";
import { strokePeriod } from "./fish-motion";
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
  const body = {
    pos,
    dir,
    size,
    phase,
    stroke: phase,
    bank: 0,
    effort: 0.4,
    scrape: false,
  };
  let contact = false,
    last = -1,
    alarm = 0,
    flee = -10,
    seen = 0,
    advance = 0,
    heading = 0;
  return (camera: PerspectiveCamera, f: Frame) => {
    const { time } = f;
    const dt =
      last < 0 || time - last > 0.24 || f.still
        ? 0
        : clamp(time - last, 0, 0.06);
    last = time;
    const touch = newPress(f, seen, true);
    seen = f.press ?? 0;
    if (touch && interest(camera, f, pos, 0.132, true) > 0.26) flee = time;
    const caution = f.activity * interest(camera, f, pos, 0.18);
    // The forward half of the feeding loop is about a metre beyond
    // the rock. Break away before the diver crosses either part of it.
    const distance = Math.hypot(
      site.z - 0.464 - camera.position.z,
      0.64 * (site.y - camera.position.y),
    );
    const visitor = 1 - smooth(1.17, 3.08, distance);
    const danger = Math.max(
      0.82 * caution,
      visitor,
      1 - smooth(0.422, 1.63, time - flee),
    );
    alarm = dt
      ? Math.max(
          visitor,
          approach(alarm, danger, dt, danger > alarm ? 7.46 : 2.86),
        )
      : danger;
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
    const touching = bite > 0.971;
    body.scrape = touching && !contact && dt > 0 && !f.still;
    contact = touching;
    const offset = size * mix(0.44, 0.277, bite);
    const rise = mix(
      0.361 - 0.088 * feed + 0.037 * Math.sin(time * 1.904 + phase),
      0.412 * size + 0.004,
      bite,
    );
    const priorX = pos.x,
      priorZ = pos.z;
    pos.set(
      site.x + side * (radius * Math.sin(angle) - offset + 0.127 * alarm),
      site.y + rise + 0.212 * alarm,
      site.z - 2 * radius * patrol - 0.172 * alarm,
    );
    // Curl into open water beside the outcrop while the diver is in
    // the channel. The second fish has room only to its right.
    const escape = visitor * (0.523 + 0.477 * visitor);
    pos.x =
      mix(pos.x, index ? 0.627 : 1.425, escape) +
      side * escape * 0.182 * Math.sin(angle + 0.5);
    pos.z -= 0.218 * escape * Math.cos(angle);
    // Turn with the traverse instead of sliding across the channel
    // broadside. Choose the shorter arc even through a half turn.
    let yaw = angle + 0.491 * alarm;
    if (dt) {
      const vx = (pos.x - priorX) / dt,
        vz = (pos.z - priorZ) / dt;
      const speed = Math.hypot(vx, vz);
      const aim = smooth(0.087, 0.442, speed) * smooth(0, 0.35, visitor);
      const offset = Math.atan2(-vz, side * vx) - yaw;
      yaw += aim * Math.atan2(Math.sin(offset), Math.cos(offset));
      const delta = yaw - heading;
      heading += clamp(
        Math.atan2(Math.sin(delta), Math.cos(delta)),
        -6.14 * dt,
        6.14 * dt,
      );
    } else heading = yaw;
    dir.set(
      side * Math.cos(heading) * Math.cos(pitch),
      -Math.sin(pitch),
      -Math.sin(heading) * Math.cos(pitch),
    );
    body.stroke =
      (body.stroke + dt * (6.37 - 2.81 * feed + 6.734 * alarm)) % strokePeriod;
    // Hold still over the rock, row along the circuit and sprint away.
    body.effort = clamp(0.41 + 0.16 * patrol - 0.27 * feed + 0.59 * alarm);
    body.bank = side * (-0.54 * patrol + 0.517 * alarm + 0.18 * bite);
    return body;
  };
}

export type Scrape = (site: Vector3, time: number) => void;
export function grazers(
  scene: Scene,
  env: Environment,
  camera: PerspectiveCamera,
  skin: Specimen,
  sites: Vector3[],
  onScrape: Scrape,
) {
  const swimmers = sites.map(grazer);
  const batch = shoal(scene, env, camera, skin, "parrotfish", swimmers.length);
  return (frame: Frame) => {
    const water = frame.p < 3.65 ? bands(frame.p).wetEnd : 0;
    batch.start(water);
    if (!water) return;
    for (let i = 0; i < swimmers.length; i++) {
      const { pos, dir, size, phase, stroke, bank, effort, scrape } = swimmers[
        i
      ](camera, frame);
      if (scrape) onScrape(sites[i], frame.time);
      batch.put(pos, dir, size, phase, stroke, bank, effort, frame.time);
    }
    batch.commit();
  };
}
