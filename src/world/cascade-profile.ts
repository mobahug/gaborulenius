import { smooth } from "../lib/math";
import { noise } from "./core";
import { waterY } from "./route";

// Measurements in world metres. Sections of one river share an elevation
// at the rim, but the rock between channels breaks up the water sheet.
function spill(
  x: number,
  lip: number,
  z: number,
  width: number,
  speed: number,
  flow: number,
  base = waterY,
) {
  return { x, lip, z, width, speed, flow, base };
}
type Channel = ReturnType<typeof spill>;
const shelf = -0.718;

export const gorge = [
  spill(5.036, 6.43, -24.29, 0.562, 0.616, 0.49),
  spill(6.498, 6.53, -24.173, 2.218, 1.361, 1.07),
  spill(7.936, 6.46, -24.33, 0.931, 1.082, 0.82),
  spill(8.783, 6.328, -24.221, 0.341, 0.541, 0.52),
];

export const lagoon = [
  // Water pools on the shelf, then fans out around a stone at the rim.
  spill(-5.65, 3.91, -66.764, 2.134, 1.08, 0.96, shelf),
  spill(-6.457, shelf, -64.851, 1.419, 1.274, 0.89),
  spill(-5.133, shelf, -64.61, 0.841, 0.973, 0.83),
  spill(-4.491, shelf, -64.758, 0.367, 0.651, 0.58),
  // The main plunge has a fast central chute, slower flanking streams
  // and a fine hanging veil on the far side of the buttress.
  spill(2.424, 5.896, -64.993, 0.498, 0.718, 0.534),
  spill(3.711, 6.08, -64.872, 1.762, 1.035, 0.887),
  spill(5.672, 6.127, -64.761, 2.359, 1.463, 1.11),
  spill(7.383, 6.018, -65.036, 0.952, 1.019, 0.847),
  spill(8.312, 5.976, -65.197, 0.448, 0.748, 0.552),
];

export function ribbon(channel: Channel, u: number, front = 0) {
  const { x, lip, z, width, speed, flow, base } = channel;
  const lateral = (u - 0.5) * width;
  const source = x + lateral;
  const ridge = noise(source * 1.264, lip + 0.717) - 0.5;
  const tooth = noise(6.518 * source, z + 2.318) - 0.5;
  const gutter = noise(2.297 * source, z + 0.376);
  const height = lip + 0.186 * ridge + 0.142 * tooth + 0.072 * gutter;
  const edge = smooth(0, 0.162, Math.min(u, 1 - u));
  const strength =
    flow * (0.626 + 0.557 * gutter - 0.487 * tooth) * (0.136 + 0.864 * edge);
  const velocity =
    speed * (0.781 + 0.298 * gutter + 0.126 * tooth + 0.212 * front);
  return {
    x: source,
    y: height,
    z: z + 0.241 * ridge + 0.119 * tooth + 0.046 * front,
    strength,
    duration: Math.sqrt((height - base) / 4.905),
    vx: lateral * (0.119 + 0.098 * front) + 0.157 * ridge,
    vz: velocity,
  };
}

// A negative time is the short approach over the shelf. Flow time also
// drives the texture coordinates so each packet stretches as it accelerates.
export function parcel(water: ReturnType<typeof ribbon>, fraction: number) {
  const t = fraction * water.duration;
  return {
    x: water.x + t * water.vx,
    y: water.y - 4.905 * Math.max(0, t) ** 2,
    z: water.z + t * water.vz,
  };
}

export type River = typeof gorge;
