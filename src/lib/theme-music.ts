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
    title: "Μουσική Velen",
    subtitle: "Μελαγχολική σλαβική folk μελωδία στο ύφος του Velen (Witcher 3)",
    bpm: 78,
    stepsPerLoop: 128,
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
// 3. WITCHER — VELEN (78 BPM, 128 όγδοα = 16 μέτρα 4/4 Slavic Folk Lament)
//    Ρε Αιολική / Δωρική (D, E, F, G, A, Bb, C)
//    Μελαγχολικό λαούτο, hurdy-gurdy drone, ξύλινο φλάουτο & σλαβικό βιολί
// ---------------------------------------------------------------------------
const witcherLead: ReadonlyArray<NoteEvent | null> = [
  // Bar 1 (Dm)
  n(62, 1), n(69, 1), n(77, 1), n(76, 1), n(74, 1), n(69, 1), n(65, 1), n(69, 1),
  // Bar 2 (C)
  n(60, 1), n(67, 1), n(76, 1), n(74, 1), n(72, 1), n(67, 1), n(64, 1), n(67, 1),
  // Bar 3 (Bb)
  n(58, 1), n(65, 1), n(74, 1), n(72, 1), n(70, 1), n(65, 1), n(62, 1), n(65, 1),
  // Bar 4 (Am)
  n(57, 1), n(64, 1), n(72, 1), n(74, 1), n(76, 1), n(72, 1), n(69, 1), n(64, 1),
  // Bar 5 (Dm)
  n(62, 1), n(69, 1), n(74, 1), n(77, 1), n(81, 1), n(77, 1), n(74, 1), n(69, 1),
  // Bar 6 (F)
  n(65, 1), n(72, 1), n(77, 1), n(76, 1), n(74, 1), n(72, 1), n(69, 1), n(65, 1),
  // Bar 7 (C)
  n(60, 1), n(67, 1), n(72, 1), n(74, 1), n(76, 1), n(74, 1), n(72, 1), n(67, 1),
  // Bar 8 (Dm)
  n(62, 1), n(69, 1), n(74, 2), _, n(69, 1), n(74, 1), n(69, 1), _,
  // Bar 9 (Dm)
  n(62, 1), n(69, 1), n(74, 1), n(77, 1), n(76, 1), n(74, 1), n(69, 1), n(65, 1),
  // Bar 10 (Bb)
  n(58, 1), n(65, 1), n(70, 1), n(74, 1), n(72, 1), n(70, 1), n(65, 1), n(62, 1),
  // Bar 11 (C)
  n(60, 1), n(67, 1), n(72, 1), n(76, 1), n(74, 1), n(72, 1), n(67, 1), n(64, 1),
  // Bar 12 (Dm)
  n(62, 1), n(69, 1), n(74, 1), n(77, 1), n(74, 2), _, n(69, 1), n(65, 1),
  // Bar 13 (Gm)
  n(67, 1), n(74, 1), n(79, 1), n(77, 1), n(74, 1), n(70, 1), n(67, 1), n(70, 1),
  // Bar 14 (F)
  n(65, 1), n(72, 1), n(77, 1), n(76, 1), n(74, 1), n(72, 1), n(69, 1), n(65, 1),
  // Bar 15 (C)
  n(60, 1), n(67, 1), n(72, 1), n(74, 1), n(76, 1), n(74, 1), n(72, 1), n(67, 1),
  // Bar 16 (Dm)
  n(62, 1), n(69, 1), n(74, 3), _, _, n(69, 1), n(62, 2), _,
];

// Hurdy-gurdy / warm bowed cello open-5th drone (1 chord sustain per bar)
const witcherHarmony: ReadonlyArray<NoteEvent | null> = [
  n(50, 7.8), _, _, _, _, _, _, _, // Bar 1: Dm
  n(48, 7.8), _, _, _, _, _, _, _, // Bar 2: C
  n(46, 7.8), _, _, _, _, _, _, _, // Bar 3: Bb
  n(45, 7.8), _, _, _, _, _, _, _, // Bar 4: Am
  n(50, 7.8), _, _, _, _, _, _, _, // Bar 5: Dm
  n(53, 7.8), _, _, _, _, _, _, _, // Bar 6: F
  n(48, 7.8), _, _, _, _, _, _, _, // Bar 7: C
  n(50, 7.8), _, _, _, _, _, _, _, // Bar 8: Dm
  n(50, 7.8), _, _, _, _, _, _, _, // Bar 9: Dm
  n(46, 7.8), _, _, _, _, _, _, _, // Bar 10: Bb
  n(48, 7.8), _, _, _, _, _, _, _, // Bar 11: C
  n(50, 7.8), _, _, _, _, _, _, _, // Bar 12: Dm
  n(43, 7.8), _, _, _, _, _, _, _, // Bar 13: Gm
  n(53, 7.8), _, _, _, _, _, _, _, // Bar 14: F
  n(48, 7.8), _, _, _, _, _, _, _, // Bar 15: C
  n(50, 7.8), _, _, _, _, _, _, _, // Bar 16: Dm
];

// Warm acoustic folk bass lute (root on beat 1, fifth on beat 3)
const witcherBass: ReadonlyArray<NoteEvent | null> = [
  n(38, 3.5), _, _, _, n(45, 3.5), _, _, _, // Dm
  n(36, 3.5), _, _, _, n(43, 3.5), _, _, _, // C
  n(34, 3.5), _, _, _, n(41, 3.5), _, _, _, // Bb
  n(33, 3.5), _, _, _, n(40, 3.5), _, _, _, // Am
  n(38, 3.5), _, _, _, n(45, 3.5), _, _, _, // Dm
  n(41, 3.5), _, _, _, n(48, 3.5), _, _, _, // F
  n(36, 3.5), _, _, _, n(43, 3.5), _, _, _, // C
  n(38, 3.5), _, _, _, n(45, 3.5), _, _, _, // Dm
  n(38, 3.5), _, _, _, n(45, 3.5), _, _, _, // Dm
  n(34, 3.5), _, _, _, n(41, 3.5), _, _, _, // Bb
  n(36, 3.5), _, _, _, n(43, 3.5), _, _, _, // C
  n(38, 3.5), _, _, _, n(45, 3.5), _, _, _, // Dm
  n(43, 3.5), _, _, _, n(50, 3.5), _, _, _, // Gm
  n(41, 3.5), _, _, _, n(48, 3.5), _, _, _, // F
  n(36, 3.5), _, _, _, n(43, 3.5), _, _, _, // C
  n(38, 3.5), _, _, _, n(45, 3.5), _, _, _, // Dm
];

// Bars 1-8: Airy wooden folk flute echoes · Bars 9-16: Mournful Slavic fiddle lament
const witcherSpectral: ReadonlyArray<NoteEvent | null> = [
  _, _, _, _, _, _, _, _,                       // Bar 1
  _, _, _, _, _, _, _, _,                       // Bar 2
  n(74, 6), _, _, _, _, _, n(72, 2), _,         // Bar 3: Flute D5 -> C5
  n(69, 7), _, _, _, _, _, _, _,                // Bar 4: Flute A4
  _, _, _, _, _, _, _, _,                       // Bar 5
  _, _, _, _, _, _, _, _,                       // Bar 6
  n(79, 4), _, _, _, n(76, 4), _, _, _,         // Bar 7: Flute G5 -> E5
  n(74, 7), _, _, _, _, _, _, _,                // Bar 8: Flute D5
  n(81, 3), _, _, n(82, 1), n(81, 2), _, n(79, 2), _, // Bar 9: Fiddle A5-Bb5-A5-G5
  n(77, 3), _, _, n(79, 1), n(77, 2), _, n(74, 2), _, // Bar 10: Fiddle F5-G5-F5-D5
  n(76, 3), _, _, n(77, 1), n(79, 2), _, n(76, 2), _, // Bar 11: Fiddle E5-F5-G5-E5
  n(74, 5), _, _, _, _, n(69, 3), _, _,               // Bar 12: Fiddle D5 -> A4
  n(82, 3), _, _, n(84, 1), n(82, 2), _, n(81, 2), _, // Bar 13: Fiddle Bb5-C6-Bb5-A5
  n(81, 3), _, _, n(79, 1), n(77, 2), _, n(76, 2), _, // Bar 14: Fiddle A5-G5-F5-E5
  n(79, 3), _, _, n(77, 1), n(76, 2), _, n(72, 2), _, // Bar 15: Fiddle G5-F5-E5-C5
  n(74, 7), _, _, _, _, _, _, _,                      // Bar 16: Fiddle D5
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
    bpm: 78,
    stepsPerLoop: 128,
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
  delay.delayTime.setValueAtTime(0.46, ctx.currentTime);

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(1450, ctx.currentTime);

  const feedback = ctx.createGain();
  feedback.gain.setValueAtTime(0.33, ctx.currentTime);

  const wetOut = ctx.createGain();
  wetOut.gain.setValueAtTime(0.42, ctx.currentTime);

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

  // Voice 1: Plucked Medieval Lute / Slavic Gusli (Velen acoustic feel)
  const lead = score.lead[step];
  if (lead) {
    const freq = midiToFreq(lead.midi);
    const dur = Math.max(0.48, lead.durSteps * stepSec * 1.15);

    const fund = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const overGain = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();

    fund.type = "triangle";
    fund.frequency.setValueAtTime(freq, time);

    overtone.type = "sine";
    overtone.frequency.setValueAtTime(freq * 2, time);
    overtone.detune.setValueAtTime(1.5, time);
    overGain.gain.setValueAtTime(0.22, time);

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(2400, time);
    lp.frequency.exponentialRampToValueAtTime(680, time + Math.min(0.42, dur));

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.26, time + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    fund.connect(lp);
    overtone.connect(overGain);
    overGain.connect(lp);
    lp.connect(env);
    env.connect(echoBus);

    fund.start(time);
    overtone.start(time);
    fund.stop(time + dur + 0.03);
    overtone.stop(time + dur + 0.03);
  }

  // Voice 2: Hurdy-Gurdy / Warm Bowed Cello Open-5th Drone
  const harm = score.harmony[step];
  if (harm) {
    const freq = midiToFreq(harm.midi);
    const dur = harm.durSteps * stepSec;

    const droneRoot = ctx.createOscillator();
    const droneFifth = ctx.createOscillator();
    const fifthGain = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();

    droneRoot.type = "sawtooth";
    droneRoot.frequency.setValueAtTime(freq, time);
    droneFifth.type = "triangle";
    droneFifth.frequency.setValueAtTime(freq * 1.5, time);
    fifthGain.gain.setValueAtTime(0.45, time);

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(400, time);

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.16, time + 0.38);
    env.gain.setValueAtTime(0.14, time + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    droneRoot.connect(lp);
    droneFifth.connect(fifthGain);
    fifthGain.connect(lp);
    lp.connect(env);
    env.connect(master);

    droneRoot.start(time);
    droneFifth.start(time);
    droneRoot.stop(time + dur + 0.04);
    droneFifth.stop(time + dur + 0.04);
  }

  // Voice 3: Bars 1-8 Airy Wooden Folk Flute · Bars 9-16 Bowed Slavic Fiddle
  const spectral = score.spectral?.[step];
  if (spectral) {
    const freq = midiToFreq(spectral.midi);
    const dur = spectral.durSteps * stepSec;

    if (step < 64) {
      // Wooden Folk Flute
      const flute = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const harmGain = ctx.createGain();
      const vibrato = ctx.createOscillator();
      const vibGain = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      const env = ctx.createGain();

      flute.type = "sine";
      flute.frequency.setValueAtTime(freq, time);
      harmonic.type = "sine";
      harmonic.frequency.setValueAtTime(freq * 2, time);
      harmGain.gain.setValueAtTime(0.12, time);

      vibrato.type = "sine";
      vibrato.frequency.setValueAtTime(4.8, time);
      vibGain.gain.setValueAtTime(2.6, time);
      vibrato.connect(vibGain);
      vibGain.connect(flute.frequency);

      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1900, time);

      env.gain.setValueAtTime(0.001, time);
      env.gain.linearRampToValueAtTime(0.16, time + 0.14);
      env.gain.setValueAtTime(0.13, time + dur * 0.72);
      env.gain.exponentialRampToValueAtTime(0.001, time + dur);

      flute.connect(lp);
      harmonic.connect(harmGain);
      harmGain.connect(lp);
      lp.connect(env);
      env.connect(echoBus);

      // Subtle breath noise on flute attack
      const breathSrc = ctx.createBufferSource();
      breathSrc.buffer = getNoiseBuffer(ctx);
      const breathBp = ctx.createBiquadFilter();
      breathBp.type = "bandpass";
      breathBp.frequency.setValueAtTime(1600, time);
      breathBp.Q.setValueAtTime(1.4, time);
      const breathEnv = ctx.createGain();
      breathEnv.gain.setValueAtTime(0.001, time);
      breathEnv.gain.linearRampToValueAtTime(0.025, time + 0.03);
      breathEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
      breathSrc.connect(breathBp);
      breathBp.connect(breathEnv);
      breathEnv.connect(echoBus);
      breathSrc.start(time);
      breathSrc.stop(time + 0.16);

      flute.start(time);
      harmonic.start(time);
      vibrato.start(time);
      flute.stop(time + dur + 0.04);
      harmonic.stop(time + dur + 0.04);
      vibrato.stop(time + dur + 0.04);
    } else {
      // Mournful Bowed Slavic Fiddle
      const fiddleSaw = ctx.createOscillator();
      const fiddleTri = ctx.createOscillator();
      const triGain = ctx.createGain();
      const vibrato = ctx.createOscillator();
      const vibGain = ctx.createGain();
      const bp = ctx.createBiquadFilter();
      const env = ctx.createGain();

      fiddleSaw.type = "sawtooth";
      fiddleSaw.frequency.setValueAtTime(freq, time);
      fiddleTri.type = "triangle";
      fiddleTri.frequency.setValueAtTime(freq, time);
      triGain.gain.setValueAtTime(0.55, time);

      vibrato.type = "sine";
      vibrato.frequency.setValueAtTime(5.4, time);
      vibGain.gain.setValueAtTime(3.6, time);
      vibrato.connect(vibGain);
      vibGain.connect(fiddleSaw.frequency);
      vibGain.connect(fiddleTri.frequency);

      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1050, time);
      bp.Q.setValueAtTime(1.2, time);

      env.gain.setValueAtTime(0.001, time);
      env.gain.linearRampToValueAtTime(0.18, time + 0.18);
      env.gain.setValueAtTime(0.15, time + dur * 0.75);
      env.gain.exponentialRampToValueAtTime(0.001, time + dur);

      fiddleSaw.connect(bp);
      fiddleTri.connect(triGain);
      triGain.connect(bp);
      bp.connect(env);
      env.connect(echoBus);

      fiddleSaw.start(time);
      fiddleTri.start(time);
      vibrato.start(time);
      fiddleSaw.stop(time + dur + 0.04);
      fiddleTri.stop(time + dur + 0.04);
      vibrato.stop(time + dur + 0.04);
    }
  }

  // Voice 4: Folk Bass Lute + Distant Frame Drum (Bars 9-16)
  const bass = score.bass[step];
  if (bass) {
    const dur = Math.max(0.2, bass.durSteps * stepSec * 0.85);
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(midiToFreq(bass.midi), time);

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(300, time);

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.24, time + 0.02);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(lp);
    lp.connect(env);
    env.connect(master);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  if (step >= 64 && step % 8 === 0) {
    const drum = ctx.createOscillator();
    const dEnv = ctx.createGain();
    drum.type = "sine";
    drum.frequency.setValueAtTime(88, time);
    drum.frequency.exponentialRampToValueAtTime(46, time + 0.16);
    dEnv.gain.setValueAtTime(0.001, time);
    dEnv.gain.linearRampToValueAtTime(0.11, time + 0.015);
    dEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.2);

    drum.connect(dEnv);
    dEnv.connect(master);
    drum.start(time);
    drum.stop(time + 0.22);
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
      // Velen modal lute arpeggio (D4 -> A4 -> D5 -> F5 -> E5)
      const notes = [62, 69, 74, 77, 76];
      notes.forEach((midi, idx) => {
        const start = now + idx * 0.11;
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const env = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(midiToFreq(midi), start);
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(2200, start);
        lp.frequency.exponentialRampToValueAtTime(700, start + 0.42);
        env.gain.setValueAtTime(0.001, start);
        env.gain.linearRampToValueAtTime(0.36, start + 0.01);
        env.gain.exponentialRampToValueAtTime(0.001, start + 0.52);
        osc.connect(lp);
        lp.connect(env);
        env.connect(cueGain);
        osc.start(start);
        osc.stop(start + 0.55);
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
