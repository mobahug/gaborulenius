import { spline } from "../lib/math";
import type { Graph } from "./graph";

// A phrase is a set of control points in seconds, Hz, loudness and
// overtone strength. A short upward call can follow a low, almost
// stationary moan. The gaps leave space for the underwater reflections.
function phrase(...points: [number, number, number, number][]) {
  return { length: points[points.length - 1][0], sample: spline(points) };
}

// prettier-ignore
const replies = [
  phrase(
    [0, 172, 0, .18], [.18, 188, .48, .26], [.29, 328, .93, .12],
    [.54, 347, .5, .15], [.82, 318, .82, .22], [1.01, 213, .33, .3],
    [1.27, 204, 0, .35], [1.62, 192, 0, .1], [1.73, 214, .51, .28],
    [1.88, 391, .34, .12], [2.09, 413, 0, .11],
  ),
  phrase(
    [0, 460, 0, .23], [.22, 385, .65, .25], [.51, 361, .95, .15],
    [.82, 353, .58, .26], [.94, 247, .33, .43], [1.33, 241, .82, .29],
    [1.55, 207, .4, .13], [1.92, 209, 0, .12],
  ),
  phrase(
    [0, 172, 0, .22], [.16, 209, .77, .23], [.31, 203, .45, .26],
    [.43, 476, .84, .1], [.78, 538, .63, .09], [1.35, 502, .88, .18],
    [1.53, 456, .39, .26], [1.92, 319, .14, .31], [2.31, 310, 0, .15],
  ),
];
// prettier-ignore
const calls = [
  phrase(
    [0, 35, 0, .4], [.18, 36, .51, .6], [.42, 42, .88, .82],
    [.83, 39, 1, .61], [1.08, 40, .79, .53], [1.4, 33, .46, .34],
    [1.7, 37, 0, .21], [2, 72, 0, .25], [2.19, 84, .51, .49],
    [2.33, 198, .85, .3], [2.47, 237, .31, .19], [2.62, 234, 0, .13],
  ),
  phrase(
    [0, 233, 0, .22], [.23, 174, .43, .14], [.6, 151, .91, .21],
    [1.03, 147, .76, .25], [1.27, 159, .86, .31], [1.4, 113, .21, .53],
    [1.52, 74, .41, .8], [1.98, 70, .83, .67], [2.49, 64, .48, .55],
    [2.92, 68, .68, .29], [3.3, 54, .23, .53], [3.61, 43, 0, .35],
  ),
  phrase(
    [0, 88, 0, .22], [.33, 82, .46, .42], [.61, 93, .72, .6],
    [.79, 101, .42, .43], [.93, 286, .87, .21], [1.36, 314, .58, .08],
    [1.72, 292, .76, .15], [2.21, 264, .27, .16], [2.6, 205, 0, .2],
  ),
];

export function whaleVoice({
  ctx,
  rand,
  gain,
  filter,
  pan,
  pod,
  source,
  basin,
}: Graph) {
  let reply = 0,
    call = 0;
  return function whale(
    t: number,
    high: boolean,
    side = rand(0.1, 0.76) * (high ? 1 : -1),
  ) {
    const { length, sample } = high
      ? replies[reply++ % replies.length]
      : calls[call++ % calls.length];
    const scale = rand(0.91, 1.08);
    const duration = length * rand(0.9, 1.12);
    const node = pan(side, pod);
    node.connect(basin);
    const echo = ctx.createDelay(1);
    echo.delayTime.value = rand(0.31, 0.59);
    node.connect(echo);
    echo.connect(filter("lowpass", 640, 0.38, gain(0.19, pan(-side, pod))));

    // Vary the register, flutter and degree of rasp once per phrase.
    // The harmonics share a pitch contour, with a little independent
    // movement in the upper bands and a breath below the tonal voice.
    const wobble = rand(19, 31),
      flutter = rand(71, 112);
    const partials = high ? 9 : 11;
    const steps = Math.ceil(160 * duration);
    const pitch = new Float32Array(steps);
    const amplitude = new Float32Array(steps);
    const brightness = new Float32Array(steps);
    for (let i = 0; i < steps; i++) {
      const s = i / (steps - 1),
        time = duration * s;
      const [hz, level, tone] = sample(s * length);
      pitch[i] =
        scale *
        hz *
        (1 +
          0.013 * Math.sin(wobble * time) +
          0.004 * Math.sin(138 * time) +
          0.009 * Math.sin(13 * time + 4 * time * time));
      amplitude[i] =
        level *
        (1 +
          0.085 * Math.sin(22 * time) +
          0.26 * tone * Math.sin(flutter * time + 4 * time * time));
      brightness[i] = tone;
    }
    const breath = gain(0, node);
    breath.gain.setValueCurveAtTime(amplitude, t, duration);
    source(
      filter(
        "bandpass",
        high ? 570 : 252,
        2.4,
        gain(high ? 0.17 : 0.32, breath),
      ),
      t,
      duration,
    );
    for (let k = 0; k < partials; k++) {
      const voice = ctx.createOscillator(),
        out = gain(0, node);
      const frequency = new Float32Array(steps),
        loudness = new Float32Array(steps);
      const detune = rand(-0.0009, 0.0009) * k;
      const strength = rand(0.88, 1.07) * (high ? 0.068 : 0.102);
      for (let i = 0; i < steps; i++) {
        const hz = pitch[i] * (k + 1);
        frequency[i] = hz * (1 + detune * Math.sin(i * 0.071 + k));
        const resonance = 1 / (1 + Math.pow((hz - 169) / 97, 2));
        const weight =
          k === 0
            ? 0.79 + 0.29 * resonance
            : (brightness[i] * (0.15 + 1.55 * resonance)) / Math.sqrt(k);
        loudness[i] = strength * amplitude[i] * weight;
      }
      voice.frequency.setValueCurveAtTime(frequency, t, duration);
      out.gain.setValueCurveAtTime(loudness, t, duration);
      voice.connect(out);
      voice.start(t);
      voice.stop(t + duration);
    }
  };
}
