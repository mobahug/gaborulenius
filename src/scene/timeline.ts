import { scenes } from "../content/chapters";
import { smooth } from "../lib/math";
import passages from "./crossings.json" with { type: "json" };
// The pulse train and the frog's throat share the same call envelope.
export const frogCall = (seconds: number) =>
  smooth(0, 0.114, seconds) * (1 - smooth(0.583, 0.787, seconds));

export type PerchedBird = "macaw" | "toucan";
// An intake followed by two short syllables. The throat and beak use
// these same timings as the near-field sounds in the Web Audio mix.
export function birdNote(species: PerchedBird, elapsed: number) {
  const pulse = (t: number, duration: number) =>
    smooth(0, duration * 0.233, t) *
    (1 - smooth(duration * 0.458, duration, t));
  return species === "macaw"
    ? pulse(elapsed, 0.38) + 0.57 * pulse(elapsed - 0.42, 0.241)
    : pulse(elapsed, 0.214) + 0.773 * pulse(elapsed - 0.328, 0.243);
}
type Effect =
  | "drop"
  | "spray"
  | "blow"
  | "bubbles"
  | "frog"
  | "hop"
  | "land"
  | PerchedBird
  | "hummingbird"
  | "takeoff"
  | "dolphin"
  | "whale"
  | "calf";
export type PlayEffect = (kind: Effect, pan: number, strength?: number) => void;
// The guide waits above the live type until the first gesture. Coordinates
// are in the camera's -1..1 range, and span is measured in screen heights.
export interface Guide {
  x: number;
  y: number;
  span: number;
  roll: number;
  fold: number;
  time: number;
}

export interface Frame {
  guide?: Guide;
  sound?: PlayEffect;
  p: number; // chapter units; an integer places a stop at its reading position
  time: number;
  pointerX: number;
  pointerY: number;
  activity: number;
  cursor?: boolean;
  mouse?: { x: number; y: number } | null; // Unfiltered sample. Touch gestures only disturb the pool on release.
  press?: number;
  pressTime?: number;
  speed?: number;
  wetPress?: boolean;
  hitX?: number;
  hitY?: number;
  yaw?: number;
  pitch?: number;
  still: boolean;
}

// Scroll forward to submerge and come back up on the return to shore.
export const immersion = (p: number) =>
  smooth(2.26, 2.77, p) * (1 - smooth(5.3, 5.75, p));
// Ear depth stays independent of the high-frequency crests in the image.
export const openAir = (p: number) => 1 - smooth(0.067, 0.421, immersion(p));
// Match surfaceLevel in world/waterline.ts. Record this at press time so
// the two scenes agree on the hit even if a wave or scroll passes the tap.
export function underWater(
  p: number,
  time: number,
  aspect: number,
  x: number,
  y: number,
) {
  const water = immersion(p);
  if (water === 0 || water === 1) return water === 1;
  const u = x * aspect * 0.5;
  const crest =
    0.026 * Math.sin(7.7 * u + 1.58 * time) +
    0.014 * Math.sin(14.1 * u - 1.86 * time + 0.74) +
    0.006 * Math.sin(29 * u + 0.54 * Math.sin(12.4 * u) - 2.8 * time) +
    0.0032 * Math.sin(52.4 * u + 3.1 * time) +
    0.0014 * Math.sin(85.7 * u - 2.8 * time + 1.16 * Math.sin(u * 17 + time));
  return 0.5 - 0.5 * y < water * 1.24 - 0.12 + crest;
}
// Fractional frames belong to the fallback only. They are never scroll
// stops and a reduced-motion visitor still sees one view per chapter.
export const stills = [
  ...scenes.map((name, at) => ({ name, at })),
  ...passages,
].sort((a, b) => a.at - b.at);

export function crossing(p: number) {
  let b = 1;
  while (b < stills.length - 1 && stills[b].at < p) b++;
  const a = b - 1,
    from = stills[a].at,
    to = stills[b].at;
  const hold = to - from < 1 ? 0.092 : 0.33;
  return { a, b, amount: smooth(from + hold, to - hold, p) };
}

export function progress(scroll: number, stops: number[]) {
  if (scroll <= 0) return 0;
  const after = stops.findIndex((v) => v > scroll);
  if (after === -1) return stops.length - 1;
  return (
    after - 1 + (scroll - stops[after - 1]) / (stops[after] - stops[after - 1])
  );
}
export function opacity(chapter: number, p: number) {
  const distance = Math.abs(chapter - p);
  const gap = Math.floor(p);
  // Give the bridge, the waterline and the whale approach a clear field.
  if (gap === 0)
    return 1 - smooth(chapter === 0 ? 0.14 : 0.18, 0.352, distance);
  if (gap === 1 && chapter === 2) return 1 - smooth(0.132, 0.297, distance);
  if (gap === 4 && chapter === 5) return 1 - smooth(0.141, 0.286, distance);
  if (gap === 4 && chapter === 4) return 1 - smooth(0.118, 0.231, distance);
  if (gap === 2 && chapter === 3) return smooth(2.813, 2.946, p);
  if (gap === 3 && chapter === 3) return 1 - smooth(0.137, 0.268, distance);
  if (gap === 2 || gap === 5) return 1 - smooth(0.122, 0.293, distance);
  return 1 - smooth(0.2, 0.37, distance);
}
