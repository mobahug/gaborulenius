import { canopyLayer } from "./sun";
import { Scene, type PerspectiveCamera } from "three";
import type { Resources } from "./resources";
import { type Environment } from "./core";
import { Instances } from "./instances";
import { surface } from "./mesh";
import { leafShader } from "./leaf-material";

type Species =
  | "canopy"
  | "coconut"
  | "fern"
  | "monstera"
  | "elephant"
  | "heliconia"
  | "banana"
  | "blossom"
  | "petal"
  | "spear";
export function blade(kind: Species, low = false) {
  const large = kind === "coconut" || kind === "fern";
  const palm = kind === "coconut";
  const heart = kind === "monstera" || kind === "elephant";
  if (kind === "canopy") {
    return surface(low ? 2 : 4, low ? 2 : 4, (u, v) => {
      const x = u - 0.5;
      // These leafy shoots are attached to branch tips, at varied angles.
      return [
        x,
        v - 0.08,
        0.37 * v * (1 - v) + x * x * 0.55 + 0.231 * v,
        u * 0.994 + 0.003,
        0.179 + 0.652 * v,
        v,
      ];
    });
  }
  if (kind === "blossom") {
    return surface(low ? 5 : 9, low ? 6 : 11, (u, v) => {
      // Two curved lips meet in a long taper at the top of each bract.
      const a = u * Math.PI * 2;
      const r =
        0.134 *
        Math.pow(Math.sin(Math.PI * (0.041 + v * 0.957)), 0.711) *
        (1.08 - 0.471 * v);
      const lift = 0.168 * v + 0.571 * v * v * v + 0.14 * Math.sin(Math.PI * v);
      return [
        Math.sin(a) * r,
        lift + Math.cos(a) * r * 1.396,
        v * (0.874 - 0.145 * v),
        u,
        v,
        v,
      ];
    });
  }
  if (kind === "petal") {
    return surface(low ? 4 : 9, low ? 7 : 15, (u, v) => {
      const x = 2 * u - 1;
      const w = Math.pow(Math.sin(Math.PI * (0.044 + 0.951 * v)), 0.623);
      const rim = 0.043 * Math.cos(x * 7.7) * v * v * v * v;
      const cup =
        (0.29 - 0.329 * v) * x * x * w + 0.2 * Math.sin(v * Math.PI) + rim;
      return [
        0.5 * x * w * (0.584 + 0.867 * v),
        v + 0.043 * x * w,
        cup,
        u,
        v,
        v,
      ];
    });
  }
  if (kind === "spear") {
    return surface(low ? 2 : 4, low ? 4 : 7, (u, v) => {
      const w = Math.pow(Math.sin(Math.PI * (0.17 + 0.828 * v)), 0.721);
      const x = u - 0.5;
      return [x * w, v, 0.827 * v * v + 0.61 * Math.abs(x) * w, u, v, v];
    });
  }
  const left = kind === "heliconia" || kind === "monstera";
  const ox = large ? (palm ? 0.008 : 0.509) : left ? 0.003 : 0.503;
  const oy = large ? 0.012 : heart ? 0.505 : 0.006;
  return surface(low ? 2 : 4, low ? 5 : large ? 10 : 9, (u, v) => {
    const x = u - 0.5;
    const curve = Math.sin(Math.PI * v);
    let z = v;
    let rise = 0.191 * curve + 0.039 * Math.sin(6.283 * v);
    if (palm) rise = 0.276 * curve - 0.145 * v * v;
    if (kind === "fern") rise = 0.329 * curve + 0.143 * v;
    if (heart) rise = 0.466 * v + 0.203 * curve;
    if (kind === "banana") rise = 0.392 * curve + 0.23 * v;
    if (kind === "heliconia") rise = 0.187 * curve + 0.395 * v;
    const y =
      rise -
      (0.018 + 0.099 * v) * Math.abs(x * 2) +
      0.026 * x * Math.sin(6.28 * v);
    z += 0.051 * x * curve;
    const tx = ox + (large ? 0.48 : 0.493) * u,
      ty = oy + (large ? 0.98 : 0.487) * v;
    return [x + 0.037 * curve, y, z, tx, ty, v];
  });
}
export function leaves(env: Environment, res: Resources) {
  const canopy = leafShader("canopy", env, res),
    palm = leafShader("coconut", env, res);
  const broad = leafShader("monstera", env, res),
    red = leafShader("blossom", env, res);
  const petals = leafShader("petal", env, res),
    spears = leafShader("spear", env, res);
  const high = { changeAt: 9.84, maxDistance: 74, castOn: canopyLayer };
  const undergrowth = {
    changeAt: 5.86,
    maxDistance: 43.8,
    castOn: canopyLayer,
  };
  const low = { changeAt: 3.04, maxDistance: 24.7, detail: true };
  // Keep the entire blossom, including its lip, in the same resolution
  // while a butterfly settles or the hummingbird reaches into the flower.
  const beds = {
    canopy: [canopy, high],
    coconut: [palm, high],
    fern: [palm, undergrowth],
    monstera: [broad, undergrowth],
    elephant: [broad, undergrowth],
    heliconia: [broad, undergrowth],
    banana: [broad, undergrowth],
    blossom: [red, low],
    petal: [petals, { ...low, changeAt: 6.784 }],
    spear: [spears, low],
  } as const;
  const types = Object.keys(beds) as Species[];
  const clusters = new Map(
    types.map((kind) => [kind, new Instances(blade(kind), beds[kind][0])]),
  );
  const locate = (kind: Species) => clusters.get(kind)!;
  const install = (scene: Scene, cam: PerspectiveCamera) => {
    const calls = types.map((kind) =>
      locate(kind).passage(scene, cam, {
        distant: blade(kind, true),
        ...beds[kind][1],
      }),
    );
    return () => calls.forEach((show) => show());
  };
  return { locate, install };
}
