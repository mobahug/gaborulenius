import { smooth } from "../lib/math";
import { footfalls, immersion, type PlayEffect } from "../scene/timeline";
import { createGraph } from "./graph";
import { canopyVoices } from "./canopy";
import { waterVoices } from "./water";

// Run on the audio clock, independent of the frame rate of the renderer.
export function createMixer(ctx: AudioContext) {
  const graph = createGraph(ctx);
  const {
    rand,
    pan,
    filter,
    master,
    limiter,
    air,
    forest,
    waterfall,
    sea,
    surf,
    pod,
    source,
    envelope,
    chirp,
  } = graph;
  const { bird, insects, canopyGust, step } = canopyVoices(graph);
  const { whale, bubbles, splash, breaker } = waterVoices(graph);
  let nextBird = 0,
    nearBird = true,
    nextGust = 0,
    nextInsects = 0,
    nextDrop = 0,
    nextWhale = 0,
    answer = true,
    nextStep = 0,
    foot = 1,
    previous = -1,
    lastDive = -5,
    nextWave = 0;
  function travel(p: number) {
    const now = ctx.currentTime;
    const depth = immersion(p);
    const jungle = 1 - smooth(1.4, 2.62, p);
    const falls = smooth(0.55, 2, p) * (1 - depth) * (1 - smooth(2.4, 3.1, p));
    const adjust = (param: AudioParam, value: number) =>
      param.setTargetAtTime(value, now, 0.095);
    if (previous !== p) {
      adjust(forest.gain, jungle + 0.16 * smooth(5.5, 5.86, p));
      adjust(waterfall.gain, falls);
      adjust(surf.gain, smooth(5.43, 6, p) * 0.8);
      adjust(air.frequency, 150 + 12500 * Math.pow(1 - depth, 3));
      adjust(sea.gain, depth);
      adjust(
        pod.gain,
        0.39 + 0.73 * smooth(3.15, 3.8, p) * (1 - smooth(4.48, 5.39, p)),
      );
    }
    if (p > 5.47 && now > nextWave) {
      breaker(now);
      nextWave = now + rand(4.2, 7);
    }
    if (now > nextBird && (jungle > 0.13 || p > 5.7)) {
      bird(now + 0.36, nearBird);
      nextBird =
        now +
        (p > 5.7 ? rand(5, 11) : nearBird ? rand(1.05, 2.1) : rand(2.6, 5.2));
      nearBird = !nearBird;
    }
    if (jungle > 0.2 && now > nextGust) {
      canopyGust(now + 0.15);
      nextGust = now + rand(3.7, 7);
    }
    if (jungle > 0.2 && now > nextInsects) {
      insects(now + 0.12);
      nextInsects = now + rand(0.46, 2.34);
    }
    if (depth > 0.15 && now > nextDrop) {
      bubbles(now, Math.floor(rand(3, 10)), 0.023, sea);
      nextDrop = now + rand(0.94, 2.41);
    }
    if (depth > 0.83 && now > nextWhale) {
      whale(now + 0.37, answer);
      answer = !answer;
      nextWhale = now + (answer ? rand(6.7, 10.2) : rand(3.4, 4.65));
    }
    if (previous >= 0) {
      const wasUnder = immersion(previous) >= 0.5;
      if (
        wasUnder !== depth >= 0.5 &&
        now - lastDive > 1.3 &&
        Math.abs(p - previous) < 0.75
      ) {
        splash(now, !wasUnder);
        lastDive = now;
      }
      // Couple footsteps to distance so standing still or easing towards a
      // reading position cannot produce a run of unnaturally fast steps.
      const stride = (n: number) => Math.floor(footfalls(n));
      if (
        p > 0.025 &&
        p < 1.829 &&
        Math.abs(p - previous) < 0.38 &&
        stride(p) !== stride(previous) &&
        now > nextStep
      ) {
        step(now, foot, p > 0.52 && p < 1.571, stride(p) % 4 === 2);
        foot *= -1;
        nextStep = now + 0.26;
      }
    }
    previous = p;
  }
  let lastEffect = -1,
    lastReply = -6;
  const effect: PlayEffect = (kind, x) => {
    const t = ctx.currentTime + 0.008;
    if (t - lastEffect < 0.21) return;
    lastEffect = t;
    if (kind === "takeoff") {
      // A few strokes at launch, quieter as the pair glides away.
      for (let bird = 0; bird < 2; bird++) {
        const pass = pan(0.847 * x, forest);
        const first = t + 0.142 + 0.253 * bird;
        pass.pan.setValueAtTime(0.847 * x, first);
        pass.pan.linearRampToValueAtTime(-0.423 * x, first + 0.946);
        for (let j = 0; j < 4; j++) {
          const beat = first + j * (bird ? 0.168 : 0.188);
          const sound = envelope(
            pass,
            beat,
            0.149,
            (0.084 - 0.015 * j) * (0.966 - 0.131 * bird),
            0.243,
          );
          const fall = filter("bandpass", rand(784, 936), 0.62, sound);
          fall.frequency.setValueAtTime(fall.frequency.value, beat);
          fall.frequency.exponentialRampToValueAtTime(384, beat + 0.12);
          source(fall, beat, 0.151);
        }
      }
      return;
    }
    if (kind === "whale" || kind === "calf") {
      // A touched animal answers from its position in the stereo field.
      // Let its phrase finish before allowing another call.
      if (t - lastReply >= 4.87) {
        const high = kind === "calf";
        whale(t, high, x * 0.76);
        lastReply = t;
        answer = !high;
        nextWhale = t + (high ? 4.5 : 6.4);
      }
      return;
    }
    const pos = pan(x * 0.76, limiter);
    if (kind === "drop") {
      const hz = rand(425, 533);
      chirp(pos, t, 0.091, hz * 0.39, hz * 0.89, hz * 1.13, 0.089);
      chirp(pos, t + 0.084, 0.107, hz * 1.22, hz * 1.52, hz * 1.33, 0.047);
      source(
        filter("bandpass", 1754, 1.05, envelope(pos, t, 0.247, 0.043, 0.19)),
        t,
        0.253,
      );
    } else if (kind === "bubbles") {
      bubbles(t, 11, 0.041, pos);
      chirp(pos, t, 0.09, 128, 251, 320, 0.078);
    } else if (kind === "dolphin") {
      chirp(pos, t, 0.467, 1340, 1830, 731, 0.034);
      for (let i = 0; i < 9; i++) {
        const s = t + 0.25 + i * 0.038;
        source(
          filter("bandpass", 2420, 1.85, envelope(pos, s, 0.011, 0.036, 0.11)),
          s,
          0.012,
        );
      }
    } else {
      const frog = kind === "frog",
        start = frog ? 1344 : 833;
      for (let i = 0; i < (frog ? 4 : 2); i++) {
        const hz = start * rand(0.97, 1.06);
        chirp(
          pos,
          t + i * (frog ? 0.112 : 0.242),
          frog ? 0.074 : 0.216,
          hz * 0.743,
          hz * (frog ? 1.13 : 1.55),
          hz * 0.76,
          0.043,
        );
        chirp(
          pos,
          t + i * (frog ? 0.112 : 0.242),
          frog ? 0.074 : 0.216,
          hz * 1.486,
          hz * (frog ? 2.26 : 3.1),
          hz * 1.52,
          0.012,
        );
      }
    }
  };
  return {
    effect,
    travel,
    level: (v: number) => {
      if (v === 0) previous = -1;
      master.gain.setTargetAtTime(v, ctx.currentTime, 0.065);
    },
  };
}
