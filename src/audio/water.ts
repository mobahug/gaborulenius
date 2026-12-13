import { whaleVoice } from "./whales";
import type { Graph } from "./graph";

export function waterVoices(graph: Graph) {
  const { rand, filter, pan, limiter, surf, source, envelope, chirp } = graph;
  const whale = whaleVoice(graph);
  function bubbles(t: number, count: number, volume: number, to: AudioNode) {
    for (let i = 0; i < count; i++) {
      const hz = rand(210, 1330);
      const d = rand(0.016, 0.07);
      chirp(
        pan(rand(-0.9, 0.9), to),
        t + rand(0, 0.82),
        d,
        hz,
        hz * 1.09,
        hz * 1.19,
        volume * rand(0.32, 1),
      );
    }
  }
  function splash(t: number, diving: boolean) {
    const f = filter(
      "lowpass",
      2200,
      0.5,
      envelope(limiter, t, 1.72, 0.25, 0.135),
    );
    f.frequency.setValueAtTime(diving ? 2450 : 180, t);
    f.frequency.exponentialRampToValueAtTime(
      diving ? 125 : 3200,
      t + (diving ? 0.83 : 0.44),
    );
    source(f, t, 1.74);
    source(
      filter("lowpass", 130, 0.86, envelope(limiter, t, 0.73, 0.85, 0.153)),
      t,
      0.74,
    );
    for (let i = 0; i < 18; i++) {
      const when = t + rand(0.015, 0.61);
      const hz = rand(319, 3390);
      const droplet = pan(rand(-0.9, 0.9), limiter);
      source(
        filter(
          "bandpass",
          hz,
          2,
          envelope(droplet, when, 0.095, rand(0.01, 0.058), 0.07),
        ),
        when,
        0.14,
      );
    }
    bubbles(t + 0.06, diving ? 45 : 24, 0.041, limiter);
    if (diving) bubbles(t + 0.66, 21, 0.031, limiter);
  }
  function breaker(t: number) {
    const wave = pan(rand(-0.53, 0.53), surf);
    const d = rand(4.2, 6.45);
    const foam = filter(
      "bandpass",
      500,
      0.64,
      envelope(wave, t, d, 0.174, 0.26),
    );
    foam.frequency.setValueAtTime(169, t);
    foam.frequency.exponentialRampToValueAtTime(1570, t + 0.34 * d);
    foam.frequency.exponentialRampToValueAtTime(446, t + d);
    source(foam, t, d);
  }

  return { whale, bubbles, splash, breaker };
}
