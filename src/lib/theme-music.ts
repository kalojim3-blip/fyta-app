import { isMusicalTheme, MusicalTheme, ProfileAvatarColor } from "./types";

export const THEME_MUSIC_MUTED_KEY = "fyta_theme_music_muted";

export interface ThemeTrackMeta {
  title: string;
  subtitle: string;
  bpm: number;
  stepsPerLoop: number;
}

export const THEME_TRACK_META: Record<MusicalTheme, ThemeTrackMeta> = {
  retro: {
    title: "8-bit Chiptune",
    subtitle: "Χαρούμενη 2D μελωδία (Pokémon / Tetris vibes)",
    bpm: 132,
    stepsPerLoop: 64,
  },
  arcade: {
    title: "Ρετρό Arcade",
    subtitle: "Δυναμικός 80s/90s arcade ρυθμός",
    bpm: 138,
    stepsPerLoop: 64,
  },
  witcher: {
    title: "Gothic Νύχτα",
    subtitle: "Σκοτεινό βαλς βρυκολάκων (Hearts of Stone / Blood & Wine)",
    bpm: 96,
    stepsPerLoop: 96,
  },
};

export interface NoteEvent {
  midi: number;
  durSteps: number;
}

export interface TrackScore {
  bpm: number;
  stepsPerLoop: number;
  lead: ReadonlyArray<NoteEvent | null>;
  harmony: ReadonlyArray<NoteEvent | null>;
  bass: ReadonlyArray<NoteEvent | null>;
  spectral?: ReadonlyArray<NoteEvent | null>;
}

const n = (midi: number, durSteps = 1): NoteEvent => ({ midi, durSteps });
const _ = null;

// ---------------------------------------------------------------------------
// 1. RETRO 8-BIT (132 BPM, 64 όγδοα = 8 μέτρα 4/4, C Major — Pokémon / Tetris)
// ---------------------------------------------------------------------------
const retroLead: ReadonlyArray<NoteEvent | null> = [
  // Bar 1 (C): C5 - E5 - G5 - E5 - A5 (1.5) - G5 - E5
  n(72, 1), n(76, 1), n(79, 1), n(76, 1), n(81, 1.5), _, n(79, 1), n(76, 1),
  // Bar 2 (G): D5 - F5 - G5 (1.5) - B4 - D5 (2) - G5
  n(74, 1), n(77, 1), n(79, 1.5), _, n(71, 1), n(74, 2), _, n(79, 1),
  // Bar 3 (Am -> F): A5 - G5 - F5 - E5 - F5 - A5 - G5 - F5
  n(81, 1), n(79, 1), n(77, 1), n(76, 1), n(77, 1), n(81, 1), n(79, 1), n(77, 1),
  // Bar 4 (G): E5 (1.5) - C5 - D5 (2.5) - G4 - B4
  n(76, 1.5), _, n(72, 1), n(74, 2.5), _, _, n(67, 1), n(71, 1),
  // Bar 5 (F - Tetris-like playful jump): F5 - A5 - C6 - A5 - G5 - E5 - C5 - E5
  n(77, 1), n(81, 1), n(84, 1), n(81, 1), n(79, 1), n(76, 1), n(72, 1), n(76, 1),
  // Bar 6 (C -> Am): G5 - E5 - C5 - D5 - E5 (2.5) - C5
  n(79, 1), n(76, 1), n(72, 1), n(74, 1), n(76, 2.5), _, _, n(72, 1),
  // Bar 7 (Dm -> G): D5 - F5 - A5 - G5 - F5 - E5 - D5 - B4
  n(74, 1), n(77, 1), n(81, 1), n(79, 1), n(77, 1), n(76, 1), n(74, 1), n(71, 1),
  // Bar 8 (C cadence): C5 (2) - G4 - E5 - D5 - C5 (2.5)
  n(72, 2), _, n(67, 1), n(76, 1), n(74, 1), n(72, 2.5), _, _,
];

const retroHarmony: ReadonlyArray<NoteEvent | null> = [
  // C arp
  n(60, 1), n(64, 1), n(67, 1), n(64, 1), n(60, 1), n(64, 1), n(67, 1), n(64, 1),
  // G arp
  n(59, 1), n(62, 1), n(67, 1), n(62, 1), n(59, 1), n(62, 1), n(67, 1), n(62, 1),
  // Am -> F arp
  n(57, 1), n(60, 1), n(64, 1), n(60, 1), n(53, 1), n(57, 1), n(60, 1), n(57, 1),
  // G arp
  n(55, 1), n(59, 1), n(62, 1), n(59, 1), n(55, 1), n(59, 1), n(62, 1), n(67, 1),
  // F -> C arp
  n(53, 1), n(57, 1), n(60, 1), n(57, 1), n(60, 1), n(64, 1), n(67, 1), n(64, 1),
  // C -> Am arp
  n(60, 1), n(64, 1), n(67, 1), n(64, 1), n(57, 1), n(60, 1), n(64, 1), n(60, 1),
  // Dm -> G arp
  n(50, 1), n(53, 1), n(57, 1), n(53, 1), n(55, 1), n(59, 1), n(62, 1), n(59, 1),
  // C cadence arp
  n(60, 1), n(64, 1), n(67, 1), n(64, 1), n(60, 1), n(64, 1), n(67, 1), _,
];

const retroBass: ReadonlyArray<NoteEvent | null> = [
  // C
  n(48, 1.5), _, n(55, 1), _, n(48, 1.5), _, n(55, 1), _,
  // G
  n(43, 1.5), _, n(50, 1), _, n(43, 1.5), _, n(50, 1), _,
  // Am -> F
  n(45, 1.5), _, n(52, 1), _, n(41, 1.5), _, n(48, 1), _,
  // G
  n(43, 1.5), _, n(50, 1), _, n(43, 1.5), _, n(47, 1), _,
  // F -> C
  n(41, 1.5), _, n(48, 1), _, n(48, 1.5), _, n(55, 1), _,
  // C -> Am
  n(48, 1.5), _, n(52, 1), _, n(45, 1.5), _, n(52, 1), _,
  // Dm -> G
  n(50, 1.5), _, n(45, 1), _, n(43, 1.5), _, n(50, 1), _,
  // C
  n(48, 1.5), _, n(55, 1), _, n(48, 2), _, n(43, 1), _,
];

// ---------------------------------------------------------------------------
// 2. NEON ARCADE (138 BPM, 64 όγδοα = 8 μέτρα 4/4, A Minor — Dark 80s/90s Arcade)
// ---------------------------------------------------------------------------
const arcadeLead: ReadonlyArray<NoteEvent | null> = [
  // Bar 1 (Am): A4 - C5 - E5 (hold) - G5 - E5 - C5
  n(69, 1), n(72, 1), n(76, 2), _, n(79, 1), n(76, 1), n(72, 1.5), _,
  // Bar 2 (F): F5 - E5 - D5 - C5 - A4 - C5 - F5 - E5
  n(77, 1), n(76, 1), n(74, 1), n(72, 1), n(69, 1), n(72, 1), n(77, 1), n(76, 1),
  // Bar 3 (C): G5 (hold) - E5 - C5 - E5 - G5 - A5
  n(79, 2), _, n(76, 1), n(72, 1), n(76, 1), n(79, 1.5), _, n(81, 1),
  // Bar 4 (G): G5 - F5 - D5 - B4 - D5 (hold) - G4
  n(79, 1), n(77, 1), n(74, 1), n(71, 1), n(74, 2.5), _, _, n(67, 1),
  // Bar 5 (Dm): D5 - F5 - A5 - G5 - F5 - D5 - F5 - A5
  n(74, 1), n(77, 1), n(81, 1), n(79, 1), n(77, 1), n(74, 1), n(77, 1), n(81, 1),
  // Bar 6 (Am): E5 - C5 - A4 - C5 - E5 (hold) - C5
  n(76, 1), n(72, 1), n(69, 1), n(72, 1), n(76, 2.5), _, _, n(72, 1),
  // Bar 7 (E7): B4 - D5 - E5 - G#5 - E5 - D5 - B4 - G#4
  n(71, 1), n(74, 1), n(76, 1), n(80, 1), n(76, 1), n(74, 1), n(71, 1), n(68, 1),
  // Bar 8 (Am): A4 (hold) - E5 - C5 - A4 (hold)
  n(69, 2.5), _, _, n(76, 1), n(72, 1), n(69, 2.5), _, _,
];

const arcadeHarmony: ReadonlyArray<NoteEvent | null> = [
  n(57, 1), n(60, 1), n(64, 1), n(60, 1), n(57, 1), n(60, 1), n(64, 1), n(60, 1),
  n(53, 1), n(57, 1), n(60, 1), n(57, 1), n(53, 1), n(57, 1), n(60, 1), n(57, 1),
  n(60, 1), n(64, 1), n(67, 1), n(64, 1), n(60, 1), n(64, 1), n(67, 1), n(64, 1),
  n(55, 1), n(59, 1), n(62, 1), n(59, 1), n(55, 1), n(59, 1), n(62, 1), n(59, 1),
  n(50, 1), n(53, 1), n(57, 1), n(53, 1), n(50, 1), n(53, 1), n(57, 1), n(53, 1),
  n(57, 1), n(60, 1), n(64, 1), n(60, 1), n(57, 1), n(60, 1), n(64, 1), n(60, 1),
  n(52, 1), n(56, 1), n(59, 1), n(64, 1), n(59, 1), n(56, 1), n(52, 1), n(56, 1),
  n(57, 1), n(60, 1), n(64, 1), n(60, 1), n(57, 1), n(60, 1), n(64, 1), _,
];

const arcadeBass: ReadonlyArray<NoteEvent | null> = [
  n(33, 1), n(33, 1), n(45, 1), n(33, 1), n(33, 1), n(45, 1), n(40, 1), n(45, 1),
  n(41, 1), n(41, 1), n(53, 1), n(41, 1), n(41, 1), n(53, 1), n(48, 1), n(53, 1),
  n(36, 1), n(36, 1), n(48, 1), n(36, 1), n(36, 1), n(48, 1), n(43, 1), n(48, 1),
  n(43, 1), n(43, 1), n(55, 1), n(43, 1), n(43, 1), n(55, 1), n(47, 1), n(50, 1),
  n(38, 1), n(38, 1), n(50, 1), n(38, 1), n(38, 1), n(50, 1), n(45, 1), n(50, 1),
  n(33, 1), n(33, 1), n(45, 1), n(33, 1), n(33, 1), n(45, 1), n(40, 1), n(45, 1),
  n(40, 1), n(40, 1), n(52, 1), n(40, 1), n(40, 1), n(52, 1), n(44, 1), n(47, 1),
  n(33, 1), n(33, 1), n(45, 1), n(33, 1), n(33, 1), n(45, 1), n(40, 1), _,
];

// ---------------------------------------------------------------------------
// 3. ΝΥΧΤΑ ΤΟΥ ΓΗΤΕΥΤΗ — WITCHER 3 (96 BPM, 96 όγδοα = 16 μέτρα 3/4 Gothic Waltz)
//    Ρε Αρμονική Ελάσσονα (D, E, F, G, A, Bb, C#)
//    Hearts of Stone spooky music box + Blood & Wine vampire organ/strings
// ---------------------------------------------------------------------------
const witcherLead: ReadonlyArray<NoteEvent | null> = [
  // Bar 1 (Dm): D5 - A5 - F5 - E5 - D5 - E5
  n(74, 1), n(81, 1), n(77, 1), n(76, 1), n(74, 1), n(76, 1),
  // Bar 2 (Dm): F5 - A5 - G5 - F5 - E5 - D5
  n(77, 1), n(81, 1), n(79, 1), n(77, 1), n(76, 1), n(74, 1),
  // Bar 3 (Gm): G5 - Bb5 - A5 - G5 - F5 - E5
  n(79, 1), n(82, 1), n(81, 1), n(79, 1), n(77, 1), n(76, 1),
  // Bar 4 (Dm): F5 - D5 - A4 - D5 (hold)
  n(77, 1), n(74, 1), n(69, 1), n(74, 3), _, _,
  // Bar 5 (Bb): Bb5 - A5 - G5 - F5 - E5 - D5
  n(82, 1), n(81, 1), n(79, 1), n(77, 1), n(76, 1), n(74, 1),
  // Bar 6 (A7 - harmonic minor C#): C#5 - E5 - A5 - G5 - E5 - C#5
  n(73, 1), n(76, 1), n(81, 1), n(79, 1), n(76, 1), n(73, 1),
  // Bar 7 (Dm): D5 - F5 - A5 - D6 - A5 - F5
  n(74, 1), n(77, 1), n(81, 1), n(86, 1), n(81, 1), n(77, 1),
  // Bar 8 (A7): E5 - C#5 - A4 - E5 (hold)
  n(76, 1), n(73, 1), n(69, 1), n(76, 2.5), _, _,
  // Bar 9 (Dm): D5 - E5 - F5 - A5 - G5 - F5
  n(74, 1), n(76, 1), n(77, 1), n(81, 1), n(79, 1), n(77, 1),
  // Bar 10 (F): C5 - F5 - A5 - G5 - F5 - E5
  n(72, 1), n(77, 1), n(81, 1), n(79, 1), n(77, 1), n(76, 1),
  // Bar 11 (Gm): G5 - A5 - Bb5 - D6 - Bb5 - G5
  n(79, 1), n(81, 1), n(82, 1), n(86, 1), n(82, 1), n(79, 1),
  // Bar 12 (A7): A5 - G5 - F5 - E5 - C#5 - A4
  n(81, 1), n(79, 1), n(77, 1), n(76, 1), n(73, 1), n(69, 1),
  // Bar 13 (Bb): Bb4 - D5 - F5 - Bb5 - A5 - G5
  n(70, 1), n(74, 1), n(77, 1), n(82, 1), n(81, 1), n(79, 1),
  // Bar 14 (Gm): G5 - Bb5 - A5 - G5 - F5 - E5
  n(79, 1), n(82, 1), n(81, 1), n(79, 1), n(77, 1), n(76, 1),
  // Bar 15 (A7): F5 - E5 - D5 - C#5 - E5 - A5
  n(77, 1), n(76, 1), n(74, 1), n(73, 1), n(76, 1), n(81, 1),
  // Bar 16 (Dm): D5 (long eerie ring) - A4 - D5
  n(74, 4), _, _, _, n(69, 1), n(74, 1),
];

// Low vampire organ / dark cello drone (1 chord sustain per 3/4 bar on beat 1)
const witcherHarmony: ReadonlyArray<NoteEvent | null> = [
  n(50, 5.5), _, _, _, _, _, // Bar 1: Dm
  n(50, 5.5), _, _, _, _, _, // Bar 2: Dm
  n(55, 5.5), _, _, _, _, _, // Bar 3: Gm
  n(50, 5.5), _, _, _, _, _, // Bar 4: Dm
  n(58, 5.5), _, _, _, _, _, // Bar 5: Bb
  n(57, 5.5), _, _, _, _, _, // Bar 6: A7
  n(50, 5.5), _, _, _, _, _, // Bar 7: Dm
  n(57, 5.5), _, _, _, _, _, // Bar 8: A7
  n(50, 5.5), _, _, _, _, _, // Bar 9: Dm
  n(53, 5.5), _, _, _, _, _, // Bar 10: F
  n(55, 5.5), _, _, _, _, _, // Bar 11: Gm
  n(57, 5.5), _, _, _, _, _, // Bar 12: A7
  n(58, 5.5), _, _, _, _, _, // Bar 13: Bb
  n(55, 5.5), _, _, _, _, _, // Bar 14: Gm
  n(57, 5.5), _, _, _, _, _, // Bar 15: A7
  n(50, 5.5), _, _, _, _, _, // Bar 16: Dm
];

// Deep gothic waltz bass (root on 1, fifth on 2 & 3)
const witcherBass: ReadonlyArray<NoteEvent | null> = [
  n(38, 2), _, n(45, 2), _, n(45, 2), _, // Dm
  n(38, 2), _, n(45, 2), _, n(45, 2), _, // Dm
  n(43, 2), _, n(50, 2), _, n(50, 2), _, // Gm
  n(38, 2), _, n(45, 2), _, n(45, 2), _, // Dm
  n(46, 2), _, n(53, 2), _, n(53, 2), _, // Bb
  n(45, 2), _, n(52, 2), _, n(49, 2), _, // A7 (C#)
  n(38, 2), _, n(45, 2), _, n(45, 2), _, // Dm
  n(45, 2), _, n(52, 2), _, n(49, 2), _, // A7
  n(38, 2), _, n(45, 2), _, n(45, 2), _, // Dm
  n(41, 2), _, n(48, 2), _, n(48, 2), _, // F
  n(43, 2), _, n(50, 2), _, n(50, 2), _, // Gm
  n(45, 2), _, n(52, 2), _, n(49, 2), _, // A7
  n(46, 2), _, n(53, 2), _, n(53, 2), _, // Bb
  n(43, 2), _, n(50, 2), _, n(50, 2), _, // Gm
  n(45, 2), _, n(52, 2), _, n(49, 2), _, // A7
  n(38, 2), _, n(45, 2), _, n(38, 2), _, // Dm
];

// Spectral Slavic Violin (bars 9-16 only, mournful counter-melody)
const witcherSpectral: ReadonlyArray<NoteEvent | null> = [
  _, _, _, _, _, _, // Bar 1
  _, _, _, _, _, _, // Bar 2
  _, _, _, _, _, _, // Bar 3
  _, _, _, _, _, _, // Bar 4
  _, _, _, _, _, _, // Bar 5
  _, _, _, _, _, _, // Bar 6
  _, _, _, _, _, _, // Bar 7
  _, _, _, _, _, _, // Bar 8
  n(69, 4), _, _, _, n(70, 2), _, // Bar 9: A4 -> Bb4
  n(69, 4), _, _, _, n(65, 2), _, // Bar 10: A4 -> F4
  n(67, 4), _, _, _, n(70, 2), _, // Bar 11: G4 -> Bb4
  n(69, 3), _, _, n(64, 3), _, _, // Bar 12: A4 -> E4
  n(70, 4), _, _, _, n(69, 2), _, // Bar 13: Bb4 -> A4
  n(67, 4), _, _, _, n(65, 2), _, // Bar 14: G4 -> F4
  n(64, 3), _, _, n(61, 3), _, _, // Bar 15: E4 -> C#4
  n(62, 5.5), _, _, _, _, _,       // Bar 16: D4
];

export const THEME_TRACK_DATA: Record<MusicalTheme, TrackScore> = {
  retro: {
    bpm: 132,
    stepsPerLoop: 64,
    lead: retroLead,
    harmony: retroHarmony,
    bass: retroBass,
  },
  arcade: {
    bpm: 138,
    stepsPerLoop: 64,
    lead: arcadeLead,
    harmony: arcadeHarmony,
    bass: arcadeBass,
  },
  witcher: {
    bpm: 96,
    stepsPerLoop: 96,
    lead: witcherLead,
    harmony: witcherHarmony,
    bass: witcherBass,
    spectral: witcherSpectral,
  },
};

export function isMusicalThemeKey(raw: unknown): raw is MusicalTheme {
  return raw === "retro" || raw === "arcade" || raw === "witcher";
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// ---------------------------------------------------------------------------
// Web Audio Runtime Engine (Singleton, Lookahead Scheduler)
// ---------------------------------------------------------------------------

let musicCtx: AudioContext | null = null;
let masterGainNode: GainNode | null = null;
let noiseBufferCache: AudioBuffer | null = null;

let isPlaying = false;
let activeTheme: MusicalTheme | null = null;
let schedulerTimer: ReturnType<typeof setInterval> | null = null;
let currentStep = 0;
let nextStepTime = 0;
let duckRestoreTimer: ReturnType<typeof setTimeout> | null = null;
let isDucked = false;

// Reusable bus nodes for Witcher Gothic Echo
let witcherBusIn: GainNode | null = null;

function getMasterVolume(theme: MusicalTheme | null): number {
  if (theme === "witcher") return 0.22;
  if (theme === "arcade") return 0.15;
  return 0.16;
}

function ensureAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const AudioCtx = w.AudioContext ?? w.webkitAudioContext;
  if (!AudioCtx) return null;

  if (!musicCtx || musicCtx.state === "closed") {
    musicCtx = new AudioCtx();
    masterGainNode = null;
    witcherBusIn = null;
    noiseBufferCache = null;
  }
  return musicCtx;
}

function ensureMasterBus(ctx: AudioContext, theme: MusicalTheme): GainNode {
  if (!masterGainNode) {
    masterGainNode = ctx.createGain();
    const targetVol = isDucked ? getMasterVolume(theme) * 0.25 : getMasterVolume(theme);
    masterGainNode.gain.setValueAtTime(targetVol, ctx.currentTime);
    masterGainNode.connect(ctx.destination);
  }
  return masterGainNode;
}

function ensureWitcherEchoBus(ctx: AudioContext, master: GainNode): GainNode {
  if (witcherBusIn) return witcherBusIn;

  const dryIn = ctx.createGain();
  dryIn.gain.setValueAtTime(1, ctx.currentTime);
  dryIn.connect(master);

  const delay = ctx.createDelay(1.0);
  delay.delayTime.setValueAtTime(0.42, ctx.currentTime);

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(1700, ctx.currentTime);

  const feedback = ctx.createGain();
  feedback.gain.setValueAtTime(0.3, ctx.currentTime);

  const wetOut = ctx.createGain();
  wetOut.gain.setValueAtTime(0.38, ctx.currentTime);

  dryIn.connect(delay);
  delay.connect(lp);
  lp.connect(feedback);
  feedback.connect(delay);
  lp.connect(wetOut);
  wetOut.connect(master);

  witcherBusIn = dryIn;
  return witcherBusIn;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const length = Math.floor(ctx.sampleRate * 0.25);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBufferCache = buffer;
  return buffer;
}

function scheduleRetroStep(
  ctx: AudioContext,
  master: GainNode,
  step: number,
  time: number,
  stepSec: number
) {
  const score = THEME_TRACK_DATA.retro;
  const lead = score.lead[step];
  if (lead) {
    const dur = Math.max(0.06, lead.durSteps * stepSec * 0.88);
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = "square";
    osc.frequency.setValueAtTime(midiToFreq(lead.midi), time);

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(3400, time);

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.24, time + 0.01);
    env.gain.setValueAtTime(0.19, time + dur * 0.6);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(lp);
    lp.connect(env);
    env.connect(master);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  const harm = score.harmony[step];
  if (harm) {
    const dur = Math.max(0.05, harm.durSteps * stepSec * 0.65);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(midiToFreq(harm.midi), time);

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.075, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(env);
    env.connect(master);
    osc.start(time);
    osc.stop(time + dur + 0.015);
  }

  const bass = score.bass[step];
  if (bass) {
    const dur = Math.max(0.07, bass.durSteps * stepSec * 0.85);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(midiToFreq(bass.midi), time);

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.32, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(env);
    env.connect(master);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  // Light 8-bit hi-hat / snare tick
  if (step % 2 === 1) {
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(step % 4 === 2 ? 3200 : 5800, time);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(step % 4 === 3 ? 0.055 : 0.035, time + 0.004);
    env.gain.exponentialRampToValueAtTime(0.001, time + 0.04);

    src.connect(hp);
    hp.connect(env);
    env.connect(master);
    src.start(time);
    src.stop(time + 0.05);
  }
}

function scheduleArcadeStep(
  ctx: AudioContext,
  master: GainNode,
  step: number,
  time: number,
  stepSec: number
) {
  const score = THEME_TRACK_DATA.arcade;
  const lead = score.lead[step];
  if (lead) {
    const dur = Math.max(0.06, lead.durSteps * stepSec * 0.88);
    const freq = midiToFreq(lead.midi);
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc1.type = "square";
    osc1.frequency.setValueAtTime(freq, time);
    osc2.type = "sawtooth";
    osc2.frequency.setValueAtTime(freq * 1.004, time);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.45, time);

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(2400, time);

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.2, time + 0.01);
    env.gain.setValueAtTime(0.16, time + dur * 0.65);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc1.connect(lp);
    osc2.connect(osc2Gain);
    osc2Gain.connect(lp);
    lp.connect(env);
    env.connect(master);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.02);
    osc2.stop(time + dur + 0.02);
  }

  const harm = score.harmony[step];
  if (harm) {
    const dur = Math.max(0.05, harm.durSteps * stepSec * 0.6);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(midiToFreq(harm.midi), time);

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.065, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(env);
    env.connect(master);
    osc.start(time);
    osc.stop(time + dur + 0.015);
  }

  const bass = score.bass[step];
  if (bass) {
    const dur = Math.max(0.06, bass.durSteps * stepSec * 0.78);
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(midiToFreq(bass.midi), time);

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(650, time);

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.28, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(lp);
    lp.connect(env);
    env.connect(master);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  // Retro kick on beats 1 & 3 (step % 8 === 0 or 4), snare on 2 & 4 (step % 8 === 2 or 6)
  const beatStep = step % 8;
  if (beatStep === 0 || beatStep === 4) {
    const kick = ctx.createOscillator();
    const kEnv = ctx.createGain();
    kick.type = "sine";
    kick.frequency.setValueAtTime(140, time);
    kick.frequency.exponentialRampToValueAtTime(42, time + 0.09);
    kEnv.gain.setValueAtTime(0.001, time);
    kEnv.gain.linearRampToValueAtTime(0.28, time + 0.005);
    kEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.11);

    kick.connect(kEnv);
    kEnv.connect(master);
    kick.start(time);
    kick.stop(time + 0.12);
  } else if (beatStep === 2 || beatStep === 6) {
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1900, time);
    const sEnv = ctx.createGain();
    sEnv.gain.setValueAtTime(0.001, time);
    sEnv.gain.linearRampToValueAtTime(0.11, time + 0.005);
    sEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.085);

    src.connect(bp);
    bp.connect(sEnv);
    sEnv.connect(master);
    src.start(time);
    src.stop(time + 0.095);
  }
}

function scheduleWitcherStep(
  ctx: AudioContext,
  master: GainNode,
  step: number,
  time: number,
  stepSec: number
) {
  const echoBus = ensureWitcherEchoBus(ctx, master);
  const score = THEME_TRACK_DATA.witcher;

  // Voice 1: Haunted Music Box / Spooky Harpsichord (Hearts of Stone feel)
  const lead = score.lead[step];
  if (lead) {
    const freq = midiToFreq(lead.midi);
    const dur = Math.max(0.55, lead.durSteps * stepSec * 1.15);

    const fund = ctx.createOscillator();
    const bell = ctx.createOscillator();
    const bellGain = ctx.createGain();
    const env = ctx.createGain();

    fund.type = "sine";
    fund.frequency.setValueAtTime(freq, time);

    // Subtle metallic music-box overtone (3x harmonic)
    bell.type = "triangle";
    bell.frequency.setValueAtTime(freq * 3, time);
    bellGain.gain.setValueAtTime(0.14, time);
    bellGain.gain.exponentialRampToValueAtTime(0.01, time + Math.min(0.28, dur * 0.45));

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.25, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    fund.connect(env);
    bell.connect(bellGain);
    bellGain.connect(env);
    env.connect(echoBus);

    fund.start(time);
    bell.start(time);
    fund.stop(time + dur + 0.03);
    bell.stop(time + dur + 0.03);
  }

  // Voice 2: Dark Vampire Organ / Cello Drone (Blood and Wine feel)
  const harm = score.harmony[step];
  if (harm) {
    const freq = midiToFreq(harm.midi);
    const dur = harm.durSteps * stepSec;

    const drone1 = ctx.createOscillator();
    const drone2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();

    drone1.type = "sawtooth";
    drone1.frequency.setValueAtTime(freq, time);
    drone2.type = "triangle";
    drone2.frequency.setValueAtTime(freq * 0.5, time);

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(360, time);

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.19, time + 0.25);
    env.gain.setValueAtTime(0.17, time + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    drone1.connect(lp);
    drone2.connect(lp);
    lp.connect(env);
    env.connect(master);

    drone1.start(time);
    drone2.start(time);
    drone1.stop(time + dur + 0.04);
    drone2.stop(time + dur + 0.04);
  }

  // Voice 3: Mournful Spectral Slavic Violin (bars 9-16)
  const spectral = score.spectral?.[step];
  if (spectral) {
    const freq = midiToFreq(spectral.midi);
    const dur = spectral.durSteps * stepSec;

    const violin = ctx.createOscillator();
    const vibrato = ctx.createOscillator();
    const vibGain = ctx.createGain();
    const bp = ctx.createBiquadFilter();
    const env = ctx.createGain();

    violin.type = "triangle";
    violin.frequency.setValueAtTime(freq, time);

    vibrato.type = "sine";
    vibrato.frequency.setValueAtTime(5.2, time);
    vibGain.gain.setValueAtTime(3.2, time);
    vibrato.connect(vibGain);
    vibGain.connect(violin.frequency);

    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1050, time);
    bp.Q.setValueAtTime(1.1, time);

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.18, time + 0.16);
    env.gain.setValueAtTime(0.15, time + dur * 0.75);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    violin.connect(bp);
    bp.connect(env);
    env.connect(echoBus);

    violin.start(time);
    vibrato.start(time);
    violin.stop(time + dur + 0.04);
    vibrato.stop(time + dur + 0.04);
  }

  // Voice 4: Deep Gothic Waltz Bass + Subtle Heartbeat on Bar Beat 1
  const bass = score.bass[step];
  if (bass) {
    const dur = Math.max(0.15, bass.durSteps * stepSec * 0.85);
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(midiToFreq(bass.midi), time);

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(300, time);

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.26, time + 0.025);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(lp);
    lp.connect(env);
    env.connect(master);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  if (step % 6 === 0) {
    const pulse = ctx.createOscillator();
    const pEnv = ctx.createGain();
    pulse.type = "sine";
    pulse.frequency.setValueAtTime(74, time);
    pulse.frequency.exponentialRampToValueAtTime(36, time + 0.12);
    pEnv.gain.setValueAtTime(0.001, time);
    pEnv.gain.linearRampToValueAtTime(0.14, time + 0.01);
    pEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    pulse.connect(pEnv);
    pEnv.connect(master);
    pulse.start(time);
    pulse.stop(time + 0.15);
  }
}

function scheduleTick() {
  if (!isPlaying || !activeTheme || !musicCtx) return;
  if (musicCtx.state !== "running") return;

  const score = THEME_TRACK_DATA[activeTheme];
  const stepSec = 60 / score.bpm / 2; // 1 eighth note
  const master = ensureMasterBus(musicCtx, activeTheme);

  while (nextStepTime < musicCtx.currentTime + 0.16) {
    if (activeTheme === "retro") {
      scheduleRetroStep(musicCtx, master, currentStep, nextStepTime, stepSec);
    } else if (activeTheme === "arcade") {
      scheduleArcadeStep(musicCtx, master, currentStep, nextStepTime, stepSec);
    } else {
      scheduleWitcherStep(musicCtx, master, currentStep, nextStepTime, stepSec);
    }

    currentStep = (currentStep + 1) % score.stepsPerLoop;
    nextStepTime += stepSec;
  }
}

export function startThemeMusic(
  theme: MusicalTheme
): "playing" | "blocked" | "unsupported" {
  const ctx = ensureAudioContext();
  if (!ctx) return "unsupported";

  const themeChanged = activeTheme !== theme;
  activeTheme = theme;

  if (themeChanged) {
    currentStep = 0;
  }

  if (masterGainNode) {
    const targetVol = isDucked
      ? getMasterVolume(theme) * 0.25
      : getMasterVolume(theme);
    masterGainNode.gain.setTargetAtTime(targetVol, ctx.currentTime, 0.05);
  }

  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => undefined);
  }

  if (!schedulerTimer) {
    isPlaying = true;
    nextStepTime = ctx.currentTime + 0.05;
    schedulerTimer = setInterval(scheduleTick, 60);
  } else {
    isPlaying = true;
    if (themeChanged) {
      nextStepTime = ctx.currentTime + 0.05;
    }
  }

  if (ctx.state === "running") {
    scheduleTick();
    return "playing";
  }
  return "blocked";
}

export function stopThemeMusic(): void {
  isPlaying = false;
  activeTheme = null;
  currentStep = 0;
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
  if (masterGainNode && musicCtx && musicCtx.state !== "closed") {
    masterGainNode.gain.setTargetAtTime(0.0001, musicCtx.currentTime, 0.04);
  }
}

export function pauseThemeMusic(): void {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
  isPlaying = false;
  if (musicCtx && musicCtx.state === "running") {
    void musicCtx.suspend().catch(() => undefined);
  }
}

export function resumeThemeMusic(
  theme: MusicalTheme
): "playing" | "blocked" | "unsupported" {
  const ctx = ensureAudioContext();
  if (!ctx) return "unsupported";
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => undefined);
  }
  return startThemeMusic(theme);
}

export function duckThemeMusic(durationMs = 2600): void {
  if (!musicCtx || !masterGainNode || !isPlaying || !activeTheme) return;

  isDucked = true;
  const targetLow = getMasterVolume(activeTheme) * 0.25;
  masterGainNode.gain.setTargetAtTime(targetLow, musicCtx.currentTime, 0.04);

  if (duckRestoreTimer) {
    clearTimeout(duckRestoreTimer);
  }
  duckRestoreTimer = setTimeout(() => {
    isDucked = false;
    if (musicCtx && masterGainNode && isPlaying && activeTheme) {
      masterGainNode.gain.setTargetAtTime(
        getMasterVolume(activeTheme),
        musicCtx.currentTime,
        0.15
      );
    }
  }, durationMs);
}

export function playThemeSelectCue(theme: ProfileAvatarColor): void {
  if (!isMusicalTheme(theme)) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;

  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => undefined);
  }

  try {
    const now = ctx.currentTime + 0.01;
    const cueGain = ctx.createGain();
    cueGain.gain.setValueAtTime(0.18, now);
    cueGain.connect(ctx.destination);

    if (theme === "witcher") {
      // Spooky gothic D5 - F5 - C#5 bell chime
      const notes = [74, 77, 73];
      notes.forEach((midi, idx) => {
        const start = now + idx * 0.14;
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(midiToFreq(midi), start);
        env.gain.setValueAtTime(0.001, start);
        env.gain.linearRampToValueAtTime(0.42, start + 0.01);
        env.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
        osc.connect(env);
        env.connect(cueGain);
        osc.start(start);
        osc.stop(start + 0.58);
      });
    } else {
      // 8-bit coin/powerup chime (B5 -> E6 or A5 -> C6 -> E6)
      const notes = theme === "retro" ? [83, 88] : [81, 84, 88];
      notes.forEach((midi, idx) => {
        const start = now + idx * 0.075;
        const dur = idx === notes.length - 1 ? 0.24 : 0.08;
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const env = ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(midiToFreq(midi), start);
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(3200, start);
        env.gain.setValueAtTime(0.001, start);
        env.gain.linearRampToValueAtTime(0.26, start + 0.008);
        env.gain.exponentialRampToValueAtTime(0.001, start + dur);
        osc.connect(lp);
        lp.connect(env);
        env.connect(cueGain);
        osc.start(start);
        osc.stop(start + dur + 0.02);
      });
    }
  } catch {
    // Αγνοούμε σιωπηλά σε περιβάλλοντα χωρίς Web Audio
  }
}

export function getThemeMusicState(): {
  playing: boolean;
  currentTheme: MusicalTheme | null;
} {
  return {
    playing: isPlaying,
    currentTheme: activeTheme,
  };
}
