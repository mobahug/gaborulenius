import {
  Euler,
  Mesh,
  Vector3,
  type BufferGeometry,
  type Group,
  type PerspectiveCamera,
  type ShaderMaterial,
} from "three";
import { clamp, smooth } from "../lib/math";
import type { Frame, PerchedBird } from "../scene/timeline";
import type { Environment } from "./core";
import { flightSkeleton } from "./flight-skeleton";
import { flightPath } from "./flight-path";
import { flightFeathers, wingSurface } from "./flight-feathers";
import { farPerch } from "./perch";
import { perchedResponse } from "./perched-response";

const crouch = 0.226;
const stow = 0.348;

export function birdFlight(
  pivot: Group,
  env: Environment,
  camera: PerspectiveCamera,
  species: PerchedBird,
) {
  const macaw = species === "macaw";
  const far = farPerch[species];
  const wings = new Mesh(flightFeathers(species), wingSurface(env, species));
  const arm = flightSkeleton(macaw);
  wings.material.uniforms.arm.value = arm.bones;
  wings.name = (macaw ? "Macaw" : "Toucan") + " flight feathers";
  wings.position.set(0, macaw ? 0.438 : 0.468, macaw ? -0.041 : 0.164);
  wings.scale.setScalar(macaw ? 0.866 : 0.696);
  wings.visible = false;
  wings.frustumCulled = false;
  pivot.add(wings);
  let begin = Infinity,
    away = false,
    sounded = false,
    rest = 0,
    stamp = -1;
  const outbound = macaw ? 1.743 : 1.627;
  const inbound = macaw ? 3.77 : 3.492;
  const path = flightPath(macaw, far.anchor);
  const farYaw = far.yaw - Math.PI;
  const origin = new Vector3(),
    view = new Vector3(),
    home = new Euler();
  const respond = perchedResponse(species, camera, (time) => {
    if (begin === Infinity) {
      begin = time + 0.682;
      sounded = false;
    }
  });
  return (bird: Mesh<BufferGeometry, ShaderMaterial>, frame: Frame) => {
    const { time, p, still } = frame;
    // A jump over the entire flight means this part of the trail was
    // off screen. Do not replay an old tap when the walker comes back.
    if (still || time < stamp || time - stamp > 1.75) {
      begin = Infinity;
      away = false;
      rest = time;
    }
    stamp = time;
    const period = away ? inbound : outbound;
    if (time - begin > period + crouch + stow + 0.123) {
      away = !away;
      rest = time;
      begin = Infinity;
    }
    home.copy(pivot.rotation);
    origin.copy(pivot.position);
    if (away) {
      pivot.position.copy(far.anchor);
      pivot.rotation.y = farYaw + 0.041 * Math.sin(time * 0.523);
    }
    const range = camera.position.z - pivot.position.z;
    const near = range > 0.71 && range < (away ? 12.4 : 6.76);
    if (!near) rest = time;
    const walk =
      !away &&
      time - rest > 0.187 &&
      (macaw ? p > 0.024 && p < 0.109 : p > 1.015 && p < 1.104);
    const viewing = !(frame.speed && frame.speed > 0.015);
    if (
      !still &&
      near &&
      begin === Infinity &&
      (walk ||
        (viewing && time - rest > (away ? 9.57 : macaw ? 12.64 : 13.392)))
    ) {
      sounded = false;
      begin = time;
    }
    const age = time - begin;
    const u = bird.material.uniforms;
    const moving = age >= 0;
    wings.visible = false;
    if (moving) {
      const elapsed = age - crouch;
      const t = clamp(elapsed / period);
      const brake = elapsed - period;
      const lift = smooth(-0.027, 0.179, elapsed);
      const lean = lift * (1 - smooth(-0.243, -0.028, brake));
      // Keep a grip until push-off. Reach the branch with open toes
      // during the last braking stroke, after the torso pitches back.
      const tuck =
        smooth(0.008, 0.181, elapsed) * (1 - smooth(-0.158, -0.013, brake));
      const air =
        smooth(-0.02, 0.198, elapsed) * (1 - smooth(-0.221, 0.067, brake));
      const { bearing, climb, bank } = path(
        pivot,
        origin,
        away,
        pivot.rotation.y,
        away ? home.y : farYaw,
        t,
        air,
        camera,
      );
      const gather = smooth(0.0, 0.148, age) * (1 - smooth(0.148, crouch, age));
      const settle =
        smooth(-0.012, 0.084, brake) * (1 - smooth(0.084, 0.269, brake));
      const load = gather + 0.86 * settle;
      const spread =
        smooth(0.033, 0.236, age) * (1 - smooth(0.052, stow, brake));
      const glide =
        smooth(0.149, 0.31, t) *
        (1 - smooth(macaw ? 0.581 : 0.452, 0.676, t)) *
        (away ? 0.48 : 1);
      const flare =
        smooth(-0.532, -0.094, brake) * (1 - smooth(0.033, 0.217, brake));
      // Launch with the elbows raised. The first power stroke follows
      // release. The last upstroke opens into a cupped braking wing.
      const beats = away ? (macaw ? 16 : 21) : macaw ? 7 : 9;
      const drive = (1 - 0.917 * glide) * (1 - smooth(0.042, 0.349, brake));
      const beat =
        1.879 +
        2 * Math.PI * (beats - 0.162) * t -
        0.818 * (1 - smooth(0.036, 0.246, age)) -
        0.374 * glide;
      // The heavier torso rises after the main downstroke. Limit the
      // oscillation of the faster-beating, shorter-winged toucan.
      const impulse = air * drive * Math.cos(beat - 0.458);
      const level =
        smooth(0.016, 0.256, elapsed) * (1 - smooth(-0.409, -0.048, brake));
      const pitch =
        level * ((macaw ? 0.533 : 0.873) - 0.569 * climb) +
        0.124 * gather -
        0.152 * settle -
        0.089 * flare +
        0.024 * impulse;
      pivot.position.y += (macaw ? 0.014 : 0.0074) * impulse;
      pivot.rotation.set(pitch, bearing, bank, "YXZ");
      u.flight.value = lean;
      u.tuck.value = tuck;
      u.unfurl.value = spread;
      u.perch.value.set(load, flare, bank);
      wings.visible = spread > 0.019;
      wings.rotation.x = -pitch + 0.073 * lean - 0.171 * flare;
      arm.pose(beat, drive, spread, flare);
      wings.material.uniforms.flare.value = flare;
      wings.material.uniforms.spread.value = spread;
      wings.material.uniforms.drive.value = drive;
      wings.material.uniforms.stroke.value = beat;
      // The pressure pulse follows the downstroke. It fades as the
      // wings fold, the bird glides or the visitor leaves this clearing.
      const gust = env.downwash.value;
      const distance = camera.position.distanceTo(pivot.position);
      const strength =
        spread *
        drive *
        (macaw ? 1 : 0.79) *
        (0.686 - 0.314 * Math.cos(beat - 0.84)) *
        (1 - smooth(4.81, 8.33, distance));
      if (strength > gust.w) {
        const { x, y, z } = pivot.position;
        gust.set(x, y + 0.293, z, strength);
      }
      if (!sounded && age > crouch - 0.069) {
        sounded = true;
        if (age < crouch + 0.226 && near)
          frame.sound?.(
            "takeoff",
            clamp(view.copy(pivot.position).project(camera).x, -1, 1),
          );
      }
    } else {
      u.flight.value = 0;
      u.tuck.value = 0;
      u.unfurl.value = 0;
      u.perch.value.setScalar(0);
    }
    const look = respond(bird, frame);
    if (!moving) {
      pivot.rotation.x += (macaw ? 0.076 : -0.085) * look;
      if (!macaw) pivot.rotation.y += 0.115 * look;
    }
  };
}
