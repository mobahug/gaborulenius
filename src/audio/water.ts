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

  // Both voices enter the same surface bus as the breaking waves, so
  // a quick return underwater silences the entire tail of either sound.
  function spray(t: number, x: number, force: number) {
    const pos = pan(x, surf);
    // Air arrives a little after the first visible spray. A short low
    // slap is followed by the finer sound of water raining back down.
    const arrival = t + 0.045;
    const body = filter(
      "bandpass",
      358,
      0.61,
      envelope(pos, arrival, 0.391, 0.532 * force, 0.061),
    );
    body.frequency.setValueAtTime(358, arrival);
    body.frequency.exponentialRampToValueAtTime(116, arrival + 0.206);
    source(body, arrival, 0.4);
    const rain = filter(
      "bandpass",
      1510,
      0.73,
      envelope(pos, arrival + 0.012, 0.981, 0.217 * force, 0.14),
    );
    rain.frequency.setValueAtTime(1510, arrival + 0.012);
    rain.frequency.exponentialRampToValueAtTime(518, arrival + 0.716);
    source(rain, arrival + 0.012, 1);
    for (let i = 0; i < 6; i++) {
      const when = arrival + rand(0.08, 0.47);
      const volume = force * rand(0.021, 0.055);
      source(
        filter(
          "bandpass",
          rand(710, 2310),
          1.2,
          envelope(pos, when, 0.146, volume, 0.16),
        ),
        when,
        0.15,
      );
    }
  }

  function blow(t: number, x: number) {
    const pos = pan(x, surf);
    const arrival = t + 0.083;
    // The short release is broader and stronger than the intake.
    // These share the turbulence buffer, with independent offsets.
    const hiss = filter(
      "bandpass",
      1071,
      0.53,
      envelope(pos, arrival, 1.839, 0.225, 0.067),
    );
    hiss.frequency.setValueAtTime(1071, arrival);
    hiss.frequency.exponentialRampToValueAtTime(358, arrival + 1.052);
    source(hiss, arrival, 1.86);
    const low = filter(
      "bandpass",
      207,
      0.85,
      envelope(pos, arrival, 1.414, 0.392, 0.146),
    );
    low.frequency.setValueAtTime(207, arrival);
    low.frequency.exponentialRampToValueAtTime(126, arrival + 0.806);
    source(low, arrival, 1.43);
    const intake = arrival + 1.034;
    source(
      filter("bandpass", 861, 0.72, envelope(pos, intake, 1.392, 0.103, 0.371)),
      intake,
      1.42,
    );
  }

  return { whale, bubbles, splash, breaker, spray, blow };
}
