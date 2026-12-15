import type { Garden } from "./hanging";
import type { Material, PerspectiveCamera, Scene } from "three";
import type { Resources } from "./resources";
import type { Environment } from "./core";
import { Instances, passages, type Visibility } from "./instances";
import { stone } from "./mesh";
import { earth } from "./earth";
import { waterY } from "./route";

type Placement = Parameters<Instances["put"]>;

export function outcrops(
  scene: Scene,
  env: Environment,
  res: Resources,
  cam: PerspectiveCamera,
  dusk: boolean,
  fallback: Material,
  rocks: Placement[],
  garden: Garden,
) {
  const show: Visibility[] = [];
  res.formation("outcrop", (models) => {
    const scan = models[0];
    const material = scan ? earth(env, res, "face", scan) : fallback;
    const types = scan
      ? models
      : [{ geometry: stone(54), distant: stone(54, 1) }];
    const collection = types.map(
      ({ geometry }) => new Instances(geometry, material),
    );
    rocks.forEach((args, i) => collection[i % collection.length].put(...args));
    collection.forEach((b, i) =>
      show.push(
        b.passage(scene, cam, {
          distant: types[i].distant,
          changeAt: dusk ? 10.83 : 4.67,
          maxDistance: 42,
        }),
      ),
    );
  });
  // The exposed faces are open at the back. Embed the broken edges in the
  // terrain with the original forward side of the scan facing the channel.
  res.formation("cliffs", ([profile]) => {
    if (!profile) return;
    const walls = new Instances(
      profile.geometry,
      earth(env, res, "face", profile),
    );
    if (dusk) {
      walls.put(-38.4, waterY + 0.06, -43.1, 18.3, 1.872, 3.54, 0.527, -0.139);
      walls.put(33.1, waterY + 0.27, -40.63, 19.33, 2.72, 4.03, -0.558, 0.123);
    } else {
      walls.put(
        -10.31,
        waterY + 0.215,
        -13.6,
        17.92,
        4.718,
        3.413,
        1.52,
        -0.043,
        -0.055,
      );
      walls.put(
        11.433,
        waterY + 0.63,
        -14.5,
        14.61,
        4.932,
        3.21,
        -1.47,
        0.051,
        -0.06,
      );
      walls.put(
        -12.641,
        waterY + 0.381,
        -54,
        16.91,
        4.68,
        3.873,
        1.686,
        -0.082,
        -0.043,
      );
      walls.put(
        12.894,
        waterY - 0.084,
        -55.224,
        17.92,
        4.728,
        3.83,
        -1.672,
        0.068,
        -0.024,
      );
      walls.put(-0.245, 0.669, -69.98, 21.21, 6.99, 3.729, 0.017, 0.041);
    }
    show.push(walls.passage(scene, cam));
  });
  res.formation("ledge", ([face]) => {
    if (!face) return;
    const walls = new Instances(face.geometry, earth(env, res, "face", face));
    const sites = dusk
      ? [
          [-12.18, -4.94, -21.5, 3.78, 1.947, 3.01, 0.538, -0.129],
          [13.66, -4.97, -23.32, 4.184, 2.61, 3.47, -1.011, 0.32],
        ]
      : [
          // Limestone projections visible beneath hanging ferns and roots.
          [-4.55, -3.14, -28.11, 3.2, 3.371, 2.389, 0.03, 0.021],
          [4.617, -3.56, -27.91, 3.06, 3.19, 2.195, -0.036, 0.14],
          [-9.618, -2.16, -21.23, 3.553, 5.641, 3.164, 1.56, -0.27],
          [-8.354, -4.45, -11.89, 3.393, 2.917, 2.947, 1.139, -0.394],
          [-8.136, -3.714, -4.46, 3.415, 3.129, 3.047, 0.927, 0.161],
          [9.671, -2.833, -19.44, 2.917, 4.773, 2.227, -1.27, 0.11],
          [4.42, -0.22, -25.5, 1.81, 5.991, 1.796, -0.64, 0.098],
          [9.32, -1.26, -24.822, 2.69, 6.322, 1.574, -0.667, -0.008],
          [-0.957, -0.47, -66.594, 2.768, 5.607, 2.172, 0.026, 0.076],
          [-2.841, -2.904, -66.091, 1.657, 3.124, 1.41, 0.4, 0.162],
          [1.32, -0.078, -66.371, 1.031, 5.562, 1.278, -0.01, -0.025],
          [-1.057, -0.69, -64.829, 1.996, 5.114, 1.284, 0.39, 0.286],
          [-1.522, -3.356, -63.154, 1.847, 2.348, 1.188, 0.642, -0.398],
          [0.53, -3.147, -64.772, 1.929, 2.496, 1.925, -0.48, 0.29],
          [-7.611, -2.721, -65.761, 1.498, 3.241, 1.642, 0.28, 0.21],
          [10.852, 1.493, -65.546, 2.489, 4.478, 1.516, -0.396, -0.203],
          [9.814, -1.647, -63.637, 1.356, 3.051, 1.17, -0.462, 0.138],
          [8.956, -3.629, -64.192, 2.052, 2.927, 1.557, -0.38, -0.196],
          [-8.043, -1.11, -67.818, 2.273, 5.006, 2.756, 0.286, 0.167],
          [9.446, -1.344, -66.9, 2.129, 6.986, 2.032, -0.74, 0.158],
          [10.31, -3.381, -59.61, 4.276, 3.31, 3.149, -1.763, -0.175],
          [10.75, 0.261, -61.711, 3.47, 3.461, 2.797, -1.27, 0.303],
          [11.342, -2.145, -54.196, 4.744, 4.263, 3.738, -1.691, 0.048],
          [-9.984, 0.37, -64.948, 4.223, 6.182, 3.863, 1.23, 0.246],
          [-10.63, -1.89, -58.176, 3.691, 6.176, 3.518, 1.416, -0.182],
          [-10.31, -3.64, -52.41, 4.021, 3.825, 3.44, 1.198, 0.161],
        ];
    for (const [x, y, z, w, h, d, yaw, roll] of sites)
      walls.put(x, y, z, w, h, d, yaw, roll, 0.047);
    garden.rocks(walls);
    show.push(
      walls.passage(scene, cam, { distant: face.distant, changeAt: 18.2 }),
    );
  });
  return passages(show);
}
