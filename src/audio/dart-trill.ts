import { smooth } from "../lib/math";
import { frogCall } from "../scene/timeline";
import type { Graph } from "./graph";

// A quiet D. tinctorius buzz. Each short pulse excites a few nearby
// resonances. Vary their tuning, spacing and strength within each call.
// Render into one mono buffer instead of starting hundreds of nodes.
export function dartTrill(
  samples: Float32Array,
  sampleRate: number,
  rand: Graph["rand"],
) {
  const pitch = rand(2850, 3110),
    speed = rand(151, 164);
  const pause = rand(0.24, 0.42),
    variation = rand(17, 21);
  const voicePitch = rand(425, 526);
  let body = 0;
  for (let i = 0; i < samples.length;) {
    const t = i / sampleRate;
    const pressure =
      0.757 +
      0.179 * Math.sin(t * variation - 0.87) +
      0.064 * Math.sin(t * 37.15);
    const rest = smooth(0.009, 0.074, Math.abs(t - pause));
    const swell = pressure * (0.19 + 0.81 * rest);
    const pulse = speed + 14 * swell + rand(-5.4, 5.4) - 10 * t;
    const count = Math.round(sampleRate / pulse);
    const resonance = pitch + rand(-68, 68) + 233 * swell - 284 * t;
    const depth = rand(0.039, 0.059) * swell;
    for (let n = 0; n < count && i < samples.length; n++, i++) {
      const u = n / count,
        x = ((Math.PI * 2 * n) / sampleRate) * resonance * (1.027 - 0.045 * u);
      const envelope = Math.sin(Math.PI * Math.sqrt(u)) ** 2;
      const voice =
        Math.sin(x) +
        0.198 * Math.sin(1.137 * x) +
        0.32 * Math.sin(0.49 * x) +
        rand(-0.086, 0.086);
      body +=
        (Math.PI *
          2 *
          (voicePitch + 118 * swell - 135 * t + 5 * Math.sin(t * 108))) /
        sampleRate;
      const chest =
        0.345 * Math.sin(body + 0.27 * Math.sin(2 * body)) +
        0.185 * Math.sin(1.995 * body);
      samples[i] =
        depth *
        (envelope * voice + (0.25 + 0.75 * envelope) * chest) *
        frogCall(i / sampleRate);
    }
  }
}

export function frogVoices({
  playCall,
  rand,
  filter,
  envelope,
  source,
  canopy,
  gain,
  chirp,
}: Graph) {
  let voice: GainNode | undefined;
  function trill(to: AudioNode, t: number) {
    voice = gain(1, to);
    playCall(voice, t, 0.8, dartTrill);
  }

  function pads(to: AudioNode, t: number, jump: boolean) {
    // Scrape as the hind pads grip, then release on push-off. Forefeet
    // and hind feet touch down a few frames apart on landing.
    const impact = t + (jump ? 0.221 : 0);
    if (jump && voice) voice.gain.setTargetAtTime(0, t, 0.051);
    const rustle = envelope(
      to,
      t,
      jump ? 0.31 : 0.276,
      jump ? 0.013 : 0.028,
      jump ? 0.316 : 0.054,
    );
    source(filter("bandpass", rand(1115, 1794), 0.93, rustle), t, 0.31);
    // Short, slightly staggered transients of pads against the surface.
    for (const offset of [0, 0.013, 0.043, 0.081]) {
      const tap = impact + offset * rand(0.915, 1.08);
      const loud = 1 - offset * 10;
      const contact = envelope(to, tap, 0.099, 0.089 * loud, 0.045);
      source(filter("bandpass", rand(287, 742), 0.87, contact), tap, 0.105);
      const pad = envelope(to, tap, 0.034, 0.009 * loud, 0.15);
      source(filter("highpass", 2120, 0.98, pad), tap, 0.04);
    }
    const pitch = rand(217, 318);
    chirp(
      to,
      impact,
      0.099,
      pitch * 1.35,
      pitch,
      pitch * 0.68,
      jump ? 0.013 : 0.021,
    );
  }

  return (to: StereoPannerNode, t: number, kind: "frog" | "hop" | "land") => {
    to.connect(canopy);
    if (kind === "frog") trill(to, t);
    else pads(to, t, kind === "hop");
  };
}
