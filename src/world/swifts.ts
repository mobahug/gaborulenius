import { Object3D, Vector3, type PerspectiveCamera, type Scene } from "three";
import { mix, smooth } from "../lib/math";
import type { Frame } from "../scene/timeline";
import type { Environment } from "./core";
import { approach, interest } from "./observe";
import type { Ripple } from "./water-contact";
import { waterY } from "./route";
import { flockMesh } from "./flock";

export function swifts(
  scene: Scene,
  env: Environment,
  camera: PerspectiveCamera,
  ripple: Ripple,
) {
  // Each route stays within one of the two pools. Low passes can touch
  // the water. Others follow insects higher along the face of the falls.
  const routes = [
    [3.488, -18.96, 2.095, 3.389, 4.154, 1.411, 0.089, 2.013],
    [3.694, -18.91, 2.247, 3.496, 3.527, 1.369, 0.474, 2.443],
    [-0.26, -59.466, 6.382, 5.542, 3.986, 0.978, 0.036, -0.721],
    [0.164, -58.812, 6.589, 5.105, 3.288, 0.957, 0.496, -0.607],
    [0.117, -59.748, 7.64, 4.636, 2.569, -1.066, 0.047, 0.46],
    [-0.611, -57.666, 7.321, 4.163, 4.786, -1.116, 1.422, 2.867],
  ];
  const flock = flockMesh(scene, env, routes.length, false);
  const bird = new Object3D(),
    velocity = new Vector3();
  const alert = routes.map(() => 0);
  let last = 0;
  return (f: Frame) => {
    const dt = f.time - last;
    routes.forEach(([x, z, rx, rz, h, speed, clearance, phase], i) => {
      const t = f.time * speed + phase,
        c = Math.cos(t),
        s = Math.sin(t);
      const rising = 0.5 - 0.5 * c;
      const height = rising * h * (1 + 0.162 * Math.sin(3 * t));
      const y = waterY + clearance + height;
      bird.position.set(x + rx * s, y, z + rz * c);
      const attention = interest(camera, f, bird.position, 0.134);
      const prior = alert[i];
      alert[i] = approach(prior, attention, dt, 4.9);
      bird.position.y += alert[i] * 0.804;
      const lift =
        0.5 * h * s * (1 + 0.162 * Math.sin(3 * t)) +
        0.486 * rising * h * Math.cos(3 * t);
      velocity.set(rx * c, lift, -rz * s).multiplyScalar(speed);
      if (dt > 0.0001) velocity.y += ((alert[i] - prior) * 0.804) / dt;
      const roll = mix(0.124, 0.873, smooth(0.152, 1.72, height));
      bird.rotation.set(
        -Math.asin(velocity.normalize().y),
        Math.atan2(velocity.x, velocity.z),
        -Math.sign(speed) * roll,
        "YXZ",
      );
      bird.scale.setScalar(0.43 + 0.081 * Math.sin(i * 3.841));
      bird.updateMatrix();
      flock.setMatrixAt(i, bird.matrix);
      if (
        dt > 0 &&
        dt < 0.2 &&
        !f.still &&
        c > 0.99 &&
        Math.sin(t - dt * speed) * s <= 0 &&
        bird.position.y < waterY + 0.079
      ) {
        ripple(x, z + rz, f.time, 0.497);
      }
    });
    flock.instanceMatrix.needsUpdate = true;
    last = f.time;
  };
}
