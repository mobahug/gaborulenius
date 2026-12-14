// All voices share one graph and one noise buffer per visit.
// Nodes are only created once the visitor opts in to sound.
export function createGraph(ctx: AudioContext) {
  const rand = (a: number, b: number) => a + Math.random() * (b - a);
  const gain = (level: number, to: AudioNode | AudioParam) => {
    const g = ctx.createGain();
    g.gain.value = level;
    if (to instanceof AudioParam) g.connect(to);
    else g.connect(to);
    return g;
  };
  const filter = (
    type: BiquadFilterType,
    hz: number,
    q: number,
    to: AudioNode,
  ) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    f.connect(to);
    return f;
  };
  const pan = (x: number, to: AudioNode) => {
    const node = ctx.createStereoPanner();
    node.pan.value = x;
    node.connect(to);
    return node;
  };
  const master = gain(0, ctx.destination);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -16;
  limiter.knee.value = 14;
  limiter.ratio.value = 5;
  limiter.connect(master);
  const air = filter("lowpass", 14500, 0.1, limiter);
  const forest = gain(0, air),
    dryEffects = gain(0, air),
    waterfall = gain(0, air),
    sea = gain(0, limiter),
    surf = gain(0, air);
  const pod = gain(0, sea);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = rand(-1, 1);
  function source(to: AudioNode, time: number, duration?: number) {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    s.connect(to);
    s.start(time, rand(0, 5));
    if (duration) s.stop(time + duration);
  }
  // Finite calls share a mono source. The animal supplies its waveform,
  // while callers choose the panner, start time and any contact envelope.
  function playCall(
    to: AudioNode,
    time: number,
    duration: number,
    render: (samples: Float32Array, rate: number, random: typeof rand) => void,
  ) {
    const rate = ctx.sampleRate;
    const track = ctx.createBuffer(1, Math.ceil(duration * rate), rate);
    render(track.getChannelData(0), rate, rand);
    const node = ctx.createBufferSource();
    node.buffer = track;
    node.connect(to);
    node.start(time);
  }
  function bed(
    to: AudioNode,
    volume: number,
    hz: number,
    q: number,
    rate: number,
    pos: number,
  ) {
    const a = gain(volume, pan(pos, to));
    const wave = ctx.createOscillator();
    wave.frequency.value = rate;
    wave.connect(gain(volume * 0.32, a.gain));
    wave.start();
    source(filter("bandpass", hz, q, a), ctx.currentTime);
  }
  // Only the distant current passes through this filter. Keep animal
  // calls, clicks and individual air bubbles clear in the foreground.
  const current = filter("lowpass", 224, 0.22, sea);
  const swell = ctx.createOscillator();
  swell.frequency.value = 0.091;
  swell.connect(gain(57, current.frequency));
  swell.start();
  for (const s of [-1, 1]) {
    bed(forest, 0.056, 255, 0.82, rand(0.07, 0.16), s);
    bed(forest, 0.029, 920, 0.87, rand(0.14, 0.46), s);
    bed(forest, 0.008, 5800, 2.4, rand(0.12, 0.22), s);
    bed(forest, 0.027, rand(3660, 4380), 20, rand(1.7, 2.7), s);
    bed(waterfall, 0.24, 290, 0.48, 0.13 + s * 0.021, s);
    bed(waterfall, 0.058, 2200, 0.85, 0.15 + s * 0.016, s);
    bed(current, 0.382, 71 + s * 6, 0.93, 0.069 + s * 0.012, s);
    bed(current, 0.077, 153 + s * 17, 1.67, 0.154 + s * 0.021, s);
    bed(surf, 0.17, 335, 0.46, 0.115 + s * 0.008, s);
  }
  // Diffuse stereo reflections. The deeper voice gets a longer tail.
  function reverb(to: AudioNode, duration: number, wet: number) {
    const buffer = ctx.createBuffer(
      2,
      Math.floor(ctx.sampleRate * duration),
      ctx.sampleRate,
    );
    for (let i = 0; i < 2; i++) {
      const channel = buffer.getChannelData(i);
      for (let j = 0; j < channel.length; j++)
        channel[j] = rand(-1, 1) * Math.pow(1 - j / channel.length, 3);
    }
    const conv = ctx.createConvolver();
    conv.buffer = buffer;
    conv.connect(gain(wet, to));
    return conv;
  }
  const canopy = reverb(forest, 2.1, 0.56),
    basin = reverb(pod, 4.7, 0.84);
  function envelope(
    to: AudioNode,
    t: number,
    d: number,
    volume: number,
    attack: number,
  ) {
    const node = gain(0, to);
    node.gain.setValueAtTime(0, t);
    node.gain.linearRampToValueAtTime(volume, t + d * attack);
    node.gain.exponentialRampToValueAtTime(
      volume * 0.28,
      t + d * (attack + 0.36),
    );
    node.gain.exponentialRampToValueAtTime(0.00001, t + d);
    return node;
  }
  function chirp(
    to: AudioNode,
    t: number,
    d: number,
    start: number,
    peak: number,
    end: number,
    amp: number,
  ) {
    const tone = ctx.createOscillator();
    tone.frequency.setValueAtTime(start, t);
    tone.frequency.exponentialRampToValueAtTime(peak, t + d * 0.44);
    tone.frequency.exponentialRampToValueAtTime(end, t + d);
    tone.connect(envelope(to, t, d, amp, 0.18));
    tone.start(t);
    tone.stop(t + d);
  }

  return {
    ctx,
    rand,
    gain,
    filter,
    pan,
    master,
    limiter,
    air,
    dryEffects,
    forest,
    waterfall,
    sea,
    surf,
    pod,
    source,
    playCall,
    canopy,
    basin,
    envelope,
    chirp,
  };
}
export type Graph = ReturnType<typeof createGraph>;
