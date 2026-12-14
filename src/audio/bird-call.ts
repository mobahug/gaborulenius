import { birdNote, type PerchedBird } from "../scene/timeline";
import type { Graph } from "./graph";

// A short rasp for the macaw and two lower, hollow notes for the toucan.
// Each call runs on a continuous phase. Air turbulence and upper partials
// roughen the onset and fade in time with the bird’s nod.
export function callFromPerch(
  kind: PerchedBird,
  samples: Float32Array,
  rate: number,
  rand: Graph["rand"],
) {
  const parrot = kind === "macaw";
  const voice = parrot ? rand(614, 683) : rand(235, 268);
  const tremolo = rand(217, 261);
  let phase = 0,
    breath = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate,
      loud = birdNote(kind, t);
    if (!loud) continue;
    const trill = Math.sin(t * tremolo + 0.79 * Math.sin(t * 35));
    const bend = parrot
      ? 0.878 + 0.228 * loud + 0.126 * Math.sin(t * 16.286) + 0.043 * trill
      : 0.883 + 0.331 * loud - 0.18 * t + 0.055 * trill;
    breath = breath * 0.744 + rand(-0.256, 0.256);
    phase += (2 * Math.PI * voice * (bend + 0.138 * breath)) / rate;
    const pulse = phase + (parrot ? 0.592 : 0.301) * trill + 0.29 * breath;
    const tone =
      Math.sin(pulse) +
      0.525 * Math.sin(pulse * 2.013) +
      0.281 * Math.sin(phase * 3.017);
    const rasp =
      0.57 * Math.sin(phase * 3.86) +
      0.286 * Math.sin(phase * 5.27) +
      1.2 * breath;
    const wave = parrot ? 0.55 * tone + 0.62 * rasp : tone + 0.148 * rasp;
    samples[i] = 0.052 * loud * (0.832 + 0.16 * trill) * wave;
  }
}

export function birdCalls({ playCall, rand, canopy, chirp }: Graph) {
  return (
    to: StereoPannerNode,
    t: number,
    kind: PerchedBird | "hummingbird",
  ) => {
    to.connect(canopy);
    if (kind === "hummingbird") {
      const pitch = rand(2540, 3020);
      chirp(to, t, 0.086, pitch * 0.826, pitch * 1.155, pitch * 0.694, 0.026);
      chirp(to, t + 0.13, 0.116, pitch, pitch * 1.32, pitch * 0.868, 0.019);
      chirp(to, t + 0.298, 0.058, pitch * 1.173, pitch * 1.246, pitch, 0.014);
      return;
    }
    playCall(to, t + 0.086, 0.68, (samples, rate, random) =>
      callFromPerch(kind, samples, rate, random),
    );
  };
}
