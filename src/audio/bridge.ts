import { random, smooth } from "../lib/math";
import { plankCount } from "../scene/trail";
import type { Graph } from "./graph";

// A board keeps its own pitch and play in the lashings on the return trip.
// The middle of the span gives more underfoot than the two abutments.
export function timber(index: number) {
  const rand = random(0xb137c ^ Math.imul(index + 1, index * 13 + 18431));
  const flex = Math.sin(((index + 0.5) * Math.PI) / plankCount);
  return {
    pitch: (0.812 + rand() * 0.414) * (1 - 0.115 * flex),
    play: rand(),
    // The change in footing tugs the first stay as the deck takes the load.
    stay: index < 3 || index >= plankCount - 3,
    tension: 0.37 + 0.37 * flex + rand() * 0.26,
    flex,
  };
}
type Board = ReturnType<typeof timber>;
type Sample = Parameters<Graph["playCall"]>[3];

// A damped resonant mode. Only the contact excites it, then the wood
// rings out freely. The partials die at different rates.
function knock(
  data: Float32Array,
  rate: number,
  start: number,
  pitch: number,
  level: number,
  decay: number,
) {
  const w = (Math.PI * 2 * pitch) / rate;
  const r = Math.exp(-1 / (rate * decay));
  const k = 2 * r * Math.cos(w);
  const end = Math.min(data.length, start + Math.ceil(6 * decay * rate));
  let previous = 0,
    current = level * Math.sin(w);
  for (let i = start; i < end; i++) {
    data[i] += current;
    const next = k * current - r * r * previous;
    previous = current;
    current = next;
  }
}

const modes = [
  [74, 0.061, 0.054],
  [158, 0.071, 0.041],
  [239, 0.068, 0.033],
  [343, 0.074, 0.032],
  [542, 0.071, 0.019],
  [796, 0.068, 0.014],
  [1519, 0.05, 0.009],
] as const;

// Heel, sole and a softer second knock as the loose plank seats against
// the rope. A short scuff carries the contact on small phone speakers.
export function woodenStep(board: Board): Sample {
  return (data, rate, rand) => {
    const pitch = board.pitch * rand(0.991, 1.012);
    const heel = rand(0.68, 0.95);
    const toe = rand(0.068, 0.117);
    const lag = 0.014 + 0.034 * board.play;
    for (const [frequency, amplitude, decay] of modes) {
      const tone = frequency * pitch * rand(0.94, 1.05);
      const volume = amplitude * rand(0.69, 1.28);
      knock(
        data,
        rate,
        Math.round(rand(0, 0.0071) * rate),
        tone,
        heel * volume,
        decay,
      );
      knock(
        data,
        rate,
        Math.round(lag * rate),
        tone * 1.093,
        volume * (0.31 + board.play * 0.85),
        decay * 0.57,
      );
      knock(
        data,
        rate,
        Math.round(toe * rate),
        tone,
        volume * rand(0.23, 0.64),
        decay * 0.73,
      );
    }
    const rough = 1 - Math.exp(-20200 / rate),
      body = 1 - Math.exp(-1900 / rate);
    const scrape = rand(0.05, 0.53);
    let grain = 0,
      low = 0;
    for (let i = 0; i < 0.191 * rate && i < data.length; i++) {
      const t = i / rate;
      const weight =
        Math.max(0, 1 - t * 32) ** 2 +
        scrape * Math.max(0, 1 - Math.abs(t - toe) * 13);
      grain += (rand(-1, 1) - grain) * rough;
      low += (grain - low) * body;
      data[i] += 0.181 * (grain - low) * weight * smooth(0, 0.002, t);
    }
  };
}

// A bundle of fibres holds, slips, then catches. The interval between
// slips shortens as tension builds. A few strands let go on the rebound.
export function ropeStrain(board: Board): Sample {
  return (data, rate, rand) => {
    const give = board.stay ? 0.9 : board.play;
    const duration = 0.095 + board.flex * 0.061 + give * 0.258;
    const pitch = board.pitch * rand(0.89, 1.17);
    const force =
      (0.26 + 0.99 * give) *
      (board.stay ? 0.68 : board.tension) *
      rand(0.82, 1.14);
    const release = rand(0.32, 0.85);
    const cutoff = 1 - Math.exp(-13800 / rate);
    for (let t = 0; t < duration;) {
      const u = t / duration;
      const pull = smooth(0, release, u) * (1 - 0.38 * smooth(release, 1, u));
      const pressure = smooth(0, 0.19, u) * (1 - smooth(0.58, 1, u));
      const slip = force * pressure * rand(0.43, 1.31);
      const f = pitch * (1 + 0.31 * pull) * rand(0.887, 1.134);
      const i = Math.round(t * rate);
      knock(data, rate, i, 183 * f, 0.026 * slip, 0.005);
      knock(data, rate, i, 416 * f, 0.031 * slip, 0.0046);
      knock(data, rate, i, 751 * f, 0.044 * slip, 0.0022);
      knock(data, rate, i, rand(1260, 2070), 0.077 * slip, 0.0019);
      knock(data, rate, i, rand(2000, 3590), 0.049 * slip, 0.0013);
      // Smaller fibres rub in clusters between the louder snaps.
      let grain = 0;
      for (let j = i; j < Math.min(data.length, i + rate * 0.005); j++) {
        grain += (rand(-1, 1) - grain) * cutoff;
        data[j] += 0.109 * grain * slip * (1 - (j - i) / (rate * 0.005));
      }
      t += rand(0.58, 1.4) / (pitch * (27 + (49 + 116 * give) * pull));
      if (rand(0, 1) < 0.092) t += rand(0.009, 0.026);
    }
  };
}

export function bridgeVoice({
  playCall,
  pan,
  forest,
  canopy,
  gain,
  rand,
}: Graph) {
  const echo = gain(0.486, canopy);
  return (t: number, foot: number, plank: number) => {
    const board = timber(plank);
    const wood = pan(0.21 * foot, forest);
    wood.connect(echo);
    playCall(wood, t, 0.36, woodenStep(board));
    const rail = pan(foot * rand(0.44, 0.76), forest);
    rail.connect(echo);
    playCall(
      rail,
      t + rand(0.053, 0.094) + 0.065 * board.flex,
      0.56,
      ropeStrain(board),
    );
  };
}
