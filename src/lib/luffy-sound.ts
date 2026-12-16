import type { LuffyReactionType } from "./luffy";

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;

  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const AudioCtx = w.AudioContext ?? w.webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === "suspended") {
    void sharedAudioCtx.resume().catch(() => undefined);
  }
  return sharedAudioCtx;
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function playYip(
  ctx: AudioContext,
  master: GainNode,
  startTime: number,
  startFreq: number,
  peakFreq: number,
  endFreq: number,
  duration: number
) {
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();

  osc1.type = "triangle";
  osc2.type = "sawtooth";

  osc1.frequency.setValueAtTime(startFreq, startTime);
  osc1.frequency.exponentialRampToValueAtTime(peakFreq, startTime + duration * 0.28);
  osc1.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration);

  osc2.frequency.setValueAtTime(startFreq * 1.01, startTime);
  osc2.frequency.exponentialRampToValueAtTime(peakFreq * 1.01, startTime + duration * 0.28);
  osc2.frequency.exponentialRampToValueAtTime(endFreq * 0.99, startTime + duration);

  filter.type = "bandpass";
  filter.frequency.setValueAtTime(950, startTime);
  filter.Q.setValueAtTime(2.2, startTime);

  const osc2Gain = ctx.createGain();
  osc2Gain.gain.setValueAtTime(0.35, startTime);

  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(0.9, startTime + 0.018);
  env.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  osc1.connect(filter);
  osc2.connect(osc2Gain);
  osc2Gain.connect(filter);
  filter.connect(env);
  env.connect(master);

  osc1.start(startTime);
  osc2.start(startTime);
  osc1.stop(startTime + duration + 0.02);
  osc2.stop(startTime + duration + 0.02);

  // Short breathy transient at start of yip
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = createNoiseBuffer(ctx, 0.045);
  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = "bandpass";
  noiseFilter.frequency.setValueAtTime(1400, startTime);
  noiseFilter.Q.setValueAtTime(1.6, startTime);
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.001, startTime);
  noiseGain.gain.linearRampToValueAtTime(0.28, startTime + 0.008);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.045);

  noiseSrc.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(master);
  noiseSrc.start(startTime);
  noiseSrc.stop(startTime + 0.05);
}

function playBarkSound(ctx: AudioContext, master: GainNode, now: number) {
  playYip(ctx, master, now, 520, 780, 360, 0.13);
  playYip(ctx, master, now + 0.17, 580, 860, 390, 0.14);
}

function playRubSound(ctx: AudioContext, master: GainNode, now: number) {
  // 3 soft fur-on-card rustles
  [0, 0.16, 0.32].forEach((offset, idx) => {
    const start = now + offset;
    const dur = 0.14;
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, dur);

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(idx % 2 === 0 ? 750 : 920, start);
    filter.Q.setValueAtTime(1.2, start);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, start);
    env.gain.linearRampToValueAtTime(0.32, start + dur * 0.45);
    env.gain.exponentialRampToValueAtTime(0.001, start + dur);

    src.connect(filter);
    filter.connect(env);
    env.connect(master);
    src.start(start);
    src.stop(start + dur + 0.02);
  });

  // Gentle warm affectionate puppy coo
  const coo = ctx.createOscillator();
  const cooGain = ctx.createGain();
  coo.type = "sine";
  coo.frequency.setValueAtTime(420, now + 0.04);
  coo.frequency.exponentialRampToValueAtTime(560, now + 0.2);
  coo.frequency.exponentialRampToValueAtTime(480, now + 0.44);

  cooGain.gain.setValueAtTime(0.001, now + 0.04);
  cooGain.gain.linearRampToValueAtTime(0.45, now + 0.13);
  cooGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);

  coo.connect(cooGain);
  cooGain.connect(master);
  coo.start(now + 0.04);
  coo.stop(now + 0.48);
}

function playHappySound(ctx: AudioContext, master: GainNode, now: number) {
  // Joyful puppy chirp
  const chirp = ctx.createOscillator();
  const chirpGain = ctx.createGain();
  chirp.type = "triangle";
  chirp.frequency.setValueAtTime(640, now);
  chirp.frequency.exponentialRampToValueAtTime(980, now + 0.12);

  chirpGain.gain.setValueAtTime(0.001, now);
  chirpGain.gain.linearRampToValueAtTime(0.5, now + 0.02);
  chirpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

  chirp.connect(chirpGain);
  chirpGain.connect(master);
  chirp.start(now);
  chirp.stop(now + 0.16);

  // Warm 3-note chime (C5 -> E5 -> G5)
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, idx) => {
    const start = now + 0.08 + idx * 0.095;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.55, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);

    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + 0.24);
  });
}

function playBiteSound(ctx: AudioContext, master: GainNode, now: number) {
  // Playful tiny mini-growl (AM-fluttered sawtooth through lowpass)
  const growl = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const growlEnv = ctx.createGain();

  growl.type = "sawtooth";
  growl.frequency.setValueAtTime(140, now);

  lfo.type = "sine";
  lfo.frequency.setValueAtTime(24, now);
  lfoGain.gain.setValueAtTime(0.22, now);

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(500, now);

  growlEnv.gain.setValueAtTime(0.001, now);
  growlEnv.gain.linearRampToValueAtTime(0.45, now + 0.025);
  growlEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

  lfo.connect(lfoGain);
  lfoGain.connect(growlEnv.gain);
  growl.connect(filter);
  filter.connect(growlEnv);
  growlEnv.connect(master);

  growl.start(now);
  lfo.start(now);
  growl.stop(now + 0.18);
  lfo.stop(now + 0.18);

  // Cute snappy chomp pop
  const popStart = now + 0.15;
  const pop = ctx.createOscillator();
  const popGain = ctx.createGain();
  pop.type = "sine";
  pop.frequency.setValueAtTime(210, popStart);
  pop.frequency.exponentialRampToValueAtTime(85, popStart + 0.08);

  popGain.gain.setValueAtTime(0.001, popStart);
  popGain.gain.linearRampToValueAtTime(0.85, popStart + 0.01);
  popGain.gain.exponentialRampToValueAtTime(0.001, popStart + 0.09);

  pop.connect(popGain);
  popGain.connect(master);
  pop.start(popStart);
  pop.stop(popStart + 0.1);

  const snapSrc = ctx.createBufferSource();
  snapSrc.buffer = createNoiseBuffer(ctx, 0.035);
  const snapFilter = ctx.createBiquadFilter();
  snapFilter.type = "bandpass";
  snapFilter.frequency.setValueAtTime(1800, popStart);
  const snapGain = ctx.createGain();
  snapGain.gain.setValueAtTime(0.45, popStart);
  snapGain.gain.exponentialRampToValueAtTime(0.001, popStart + 0.035);

  snapSrc.connect(snapFilter);
  snapFilter.connect(snapGain);
  snapGain.connect(master);
  snapSrc.start(popStart);
  snapSrc.stop(popStart + 0.04);
}

export function playLuffySound(
  type: LuffyReactionType,
  muted = false
): boolean {
  if (muted) return false;

  try {
    const ctx = getAudioContext();
    if (!ctx) return false;

    const now = ctx.currentTime + 0.01;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.3, now);
    master.connect(ctx.destination);

    switch (type) {
      case "bark":
        playBarkSound(ctx, master, now);
        break;
      case "rub":
        playRubSound(ctx, master, now);
        break;
      case "happy":
        playHappySound(ctx, master, now);
        break;
      case "bite":
        playBiteSound(ctx, master, now);
        break;
    }
    return true;
  } catch {
    return false;
  }
}
