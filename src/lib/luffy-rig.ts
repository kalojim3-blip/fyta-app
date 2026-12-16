import type { LuffyState } from "./luffy-brain";

export const RIG_W = 320;
export const RIG_H = 426;

export type LuffyRigMode = "side" | "sit" | "lick" | "scratch" | "squat";

export interface LuffyRigPartMeta {
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
  pivotX: number;
  pivotY: number;
}

export const LUFFY_RIG_PARTS = {
  "side-tail": {
    src: "/luffy/rig/side-tail.webp",
    x: 37,
    y: 179,
    w: 64,
    h: 89,
    pivotX: 73.6,
    pivotY: 234.3,
  },
  "side-hind-far": {
    src: "/luffy/rig/side-hind-far.webp",
    x: 23,
    y: 244,
    w: 77,
    h: 119,
    pivotX: 57.6,
    pivotY: 276.9,
  },
  "side-hind-near": {
    src: "/luffy/rig/side-hind-near.webp",
    x: 54,
    y: 244,
    w: 116,
    h: 127,
    pivotX: 99.2,
    pivotY: 281.16,
  },
  "side-front-far": {
    src: "/luffy/rig/side-front-far.webp",
    x: 117,
    y: 261,
    w: 102,
    h: 108,
    pivotX: 163.2,
    pivotY: 293.94,
  },
  "side-front-near": {
    src: "/luffy/rig/side-front-near.webp",
    x: 149,
    y: 231,
    w: 98,
    h: 119,
    pivotX: 188.8,
    pivotY: 272.64,
  },
  "side-torso": {
    src: "/luffy/rig/side-torso.webp",
    x: 38,
    y: 170,
    w: 200,
    h: 132,
    pivotX: 134.4,
    pivotY: 255.6,
  },
  "side-head": {
    src: "/luffy/rig/side-head.webp",
    x: 113,
    y: 66,
    w: 173,
    h: 190,
    pivotX: 188.8,
    pivotY: 200.22,
  },
  "side-ear-l": {
    src: "/luffy/rig/side-ear-l.webp",
    x: 110,
    y: 104,
    w: 62,
    h: 85,
    pivotX: 147.2,
    pivotY: 127.8,
  },
  "side-ear-r": {
    src: "/luffy/rig/side-ear-r.webp",
    x: 221,
    y: 80,
    w: 78,
    h: 85,
    pivotX: 246.4,
    pivotY: 115.02,
  },
  "sit-tail": {
    src: "/luffy/rig/sit-tail.webp",
    x: 16,
    y: 208,
    w: 64,
    h: 89,
    pivotX: 54.4,
    pivotY: 259.86,
  },
  "sit-body": {
    src: "/luffy/rig/sit-body.webp",
    x: 41,
    y: 168,
    w: 224,
    h: 228,
    pivotX: 160.0,
    pivotY: 315.24,
  },
  "sit-head-main": {
    src: "/luffy/rig/sit-head-main.webp",
    x: 45,
    y: 51,
    w: 250,
    h: 219,
    pivotX: 166.4,
    pivotY: 200.22,
  },
  "sit-head-perked": {
    src: "/luffy/rig/sit-head-perked.webp",
    x: 45,
    y: 51,
    w: 241,
    h: 219,
    pivotX: 166.4,
    pivotY: 200.22,
  },
  "sit-head-squint": {
    src: "/luffy/rig/sit-head-squint.webp",
    x: 45,
    y: 51,
    w: 238,
    h: 219,
    pivotX: 166.4,
    pivotY: 200.22,
  },
  "sit-tongue": {
    src: "/luffy/rig/sit-tongue.webp",
    x: 132,
    y: 192,
    w: 73,
    h: 97,
    pivotX: 169.6,
    pivotY: 213.0,
  },
  "lick-body": {
    src: "/luffy/rig/lick-body.webp",
    x: 30,
    y: 168,
    w: 234,
    h: 228,
    pivotX: 160.0,
    pivotY: 315.24,
  },
  "lick-head": {
    src: "/luffy/rig/lick-head.webp",
    x: 47,
    y: 52,
    w: 247,
    h: 214,
    pivotX: 166.4,
    pivotY: 195.96,
  },
  "lick-paw": {
    src: "/luffy/rig/lick-paw.webp",
    x: 66,
    y: 187,
    w: 118,
    h: 130,
    pivotX: 105.6,
    pivotY: 281.16,
  },
  "lick-tongue": {
    src: "/luffy/rig/lick-tongue.webp",
    x: 119,
    y: 162,
    w: 86,
    h: 98,
    pivotX: 166.4,
    pivotY: 221.52,
  },
  "scratch-tail": {
    src: "/luffy/rig/scratch-tail.webp",
    x: 21,
    y: 287,
    w: 75,
    h: 77,
    pivotX: 67.2,
    pivotY: 340.8,
  },
  "scratch-body": {
    src: "/luffy/rig/scratch-body.webp",
    x: 48,
    y: 168,
    w: 251,
    h: 223,
    pivotX: 166.4,
    pivotY: 306.72,
  },
  "scratch-leg": {
    src: "/luffy/rig/scratch-leg.webp",
    x: 34,
    y: 166,
    w: 118,
    h: 188,
    pivotX: 80.0,
    pivotY: 310.98,
  },
  "scratch-head": {
    src: "/luffy/rig/scratch-head.webp",
    x: 44,
    y: 49,
    w: 224,
    h: 233,
    pivotX: 166.4,
    pivotY: 200.22,
  },
  "scratch-tongue": {
    src: "/luffy/rig/scratch-tongue.webp",
    x: 160,
    y: 183,
    w: 80,
    h: 102,
    pivotX: 192.0,
    pivotY: 204.48,
  },
  "squat-tail": {
    src: "/luffy/rig/squat-tail.webp",
    x: 16,
    y: 208,
    w: 64,
    h: 89,
    pivotX: 51.2,
    pivotY: 259.86,
  },
  "squat-body": {
    src: "/luffy/rig/squat-body.webp",
    x: 31,
    y: 164,
    w: 231,
    h: 202,
    pivotX: 166.4,
    pivotY: 289.68,
  },
  "squat-head": {
    src: "/luffy/rig/squat-head.webp",
    x: 29,
    y: 51,
    w: 265,
    h: 219,
    pivotX: 172.8,
    pivotY: 195.96,
  },
} as const satisfies Record<string, LuffyRigPartMeta>;

export type LuffyRigPartKey = keyof typeof LUFFY_RIG_PARTS;

export const LUFFY_RIG_URLS: readonly string[] = Object.values(
  LUFFY_RIG_PARTS
).map((p) => p.src);

export const RIG_FOOT_Y: Record<LuffyRigMode, number> = {
  side: 366,
  sit: 382,
  lick: 382,
  scratch: 366,
  squat: 356,
};

export function getRigModeForState(
  state: LuffyState,
  stateElapsedSec: number
): LuffyRigMode {
  switch (state) {
    case "sitting":
    case "away":
      return "sit";
    case "licking":
      return "lick";
    case "scratching":
      return "scratch";
    case "pooping":
      if (stateElapsedSec < 0.85) return "side";
      if (stateElapsedSec < 2.5) return "squat";
      return "side";
    case "entering":
    case "walking":
    case "jumping":
    case "sniffing":
    case "farting":
    case "barking":
    case "exiting":
    default:
      return "side";
  }
}
