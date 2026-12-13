import type { Graph } from "./graph";

export function canopyVoices({
  ctx,
  rand,
  gain,
  pan,
  forest,
  canopy,
  source,
  filter,
  envelope,
  chirp,
}: Graph) {
  function whistle(
    to: AudioNode,
    t: number,
    d: number,
    from: number,
    peak: number,
    end: number,
    amp: number,
    warble: number,
  ) {
    const fundamental = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const vibrato = ctx.createOscillator();
    vibrato.frequency.value = rand(16, 26);
    vibrato.connect(gain(warble * peak, fundamental.frequency));
    for (const [tone, ratio] of [
      [fundamental, 1],
      [overtone, 2.004],
    ] as const) {
      tone.frequency.setValueAtTime(from * ratio, t);
      tone.frequency.exponentialRampToValueAtTime(peak * ratio, t + d * 0.42);
      tone.frequency.exponentialRampToValueAtTime(end * ratio, t + d);
      tone.connect(envelope(to, t, d, amp * (ratio === 1 ? 1 : 0.13), 0.26));
      tone.start(t);
      tone.stop(t + d);
    }
    vibrato.start(t);
    vibrato.stop(t + d);
  }
  function bird(t: number, near: boolean) {
    const side = rand(0.3, 0.88) * (near ? -1 : 1);
    const node = pan(side, forest);
    node.connect(canopy);
    const pitch = near ? rand(1250, 1800) : rand(2150, 3180);
    const vol = near ? rand(0.042, 0.062) : rand(0.016, 0.039);
    if (near && Math.random() > 0.7) {
      // Short, falling reply from a different perch.
      whistle(
        node,
        t,
        0.32,
        pitch * 1.48,
        pitch * 1.53,
        pitch * 0.81,
        vol * 0.81,
        0.017,
      );
      whistle(
        node,
        t + 0.415,
        0.2,
        pitch * 0.93,
        pitch * 1.11,
        pitch * 0.89,
        vol * 0.55,
        0.008,
      );
      for (let i = 0; i < 5; i++) {
        const f = pitch * (1.49 - i * 0.136);
        chirp(
          node,
          t + 0.68 + i * 0.079,
          0.065,
          f * 0.89,
          f,
          f * 0.72,
          vol * 0.49,
        );
      }
    } else if (near) {
      whistle(node, t, 0.38, pitch * 0.68, pitch, pitch * 0.84, vol, 0.006);
      whistle(
        node,
        t + 0.31,
        0.27,
        pitch,
        pitch * 1.52,
        pitch * 0.9,
        vol * 0.94,
        0.01,
      );
      whistle(
        node,
        t + 0.54,
        0.31,
        pitch * 0.73,
        pitch * 0.99,
        pitch * 0.7,
        vol * 0.68,
        0.014,
      );
      if (Math.random() > 0.54)
        whistle(
          node,
          t + 0.82,
          0.49,
          pitch * 0.68,
          pitch * 0.91,
          pitch * 0.53,
          vol * 0.53,
          0.008,
        );
    } else {
      const count = Math.floor(rand(4, 9));
      for (let i = 0; i < count; i++) {
        const f = pitch * (1 - 0.056 * i + 0.092 * Math.sin(i));
        whistle(
          node,
          t,
          rand(0.09, 0.13),
          f * 0.89,
          f * 1.12,
          f * 0.87,
          vol * rand(0.55, 1),
          0.012,
        );
        t += rand(0.07, 0.12);
      }
    }
  }
  function insects(t: number) {
    // Crickets stridulate in little groups, with rests between the syllables.
    const node = pan(rand(-0.91, 0.91), forest);
    const freq = rand(3470, 4330);
    const notes = Math.floor(rand(4, 8));
    for (let i = 0; i < notes; i++) {
      const time = t + i * 0.047;
      chirp(
        node,
        time,
        0.038,
        freq,
        freq * 1.023,
        freq * 0.99,
        0.006 * Math.sin((Math.PI * (i + 0.5)) / notes),
      );
    }
  }
  function canopyGust(t: number) {
    const node = pan(rand(-1, 1), forest);
    const d = rand(2, 5);
    const wind = filter(
      "bandpass",
      410,
      0.72,
      envelope(node, t, d, 0.082, 0.39),
    );
    wind.frequency.setValueAtTime(310, t);
    wind.frequency.exponentialRampToValueAtTime(800, t + d * 0.47);
    wind.frequency.exponentialRampToValueAtTime(355, t + d);
    source(wind, t, d);
    for (let i = 0; i < 18; i++) {
      const when = t + rand(0.22, d);
      source(
        filter(
          "bandpass",
          rand(1900, 5600),
          1.25,
          envelope(node, when, 0.24, rand(0.002, 0.016), 0.1),
        ),
        when,
        0.25,
      );
    }
  }
  function creak(t: number, side: number) {
    const node = pan(side, forest);
    node.connect(canopy);
    const d = rand(0.38, 0.72);
    const f = rand(260, 380);
    const strain = filter("bandpass", f, 34, envelope(node, t, d, 0.078, 0.31));
    strain.frequency.setValueAtTime(f * 0.73, t);
    strain.frequency.exponentialRampToValueAtTime(f, t + d * 0.65);
    strain.frequency.exponentialRampToValueAtTime(f * 0.9, t + d);
    source(strain, t, d);
    for (let i = 0; i < 14; i++) {
      const progress = (i + 0.5) / 14;
      const hz = f * (0.79 + 0.29 * progress + rand(-0.034, 0.034));
      chirp(
        node,
        t + d * progress,
        rand(0.026, 0.068),
        hz,
        hz * 1.04,
        hz * 0.92,
        0.012 * Math.sin(progress * Math.PI),
      );
    }
  }

  function step(now: number, foot: number, wooden: boolean, creaks: boolean) {
    const node = pan(foot * 0.35, forest);
    if (wooden && creaks) creak(now + 0.06, foot * 0.67);
    source(
      filter(
        "bandpass",
        wooden ? rand(108, 158) : rand(185, 221),
        wooden ? 2.4 : 1.6,
        envelope(node, now, 0.24, rand(0.49, 0.65), 0.064),
      ),
      now,
      0.3,
    );
    source(
      filter(
        "bandpass",
        wooden ? 610 : 1980,
        0.89,
        envelope(node, now + 0.03, 0.24, 0.092, 0.13),
      ),
      now + 0.03,
      0.27,
    );
  }
  return { step, bird, insects, canopyGust };
}
