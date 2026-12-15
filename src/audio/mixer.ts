import { smooth } from "../lib/math";
import { immersion, openAir, type PlayEffect } from "../scene/timeline";
import { crossingStep, plankAtStep } from "../scene/trail";
import { bridgeVoice } from "./bridge";
import { birdCalls } from "./bird-call";
import { frogVoices } from "./dart-trill";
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
    dryEffects,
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
  const frog = frogVoices(graph),
    answerBird = birdCalls(graph);
  const { bird, insects, canopyGust, trailStep } = canopyVoices(graph);
  const bridgeStep = bridgeVoice(graph);
  const { whale, bubbles, splash, breaker, spray, blow } = waterVoices(graph);
  let nextBird = 0,
    nearBird = true,
    nextGust = 0,
    nextInsects = 0,
    nextDrop = 0,
    nextWhale = 0,
    answer = true,
    nextStep = 0,
    lastFootfall = -1,
    foot = 1,
    previous = -1,
    lastDive = -5,
    nextWave = 0;
  function travel(p: number) {
    const now = ctx.currentTime;
    const depth = immersion(p);
    // Close the outdoor mix just before the moving waterline reaches
    // the ears. Use mean depth so individual wave crests don't flicker.
    const open = openAir(p);
    const jungle = (1 - smooth(1.4, 2.52, p)) * open;
    const falls = smooth(0.55, 2, p) * (1 - smooth(2.38, 2.512, p)) * open;
    const adjust = (param: AudioParam, value: number) => {
      if (value > 0) {
        param.cancelScheduledValues(now);
        param.setTargetAtTime(value, now, 0.057);
      } else if (previous < 0 || param.value > 0) {
        // A target alone has an exponential tail. End each release at
        // exact silence, including after a jump or a muted scene change.
        const level = previous < 0 ? 0 : param.value;
        param.cancelScheduledValues(now);
        param.setValueAtTime(level, now);
        param.linearRampToValueAtTime(0, now + 0.023);
      }
    };
    if (previous !== p) {
      adjust(forest.gain, jungle + open * 0.16 * smooth(5.5, 5.86, p));
      adjust(waterfall.gain, falls);
      adjust(surf.gain, open * smooth(5.436, 6, p) * 0.8);
      adjust(dryEffects.gain, open);
      adjust(air.frequency, 246 + 12400 * Math.pow(open, 2.28));
      adjust(sea.gain, smooth(0.025, 0.61, depth));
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
      const index = crossingStep(previous, p);
      if (index !== undefined && now >= nextStep && index !== lastFootfall) {
        const plank = plankAtStep(index);
        if (plank === undefined) trailStep(now, foot);
        else bridgeStep(now + 0.006, foot, plank);
        foot *= -1;
        lastFootfall = index;
        nextStep = now + 0.26;
      }
      if (Math.abs(p - previous) > 0.11) lastFootfall = -1;
    }
    previous = p;
  }
  let lastEffect = -1,
    lastReply = -6;
  const effect: PlayEffect = (kind, x, strength = 1) => {
    const t = ctx.currentTime + 0.008;
    if (kind === "spray") return spray(t, x, strength);
    if (kind === "blow") return blow(t, x);
    if (kind === "frog" || kind === "hop" || kind === "land") {
      frog(pan(0.76 * x, dryEffects), t, kind);
      return;
    }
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
    const wet = kind === "dolphin" || kind === "bubbles";
    const pos = pan(x * 0.76, wet ? sea : dryEffects);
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
    } else answerBird(pos, t, kind);
  };
  return {
    effect,
    travel,
    level: (v: number) => {
      if (v === 0) previous = lastFootfall = -1;
      master.gain.setTargetAtTime(v, ctx.currentTime, 0.065);
    },
  };
}
