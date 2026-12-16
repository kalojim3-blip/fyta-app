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
  filter.frequency.setValueAtTime(960, startTime);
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

function playLickSound(ctx: AudioContext, master: GainNode, now: number) {
  // 4 cute soft puppy slurp/lick lip-smacks
  [0, 0.45, 0.92, 1.38].forEach((offset, idx) => {
    const start = now + offset;
    const dur = 0.17;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = "sine";
    const base = idx % 2 === 0 ? 320 : 350;
    osc.frequency.setValueAtTime(base, start);
    osc.frequency.exponentialRampToValueAtTime(920, start + dur * 0.72);
    osc.frequency.exponentialRampToValueAtTime(480, start + dur);

    filter.type = "bandpass";
    filter.frequency.setValueAtTime(700, start);
    filter.frequency.exponentialRampToValueAtTime(1450, start + dur * 0.75);
    filter.Q.setValueAtTime(2.5, start);

    env.gain.setValueAtTime(0.001, start);
    env.gain.linearRampToValueAtTime(0.65, start + 0.035);
    env.gain.exponentialRampToValueAtTime(0.001, start + dur);

    osc.connect(filter);
    filter.connect(env);
    env.connect(master);
    osc.start(start);
    osc.stop(start + dur + 0.02);

    // Soft wet brush
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = createNoiseBuffer(ctx, 0.11);
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = "bandpass";
    nFilter.frequency.setValueAtTime(1250, start);
    nFilter.Q.setValueAtTime(1.4, start);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, start);
    nGain.gain.linearRampToValueAtTime(0.26, start + 0.04);
    nGain.gain.exponentialRampToValueAtTime(0.001, start + 0.11);

    noiseSrc.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(master);
    noiseSrc.start(start);
    noiseSrc.stop(start + 0.12);
  });

  // Content happy puppy sigh at the end
  const sighStart = now + 1.85;
  const sigh = ctx.createOscillator();
  const sighGain = ctx.createGain();
  sigh.type = "sine";
  sigh.frequency.setValueAtTime(480, sighStart);
  sigh.frequency.exponentialRampToValueAtTime(340, sighStart + 0.35);
  sighGain.gain.setValueAtTime(0.001, sighStart);
  sighGain.gain.linearRampToValueAtTime(0.32, sighStart + 0.06);
  sighGain.gain.exponentialRampToValueAtTime(0.001, sighStart + 0.36);

  sigh.connect(sighGain);
  sighGain.connect(master);
  sigh.start(sighStart);
  sigh.stop(sighStart + 0.38);
}

function playScratchSound(ctx: AudioContext, master: GainNode, now: number) {
  // 2 rapid bursts of hind-leg fur scratching over ~2.1s
  const bursts = [0.05, 1.05];
  bursts.forEach((burstStart) => {
    for (let i = 0; i < 6; i += 1) {
      const start = now + burstStart + i * 0.12;
      const dur = 0.085;
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, dur);

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(i % 2 === 0 ? 1150 : 1450, start);
      filter.Q.setValueAtTime(1.8, start);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, start);
      env.gain.linearRampToValueAtTime(0.45, start + 0.02);
      env.gain.exponentialRampToValueAtTime(0.001, start + dur);

      src.connect(filter);
      filter.connect(env);
      env.connect(master);
      src.start(start);
      src.stop(start + dur + 0.015);
    }
  });

  // Blissful soft puppy groan during scratching
  const humStart = now + 0.3;
  const hum = ctx.createOscillator();
  const humGain = ctx.createGain();
  hum.type = "triangle";
  hum.frequency.setValueAtTime(290, humStart);
  hum.frequency.exponentialRampToValueAtTime(360, humStart + 0.35);
  hum.frequency.exponentialRampToValueAtTime(260, humStart + 0.7);
  humGain.gain.setValueAtTime(0.001, humStart);
  humGain.gain.linearRampToValueAtTime(0.24, humStart + 0.12);
  humGain.gain.exponentialRampToValueAtTime(0.001, humStart + 0.72);

  hum.connect(humGain);
  humGain.connect(master);
  hum.start(humStart);
  hum.stop(humStart + 0.74);
}

function playFartSound(ctx: AudioContext, master: GainNode, now: number) {
  // Hilarious low raspberry wobble fart
  const dur = 0.95;
  const osc = ctx.createOscillator();
  const sub = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const env = ctx.createGain();

  osc.type = "sawtooth";
  sub.type = "square";

  osc.frequency.setValueAtTime(135, now);
  osc.frequency.exponentialRampToValueAtTime(62, now + dur);

  sub.frequency.setValueAtTime(68, now);
  sub.frequency.exponentialRampToValueAtTime(36, now + dur);

  lfo.type = "sine";
  lfo.frequency.setValueAtTime(26, now);
  lfo.frequency.linearRampToValueAtTime(16, now + dur);
  lfoGain.gain.setValueAtTime(0.4, now);

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(420, now);
  filter.frequency.exponentialRampToValueAtTime(220, now + dur);
  filter.Q.setValueAtTime(3.2, now);

  env.gain.setValueAtTime(0.001, now);
  env.gain.linearRampToValueAtTime(0.95, now + 0.04);
  env.gain.setValueAtTime(0.85, now + dur * 0.7);
  env.gain.exponentialRampToValueAtTime(0.001, now + dur);

  const subGain = ctx.createGain();
  subGain.gain.setValueAtTime(0.4, now);

  lfo.connect(lfoGain);
  lfoGain.connect(env.gain);

  osc.connect(filter);
  sub.connect(subGain);
  subGain.connect(filter);
  filter.connect(env);
  env.connect(master);

  osc.start(now);
  sub.start(now);
  lfo.start(now);
  osc.stop(now + dur + 0.02);
  sub.stop(now + dur + 0.02);
  lfo.stop(now + dur + 0.02);

  // Cheeky little squeak end-poot!
  const squeakStart = now + 1.05;
  const squeak = ctx.createOscillator();
  const squeakFilter = ctx.createBiquadFilter();
  const squeakGain = ctx.createGain();
  squeak.type = "sawtooth";
  squeak.frequency.setValueAtTime(210, squeakStart);
  squeak.frequency.exponentialRampToValueAtTime(145, squeakStart + 0.16);
  squeakFilter.type = "lowpass";
  squeakFilter.frequency.setValueAtTime(600, squeakStart);
  squeakGain.gain.setValueAtTime(0.001, squeakStart);
  squeakGain.gain.linearRampToValueAtTime(0.55, squeakStart + 0.015);
  squeakGain.gain.exponentialRampToValueAtTime(0.001, squeakStart + 0.18);

  squeak.connect(squeakFilter);
  squeakFilter.connect(squeakGain);
  squeakGain.connect(master);
  squeak.start(squeakStart);
  squeak.stop(squeakStart + 0.2);
}

function playPoopSound(ctx: AudioContext, master: GainNode, now: number) {
  // 1) Cute tiny straining hum (0.2s - 0.9s)
  const strainStart = now + 0.2;
  const strain = ctx.createOscillator();
  const strainGain = ctx.createGain();
  strain.type = "triangle";
  strain.frequency.setValueAtTime(235, strainStart);
  strain.frequency.linearRampToValueAtTime(290, strainStart + 0.35);
  strain.frequency.linearRampToValueAtTime(230, strainStart + 0.7);
  strainGain.gain.setValueAtTime(0.001, strainStart);
  strainGain.gain.linearRampToValueAtTime(0.32, strainStart + 0.15);
  strainGain.gain.exponentialRampToValueAtTime(0.001, strainStart + 0.72);
  strain.connect(strainGain);
  strainGain.connect(master);
  strain.start(strainStart);
  strain.stop(strainStart + 0.75);

  // 2) Cartoon wet "plop!" at 1.2s
  const plopStart = now + 1.2;
  const plop = ctx.createOscillator();
  const plopGain = ctx.createGain();
  plop.type = "sine";
  plop.frequency.setValueAtTime(150, plopStart);
  plop.frequency.exponentialRampToValueAtTime(520, plopStart + 0.055);
  plop.frequency.exponentialRampToValueAtTime(180, plopStart + 0.12);
  plopGain.gain.setValueAtTime(0.001, plopStart);
  plopGain.gain.linearRampToValueAtTime(0.95, plopStart + 0.015);
  plopGain.gain.exponentialRampToValueAtTime(0.001, plopStart + 0.14);
  plop.connect(plopGain);
  plopGain.connect(master);
  plop.start(plopStart);
  plop.stop(plopStart + 0.16);

  // Soft splash snap
  const splashSrc = ctx.createBufferSource();
  splashSrc.buffer = createNoiseBuffer(ctx, 0.06);
  const splashFilter = ctx.createBiquadFilter();
  splashFilter.type = "bandpass";
  splashFilter.frequency.setValueAtTime(850, plopStart);
  const splashGain = ctx.createGain();
  splashGain.gain.setValueAtTime(0.38, plopStart);
  splashGain.gain.exponentialRampToValueAtTime(0.001, plopStart + 0.06);
  splashSrc.connect(splashFilter);
  splashFilter.connect(splashGain);
  splashGain.connect(master);
  splashSrc.start(plopStart);
  splashSrc.stop(plopStart + 0.07);

  // 3) Cheerful proud relieved double-yip at 2.15s
  playYip(ctx, master, now + 2.15, 540, 820, 410, 0.12);
  playYip(ctx, master, now + 2.33, 600, 900, 460, 0.13);
}

function playBarkSound(ctx: AudioContext, master: GainNode, now: number) {
  playYip(ctx, master, now, 520, 780, 360, 0.13);
  playYip(ctx, master, now + 0.22, 580, 860, 390, 0.14);
  playYip(ctx, master, now + 0.78, 540, 810, 370, 0.13);
  playYip(ctx, master, now + 1.02, 620, 910, 420, 0.15);
}

function playPlaySound(ctx: AudioContext, master: GainNode, now: number) {
  // Playful mini-growl
  const growl = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const growlEnv = ctx.createGain();

  growl.type = "sawtooth";
  growl.frequency.setValueAtTime(145, now);
  lfo.type = "sine";
  lfo.frequency.setValueAtTime(24, now);
  lfoGain.gain.setValueAtTime(0.24, now);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(520, now);

  growlEnv.gain.setValueAtTime(0.001, now);
  growlEnv.gain.linearRampToValueAtTime(0.5, now + 0.04);
  growlEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

  lfo.connect(lfoGain);
  lfoGain.connect(growlEnv.gain);
  growl.connect(filter);
  filter.connect(growlEnv);
  growlEnv.connect(master);

  growl.start(now);
  lfo.start(now);
  growl.stop(now + 0.3);
  lfo.stop(now + 0.3);

  // Cute chomp snap
  const popStart = now + 0.38;
  const pop = ctx.createOscillator();
  const popGain = ctx.createGain();
  pop.type = "sine";
  pop.frequency.setValueAtTime(220, popStart);
  pop.frequency.exponentialRampToValueAtTime(90, popStart + 0.09);
  popGain.gain.setValueAtTime(0.001, popStart);
  popGain.gain.linearRampToValueAtTime(0.85, popStart + 0.01);
  popGain.gain.exponentialRampToValueAtTime(0.001, popStart + 0.1);
  pop.connect(popGain);
  popGain.connect(master);
  pop.start(popStart);
  pop.stop(popStart + 0.11);

  // Joyful 3-note chime + happy chirp
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, idx) => {
    const start = now + 0.62 + idx * 0.16;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.5, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + 0.27);
  });

  playYip(ctx, master, now + 1.25, 620, 940, 440, 0.14);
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
    master.gain.setValueAtTime(0.32, now);
    master.connect(ctx.destination);

    switch (type) {
      case "lick":
        playLickSound(ctx, master, now);
        break;
      case "scratch":
        playScratchSound(ctx, master, now);
        break;
      case "fart":
        playFartSound(ctx, master, now);
        break;
      case "poop":
        playPoopSound(ctx, master, now);
        break;
      case "bark":
        playBarkSound(ctx, master, now);
        break;
      case "play":
        playPlaySound(ctx, master, now);
        break;
    }
    return true;
  } catch {
    return false;
  }
}
