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
    title: "Fields of Ard Skellig",
    subtitle: "Ατμοσφαιρική κέλτικη μελωδία στο ύφος του Ard Skellig (Witcher 3)",
    bpm: 76,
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
// 3. WITCHER — FIELDS OF ARD SKELLIG (76 BPM, 96 όγδοα = 16 μέτρα 6/8 Celtic)
//    Λα Αιολική (A, B, C, D, E, F, G)
//    Κέλτικη άρπα, ζεστά έγχορδα, αιθέρια φωνητικά & κέλτικο φλάουτο (Low Whistle)
// ---------------------------------------------------------------------------
const witcherLead: ReadonlyArray<NoteEvent | null> = [
  // Bar 1 (Am): A3 - E4 - A4 - B4 - C5 - E4
  n(57, 2.2), n(64, 2.2), n(69, 2.2), n(71, 2.2), n(72, 2.2), n(64, 2.2),
  // Bar 2 (F): F3 - C4 - F4 - G4 - A4 - C4
  n(53, 2.2), n(60, 2.2), n(65, 2.2), n(67, 2.2), n(69, 2.2), n(60, 2.2),
  // Bar 3 (G): G3 - D4 - G4 - A4 - B4 - D4
  n(55, 2.2), n(62, 2.2), n(67, 2.2), n(69, 2.2), n(71, 2.2), n(62, 2.2),
  // Bar 4 (Am): A3 - E4 - A4 - C5 - B4 - E4
  n(57, 2.2), n(64, 2.2), n(69, 2.2), n(72, 2.2), n(71, 2.2), n(64, 2.2),
  // Bar 5 (Am): A3 - E4 - A4 - B4 - C5 - E4
  n(57, 2.2), n(64, 2.2), n(69, 2.2), n(71, 2.2), n(72, 2.2), n(64, 2.2),
  // Bar 6 (F): F3 - C4 - F4 - G4 - A4 - C4
  n(53, 2.2), n(60, 2.2), n(65, 2.2), n(67, 2.2), n(69, 2.2), n(60, 2.2),
  // Bar 7 (Dm -> G): D4 - A4 - F4 - G3 - D4 - G4
  n(62, 2.2), n(69, 2.2), n(65, 2.2), n(55, 2.2), n(62, 2.2), n(67, 2.2),
  // Bar 8 (Am): A3 - E4 - A4 - C5 - B4 - A4
  n(57, 2.2), n(64, 2.2), n(69, 2.2), n(72, 2.2), n(71, 2.2), n(69, 2.2),
  // Bar 9 (C): C4 - G4 - C5 - G4 - E4 - G4
  n(60, 2.2), n(67, 2.2), n(72, 2.2), n(67, 2.2), n(64, 2.2), n(67, 2.2),
  // Bar 10 (G): G3 - D4 - G4 - D4 - B3 - D4
  n(55, 2.2), n(62, 2.2), n(67, 2.2), n(62, 2.2), n(59, 2.2), n(62, 2.2),
  // Bar 11 (F): F3 - C4 - F4 - C4 - A3 - C4
  n(53, 2.2), n(60, 2.2), n(65, 2.2), n(60, 2.2), n(57, 2.2), n(60, 2.2),
  // Bar 12 (Em): E3 - B3 - E4 - B3 - G3 - B3
  n(52, 2.2), n(59, 2.2), n(64, 2.2), n(59, 2.2), n(55, 2.2), n(59, 2.2),
  // Bar 13 (Am): A3 - E4 - A4 - B4 - C5 - E4
  n(57, 2.2), n(64, 2.2), n(69, 2.2), n(71, 2.2), n(72, 2.2), n(64, 2.2),
  // Bar 14 (F): F3 - C4 - F4 - G4 - A4 - C4
  n(53, 2.2), n(60, 2.2), n(65, 2.2), n(67, 2.2), n(69, 2.2), n(60, 2.2),
  // Bar 15 (G -> Em): G3 - D4 - G4 - E3 - B3 - E4
  n(55, 2.2), n(62, 2.2), n(67, 2.2), n(52, 2.2), n(59, 2.2), n(64, 2.2),
  // Bar 16 (Am): A3 - E4 - A4 - C5 - E5
  n(57, 2.2), n(64, 2.2), n(69, 2.2), n(72, 2.2), n(76, 3.2), _,
];

// Warm Celtic Strings Pad (open-5th sustain per 6/8 bar)
const witcherHarmony: ReadonlyArray<NoteEvent | null> = [
  n(45, 5.8), _, _, _, _, _,          // Bar 1: Am
  n(41, 5.8), _, _, _, _, _,          // Bar 2: F
  n(43, 5.8), _, _, _, _, _,          // Bar 3: G
  n(45, 5.8), _, _, _, _, _,          // Bar 4: Am
  n(45, 5.8), _, _, _, _, _,          // Bar 5: Am
  n(41, 5.8), _, _, _, _, _,          // Bar 6: F
  n(50, 2.9), _, _, n(43, 2.9), _, _, // Bar 7: Dm -> G
  n(45, 5.8), _, _, _, _, _,          // Bar 8: Am
  n(48, 5.8), _, _, _, _, _,          // Bar 9: C
  n(43, 5.8), _, _, _, _, _,          // Bar 10: G
  n(41, 5.8), _, _, _, _, _,          // Bar 11: F
  n(40, 5.8), _, _, _, _, _,          // Bar 12: Em
  n(45, 5.8), _, _, _, _, _,          // Bar 13: Am
  n(41, 5.8), _, _, _, _, _,          // Bar 14: F
  n(43, 2.9), _, _, n(40, 2.9), _, _, // Bar 15: G -> Em
  n(45, 5.8), _, _, _, _, _,          // Bar 16: Am
];

// Deep Cello / Low Harp Bass (beat 1 root, beat 4 fifth in 6/8)
const witcherBass: ReadonlyArray<NoteEvent | null> = [
  n(33, 2.8), _, _, n(40, 2.8), _, _, // Bar 1: Am (A1 -> E2)
  n(29, 2.8), _, _, n(36, 2.8), _, _, // Bar 2: F (F1 -> C2)
  n(31, 2.8), _, _, n(38, 2.8), _, _, // Bar 3: G (G1 -> D2)
  n(33, 2.8), _, _, n(40, 2.8), _, _, // Bar 4: Am
  n(33, 2.8), _, _, n(40, 2.8), _, _, // Bar 5: Am
  n(29, 2.8), _, _, n(36, 2.8), _, _, // Bar 6: F
  n(38, 2.8), _, _, n(31, 2.8), _, _, // Bar 7: Dm -> G
  n(33, 2.8), _, _, n(40, 2.8), _, _, // Bar 8: Am
  n(36, 2.8), _, _, n(43, 2.8), _, _, // Bar 9: C (C2 -> G2)
  n(31, 2.8), _, _, n(38, 2.8), _, _, // Bar 10: G
  n(29, 2.8), _, _, n(36, 2.8), _, _, // Bar 11: F
  n(28, 2.8), _, _, n(35, 2.8), _, _, // Bar 12: Em (E1 -> B1)
  n(33, 2.8), _, _, n(40, 2.8), _, _, // Bar 13: Am
  n(29, 2.8), _, _, n(36, 2.8), _, _, // Bar 14: F
  n(31, 2.8), _, _, n(28, 2.8), _, _, // Bar 15: G -> Em
  n(33, 2.8), _, _, n(40, 2.8), _, _, // Bar 16: Am
];

// Bars 1-8 (steps 0..47): Ethereal Celtic Choir / Vocal Pad
// Bars 9-16 (steps 48..95): Celtic Low Whistle
const witcherSpectral: ReadonlyArray<NoteEvent | null> = [
  // Bar 1-4: Ethereal Choir E5 -> C5 -> B4 -> A4
  n(76, 5.6), _, _, _, _, _,                   // Bar 1: E5
  n(72, 5.6), _, _, _, _, _,                   // Bar 2: C5
  n(71, 5.6), _, _, _, _, _,                   // Bar 3: B4
  n(69, 5.6), _, _, _, _, _,                   // Bar 4: A4
  // Bar 5-8: Melancholic Vocal Phrase
  n(76, 3.8), _, _, _, n(74, 1.9), _,          // Bar 5: E5 (4) -> D5 (2)
  n(72, 3.8), _, _, _, n(69, 1.9), _,          // Bar 6: C5 (4) -> A4 (2)
  n(71, 2.9), _, _, n(67, 2.9), _, _,          // Bar 7: B4 (3) -> G4 (3)
  n(69, 5.5), _, _, _, _, _,                   // Bar 8: A4 (5.5)
  // Bar 9-16: Celtic Low Whistle
  n(79, 2.9), _, _, n(81, 0.95), n(79, 1.9), _,           // Bar 9: G5 (3) -> A5 (1) -> G5 (2)
  n(76, 2.9), _, _, n(74, 2.9), _, _,                     // Bar 10: E5 (3) -> D5 (3)
  n(72, 1.9), _, n(74, 0.95), n(76, 1.9), _, n(72, 0.95), // Bar 11: C5 (2) -> D5 (1) -> E5 (2) -> C5 (1)
  n(71, 5.5), _, _, _, _, _,                              // Bar 12: B4 (5.5)
  n(76, 2.9), _, _, n(79, 0.95), n(76, 1.9), _,           // Bar 13: E5 (3) -> G5 (1) -> E5 (2)
  n(74, 1.9), _, n(72, 1.9), _, n(69, 1.9), _,            // Bar 14: D5 (2) -> C5 (2) -> A4 (2)
  n(71, 2.9), _, _, n(67, 2.9), _, _,                     // Bar 15: B4 (3) -> G4 (3)
  n(69, 5.5), _, _, _, _, _,                              // Bar 16: A4 (5.5)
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
    bpm: 76,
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
  delay.delayTime.setValueAtTime(0.52, ctx.currentTime);

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(1850, ctx.currentTime);

  const feedback = ctx.createGain();
  feedback.gain.setValueAtTime(0.38, ctx.currentTime);

  const wetOut = ctx.createGain();
  wetOut.gain.setValueAtTime(0.48, ctx.currentTime);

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

  // Voice 1: Crystalline Celtic Harp (Ard Skellig rolling arpeggios)
  const lead = score.lead[step];
  if (lead) {
    const freq = midiToFreq(lead.midi);
    const dur = Math.max(1.35, lead.durSteps * stepSec * 1.4);

    const fund = ctx.createOscillator();
    const overtone2 = ctx.createOscillator();
    const overtone3 = ctx.createOscillator();
    const over2Gain = ctx.createGain();
    const over3Gain = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();

    fund.type = "triangle";
    fund.frequency.setValueAtTime(freq, time);

    overtone2.type = "sine";
    overtone2.frequency.setValueAtTime(freq * 2, time);
    overtone2.detune.setValueAtTime(1.2, time);
    over2Gain.gain.setValueAtTime(0.26, time);

    overtone3.type = "sine";
    overtone3.frequency.setValueAtTime(freq * 3, time);
    over3Gain.gain.setValueAtTime(0.08, time);

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(3200, time);
    lp.frequency.exponentialRampToValueAtTime(900, time + Math.min(0.65, dur));

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.24, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    fund.connect(lp);
    overtone2.connect(over2Gain);
    overtone3.connect(over3Gain);
    over2Gain.connect(lp);
    over3Gain.connect(lp);
    lp.connect(env);
    env.connect(echoBus);

    fund.start(time);
    overtone2.start(time);
    overtone3.start(time);
    fund.stop(time + dur + 0.04);
    overtone2.stop(time + dur + 0.04);
    overtone3.stop(time + dur + 0.04);
  }

  // Voice 2: Warm Celtic Strings Pad (Open-5th)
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
    fifthGain.gain.setValueAtTime(0.5, time);

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(520, time);

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.15, time + 0.55);
    env.gain.setValueAtTime(0.13, time + dur * 0.72);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    droneRoot.connect(lp);
    droneFifth.connect(fifthGain);
    fifthGain.connect(lp);
    lp.connect(env);
    env.connect(master);

    droneRoot.start(time);
    droneFifth.start(time);
    droneRoot.stop(time + dur + 0.05);
    droneFifth.stop(time + dur + 0.05);
  }

  // Voice 3: Bars 1-8 Ethereal Choir / Vocal Pad · Bars 9-16 Celtic Low Whistle
  const spectral = score.spectral?.[step];
  if (spectral) {
    const freq = midiToFreq(spectral.midi);
    const dur = spectral.durSteps * stepSec;

    if (step < 48) {
      // Ethereal Celtic Choir / Vocal Pad (dual formant bandpass)
      const voiceA = ctx.createOscillator();
      const voiceB = ctx.createOscillator();
      const vibrato = ctx.createOscillator();
      const vibGain = ctx.createGain();
      const formant1 = ctx.createBiquadFilter();
      const formant2 = ctx.createBiquadFilter();
      const f1Gain = ctx.createGain();
      const f2Gain = ctx.createGain();
      const env = ctx.createGain();

      voiceA.type = "triangle";
      voiceA.frequency.setValueAtTime(freq, time);
      voiceB.type = "sine";
      voiceB.frequency.setValueAtTime(freq, time);
      voiceB.detune.setValueAtTime(4.5, time);

      vibrato.type = "sine";
      vibrato.frequency.setValueAtTime(4.6, time);
      vibGain.gain.setValueAtTime(2.8, time);
      vibrato.connect(vibGain);
      vibGain.connect(voiceA.frequency);
      vibGain.connect(voiceB.frequency);

      formant1.type = "bandpass";
      formant1.frequency.setValueAtTime(650, time);
      formant1.Q.setValueAtTime(2.2, time);
      f1Gain.gain.setValueAtTime(0.7, time);

      formant2.type = "bandpass";
      formant2.frequency.setValueAtTime(1180, time);
      formant2.Q.setValueAtTime(2.6, time);
      f2Gain.gain.setValueAtTime(0.42, time);

      env.gain.setValueAtTime(0.001, time);
      env.gain.linearRampToValueAtTime(0.19, time + 0.32);
      env.gain.setValueAtTime(0.16, time + dur * 0.72);
      env.gain.exponentialRampToValueAtTime(0.001, time + dur);

      voiceA.connect(formant1);
      voiceB.connect(formant1);
      voiceA.connect(formant2);
      voiceB.connect(formant2);
      formant1.connect(f1Gain);
      formant2.connect(f2Gain);
      f1Gain.connect(env);
      f2Gain.connect(env);
      env.connect(echoBus);

      voiceA.start(time);
      voiceB.start(time);
      vibrato.start(time);
      voiceA.stop(time + dur + 0.05);
      voiceB.stop(time + dur + 0.05);
      vibrato.stop(time + dur + 0.05);
    } else {
      // Celtic Low Whistle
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
      harmGain.gain.setValueAtTime(0.14, time);

      vibrato.type = "sine";
      vibrato.frequency.setValueAtTime(5.0, time);
      vibGain.gain.setValueAtTime(2.9, time);
      vibrato.connect(vibGain);
      vibGain.connect(flute.frequency);

      lp.type = "lowpass";
      lp.frequency.setValueAtTime(2100, time);

      env.gain.setValueAtTime(0.001, time);
      env.gain.linearRampToValueAtTime(0.18, time + 0.12);
      env.gain.setValueAtTime(0.15, time + dur * 0.72);
      env.gain.exponentialRampToValueAtTime(0.001, time + dur);

      flute.connect(lp);
      harmonic.connect(harmGain);
      harmGain.connect(lp);
      lp.connect(env);
      env.connect(echoBus);

      const breathSrc = ctx.createBufferSource();
      breathSrc.buffer = getNoiseBuffer(ctx);
      const breathBp = ctx.createBiquadFilter();
      breathBp.type = "bandpass";
      breathBp.frequency.setValueAtTime(1650, time);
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
    }
  }

  // Voice 4: Deep Cello/Harp Bass + Soft Bodhrán Drum (Bars 9-15)
  const bass = score.bass[step];
  if (bass) {
    const dur = Math.max(0.25, bass.durSteps * stepSec * 0.9);
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(midiToFreq(bass.midi), time);

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(320, time);

    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.24, time + 0.025);
    env.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(lp);
    lp.connect(env);
    env.connect(master);
    osc.start(time);
    osc.stop(time + dur + 0.04);
  }

  if (step >= 48 && step < 90 && step % 6 === 0) {
    const drum = ctx.createOscillator();
    const dEnv = ctx.createGain();
    drum.type = "sine";
    drum.frequency.setValueAtTime(84, time);
    drum.frequency.exponentialRampToValueAtTime(44, time + 0.18);
    dEnv.gain.setValueAtTime(0.001, time);
    dEnv.gain.linearRampToValueAtTime(0.09, time + 0.02);
    dEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    drum.connect(dEnv);
    dEnv.connect(master);
    drum.start(time);
    drum.stop(time + 0.24);
  }
}

function needsAudioResume(ctx: AudioContext): boolean {
  const state = ctx.state as string;
  return state === "suspended" || state === "interrupted";
}

const audioRunningListeners = new Set<() => void>();

export function onThemeAudioRunning(listener: () => void): () => void {
  audioRunningListeners.add(listener);
  return () => {
    audioRunningListeners.delete(listener);
  };
}

function notifyAudioRunning(): void {
  if (!musicCtx || musicCtx.state !== "running") return;
  if (isPlaying) {
    if (nextStepTime < musicCtx.currentTime - 0.1) {
      nextStepTime = musicCtx.currentTime + 0.05;
    }
    scheduleTick();
  }
  for (const listener of audioRunningListeners) {
    listener();
  }
}

function ensureAudioContextWithStateListener(): AudioContext | null {
  const ctx = ensureAudioContext();
  if (ctx && !ctx.onstatechange) {
    ctx.onstatechange = () => {
      if (ctx.state === "running") {
        notifyAudioRunning();
      }
    };
  }
  return ctx;
}

function scheduleTick() {
  if (!isPlaying || !activeTheme || !musicCtx) return;
  if (musicCtx.state !== "running") return;

  const score = THEME_TRACK_DATA[activeTheme];
  const stepSec = 60 / score.bpm / 2; // 1 eighth note
  const master = ensureMasterBus(musicCtx, activeTheme);

  if (nextStepTime < musicCtx.currentTime - 0.5) {
    nextStepTime = musicCtx.currentTime + 0.05;
  }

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
  const ctx = ensureAudioContextWithStateListener();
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

  if (needsAudioResume(ctx)) {
    void ctx
      .resume()
      .then(() => {
        notifyAudioRunning();
      })
      .catch(() => undefined);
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
  const ctx = ensureAudioContextWithStateListener();
  if (!ctx) return "unsupported";
  if (needsAudioResume(ctx)) {
    void ctx
      .resume()
      .then(() => {
        notifyAudioRunning();
      })
      .catch(() => undefined);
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
  const ctx = ensureAudioContextWithStateListener();
  if (!ctx) return;

  const triggerCue = () => {
    try {
      const now = ctx.currentTime + 0.01;
      const cueGain = ctx.createGain();
      cueGain.gain.setValueAtTime(0.18, now);
      cueGain.connect(ctx.destination);

      if (theme === "witcher") {
        // Ard Skellig Celtic harp arpeggio in A Aeolian (A3 -> E4 -> A4 -> B4 -> C5 -> E5)
        const notes = [57, 64, 69, 71, 72, 76];
        notes.forEach((midi, idx) => {
          const start = now + idx * 0.105;
          const osc = ctx.createOscillator();
          const lp = ctx.createBiquadFilter();
          const env = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(midiToFreq(midi), start);
          lp.type = "lowpass";
          lp.frequency.setValueAtTime(2800, start);
          lp.frequency.exponentialRampToValueAtTime(800, start + 0.55);
          env.gain.setValueAtTime(0.001, start);
          env.gain.linearRampToValueAtTime(0.34, start + 0.012);
          env.gain.exponentialRampToValueAtTime(0.001, start + 0.72);
          osc.connect(lp);
          lp.connect(env);
          env.connect(cueGain);
          osc.start(start);
          osc.stop(start + 0.75);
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
  };

  if (needsAudioResume(ctx)) {
    void ctx
      .resume()
      .then(() => {
        notifyAudioRunning();
        triggerCue();
      })
      .catch(() => undefined);
    return;
  }

  triggerCue();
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
