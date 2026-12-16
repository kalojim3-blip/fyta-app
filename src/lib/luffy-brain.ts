export type LuffyState =
  | "entering"
  | "walking"
  | "jumping"
  | "sniffing"
  | "sitting"
  | "licking"
  | "scratching"
  | "farting"
  | "pooping"
  | "barking"
  | "exiting"
  | "away";

export interface LuffyJoints {
  bodyY: number;
  bodyTilt: number;
  bodyScaleX: number;
  bodyScaleY: number;
  sitBlend: number;
  frontFarAngle: number;
  frontNearAngle: number;
  frontNearLiftY: number;
  hindFarAngle: number;
  hindNearAngle: number;
  hindNearLiftX: number;
  hindNearLiftY: number;
  tailAngle: number;
  headX: number;
  headY: number;
  headAngle: number;
  earLeftAngle: number;
  earRightAngle: number;
  eyeBlink: number;
  eyeLookX: number;
  eyeLookY: number;
  eyeSquint: number;
  eyeWide: number;
  blushOpacity: number;
  mouthOpen: number;
  tongueOut: number;
  tongueWag: number;
  tongueCurve: number;
  noseWiggle: number;
  shadowScale: number;
  shadowOpacity: number;
}

export function createNeutralJoints(): LuffyJoints {
  return {
    bodyY: 0,
    bodyTilt: 0,
    bodyScaleX: 1,
    bodyScaleY: 1,
    sitBlend: 0,
    frontFarAngle: 0,
    frontNearAngle: 0,
    frontNearLiftY: 0,
    hindFarAngle: 0,
    hindNearAngle: 0,
    hindNearLiftX: 0,
    hindNearLiftY: 0,
    tailAngle: 12,
    headX: 0,
    headY: 0,
    headAngle: 0,
    earLeftAngle: 0,
    earRightAngle: 0,
    eyeBlink: 0,
    eyeLookX: 0.25,
    eyeLookY: 0,
    eyeSquint: 0,
    eyeWide: 0,
    blushOpacity: 0,
    mouthOpen: 0.4,
    tongueOut: 0.65,
    tongueWag: 0,
    tongueCurve: 0,
    noseWiggle: 0,
    shadowScale: 1,
    shadowOpacity: 0.28,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function computeTargetJoints(
  state: LuffyState,
  stateElapsedSec: number,
  globalTimeSec: number,
  blinkAmount = 0
): LuffyJoints {
  const j = createNeutralJoints();
  j.eyeBlink = clamp(blinkAmount, 0, 1);
  const t = Math.max(0, stateElapsedSec);
  const g = Math.max(0, globalTimeSec);

  switch (state) {
    case "entering":
    case "walking":
    case "exiting": {
      const stride = Math.sin(g * 11.5);
      const bounce = Math.abs(stride);
      j.bodyY = -bounce * 5.2;
      j.bodyTilt = Math.cos(g * 11.5) * 3.4;
      j.bodyScaleY = 1 - bounce * 0.025;
      j.bodyScaleX = 1 + bounce * 0.02;
      j.frontNearAngle = stride * 26;
      j.hindFarAngle = stride * 26;
      j.frontFarAngle = -stride * 26;
      j.hindNearAngle = -stride * 26;
      j.tailAngle = 16 + Math.sin(g * 11.5) * 18;
      j.headY = -bounce * 2.8;
      j.headAngle = -2.5 + Math.sin(g * 11.5) * 3.2;
      j.earLeftAngle = Math.sin(g * 11.5) * 9;
      j.earRightAngle = -Math.sin(g * 11.5) * 9;
      j.eyeLookX = 0.65;
      j.mouthOpen = 0.56 + bounce * 0.1;
      j.tongueOut = 0.8 + bounce * 0.12;
      j.tongueWag = Math.sin(g * 11.5) * 0.32;
      j.shadowScale = 1 - bounce * 0.1;
      return j;
    }

    case "jumping": {
      if (t < 0.15) {
        const p = t / 0.15;
        j.bodyY = 8 * p;
        j.bodyTilt = 8 * p;
        j.bodyScaleY = 1 - 0.12 * p;
        j.bodyScaleX = 1 + 0.09 * p;
        j.frontNearAngle = -14 * p;
        j.hindNearAngle = 18 * p;
        j.tailAngle = -6;
        j.headY = 5 * p;
      } else if (t < 0.52) {
        const p = (t - 0.15) / 0.37;
        const apex = Math.sin(p * Math.PI);
        j.bodyY = -6 * apex;
        j.bodyTilt = -16 + p * 30;
        j.bodyScaleY = 1 + 0.07 * apex;
        j.bodyScaleX = 1 - 0.04 * apex;
        j.frontNearAngle = -36 * apex;
        j.frontFarAngle = -28 * apex;
        j.hindNearAngle = 38 * apex;
        j.hindFarAngle = 32 * apex;
        j.tailAngle = 24;
        j.earLeftAngle = -16 * apex;
        j.earRightAngle = -12 * apex;
        j.mouthOpen = 0.72;
        j.tongueOut = 0.9;
        j.shadowScale = 0.58 + (1 - apex) * 0.32;
        j.shadowOpacity = 0.14 + (1 - apex) * 0.12;
      } else {
        const p = clamp((t - 0.52) / 0.18, 0, 1);
        const squash = Math.sin(p * Math.PI);
        j.bodyY = 6 * squash;
        j.bodyScaleY = 1 - 0.1 * squash;
        j.bodyScaleX = 1 + 0.08 * squash;
        j.tailAngle = 16;
      }
      return j;
    }

    case "sitting": {
      const breathe = Math.sin(g * 2.4);
      const pant = Math.sin(g * 5.2);
      const earTwitch = Math.sin(g * 1.1) > 0.94 ? 8 : 0;

      j.sitBlend = 1;
      j.bodyY = 5 + breathe * 1.4;
      j.bodyTilt = -11 + breathe * 1.2;
      j.bodyScaleY = 1 - breathe * 0.025;
      j.bodyScaleX = 1 + breathe * 0.018;
      j.hindNearAngle = -42;
      j.hindFarAngle = -38;
      j.hindNearLiftX = 11;
      j.hindNearLiftY = 4;
      j.frontNearAngle = 4;
      j.frontFarAngle = 3;
      j.tailAngle = 8 + Math.sin(g * 3.8) * 14;
      j.headX = -1;
      j.headY = 1 + breathe * 1.2;
      j.headAngle = Math.sin(g * 0.9) * 5.5;
      j.earLeftAngle = Math.sin(g * 1.7) * 4 + earTwitch;
      j.earRightAngle = -Math.sin(g * 1.7 + 0.7) * 4;
      j.eyeLookX = Math.sin(g * 0.65) * 0.85;
      j.eyeLookY = Math.sin(g * 0.43) * 0.35;
      j.mouthOpen = 0.44 + pant * 0.12;
      j.tongueOut = 0.66 + pant * 0.16;
      j.tongueWag = Math.sin(g * 2.6) * 0.18;
      j.shadowScale = 0.96;
      return j;
    }

    case "sniffing": {
      const step = Math.sin(g * 5.5);
      j.bodyY = 3 + Math.abs(step) * 1.5;
      j.bodyTilt = 9;
      j.frontNearAngle = step * 9;
      j.frontFarAngle = -step * 9;
      j.hindNearAngle = -step * 7;
      j.hindFarAngle = step * 7;
      j.tailAngle = 24 + Math.sin(g * 9.5) * 13;
      j.headX = 9;
      j.headY = 21 + Math.sin(g * 10) * 2.4;
      j.headAngle = 26 + Math.sin(g * 13) * 4.5;
      j.earLeftAngle = 10 + Math.sin(g * 9) * 5;
      j.earRightAngle = 8 - Math.sin(g * 9) * 5;
      j.noseWiggle = Math.sin(g * 26) * 3.4;
      j.eyeLookX = 0.75;
      j.eyeLookY = 0.65;
      j.mouthOpen = 0.08;
      j.tongueOut = 0.05;
      return j;
    }

    case "licking": {
      const lickWave = Math.sin(t * 7.5);
      j.sitBlend = 1;
      j.bodyY = 5 + Math.sin(t * 3) * 1;
      j.bodyTilt = -9;
      j.hindNearAngle = -42;
      j.hindFarAngle = -38;
      j.hindNearLiftX = 11;
      j.hindNearLiftY = 4;
      j.frontNearAngle = -78 + lickWave * 5;
      j.frontNearLiftY = -16 + lickWave * 2;
      j.tailAngle = 12 + Math.sin(t * 5) * 12;
      j.headX = 4;
      j.headY = 5 + lickWave * 1.8;
      j.headAngle = 15 + lickWave * 5;
      j.eyeSquint = 0.85;
      j.eyeLookY = 0.4;
      j.mouthOpen = 0.56 + lickWave * 0.2;
      j.tongueOut = 0.76 + lickWave * 0.22;
      j.tongueCurve = 0.68 + lickWave * 0.32;
      return j;
    }

    case "scratching": {
      j.sitBlend = 1;
      j.bodyY = 5;
      j.bodyTilt = -10;
      j.hindFarAngle = -38;
      j.frontNearAngle = 6;
      j.frontFarAngle = 4;

      const inBurst1 = t >= 0.25 && t <= 1.35;
      const inBurst2 = t >= 1.55 && t <= 2.55;
      const isFinishingShake = t > 2.65;

      if (inBurst1 || inBurst2) {
        const pump = Math.sin(t * 72);
        j.hindNearLiftX = 16;
        j.hindNearLiftY = -42 + pump * 4;
        j.hindNearAngle = -106 + pump * 16;
        j.earRightAngle = -14 + pump * 16;
        j.headX = -4;
        j.headY = 3 + pump * 1.5;
        j.headAngle = -20 + pump * 4;
        j.eyeSquint = 0.92;
        j.mouthOpen = 0.68;
        j.tongueOut = 0.9;
        j.tongueWag = 0.85;
        j.tailAngle = 4 + Math.sin(t * 8) * 6;
      } else if (isFinishingShake) {
        const shake = Math.sin(t * 44);
        j.sitBlend = 0.4;
        j.bodyTilt = shake * 8;
        j.headAngle = shake * 18;
        j.earLeftAngle = shake * 22;
        j.earRightAngle = -shake * 22;
        j.eyeSquint = 0.6;
        j.tongueWag = shake * 0.7;
        j.tailAngle = 20 + shake * 16;
      } else {
        j.hindNearLiftX = 13;
        j.hindNearLiftY = -20;
        j.hindNearAngle = -72;
        j.headAngle = -14;
        j.eyeSquint = 0.85;
        j.mouthOpen = 0.6;
        j.tongueOut = 0.82;
        j.tongueWag = 0.6;
      }
      return j;
    }

    case "farting": {
      if (t < 0.6) {
        const p = t / 0.6;
        j.bodyY = 4 * p;
        j.bodyTilt = 6 * p;
        j.hindNearAngle = 24 * p;
        j.hindNearLiftY = -4 * p;
        j.tailAngle = 14 + 30 * p;
        j.headAngle = -6 * p;
        j.eyeLookX = -0.5 * p;
        j.mouthOpen = 0.25;
        j.tongueOut = 0.35;
      } else if (t < 0.98) {
        const p = (t - 0.6) / 0.38;
        const recoil = Math.sin(p * Math.PI);
        j.bodyY = -9 * recoil;
        j.bodyTilt = -8 * recoil;
        j.bodyScaleY = 1 + 0.06 * recoil;
        j.tailAngle = 44 - 16 * p;
        j.earLeftAngle = -14 * recoil;
        j.earRightAngle = -14 * recoil;
        j.eyeWide = 0.8 * recoil;
        j.eyeLookX = -1;
        j.mouthOpen = 0.5;
        j.tongueOut = 0.2;
      } else {
        j.bodyY = Math.sin(g * 2.5) * 1;
        j.tailAngle = 10 + Math.sin(g * 2) * 5;
        j.headAngle = -10 + Math.sin(g * 1.4) * 3;
        j.eyeLookX = -1;
        j.eyeWide = 0.52;
        j.mouthOpen = 0.14;
        j.tongueOut = 0.22;
      }
      return j;
    }

    case "pooping": {
      if (t < 0.85) {
        const shuffle = Math.sin(t * 14);
        j.bodyY = 3;
        j.bodyTilt = 7;
        j.headX = 7;
        j.headY = 18;
        j.headAngle = 22;
        j.noseWiggle = Math.sin(t * 24) * 2.5;
        j.frontNearAngle = shuffle * 10;
        j.hindNearAngle = -shuffle * 10;
        j.mouthOpen = 0.1;
        j.tongueOut = 0.08;
      } else if (t < 2.45) {
        const tremble = Math.sin(t * 28);
        j.sitBlend = 0.72;
        j.bodyY = 14 + tremble * 0.9;
        j.bodyTilt = -12;
        j.bodyScaleX = 1.05 + tremble * 0.025;
        j.bodyScaleY = 0.93 - tremble * 0.02;
        j.hindNearAngle = -38;
        j.hindFarAngle = -35;
        j.hindNearLiftX = 5;
        j.hindNearLiftY = 6;
        j.tailAngle = 46;
        j.headY = 5;
        j.headAngle = -3;
        j.eyeWide = 0.85;
        j.eyeLookY = 0.15;
        j.blushOpacity = 0.92;
        j.mouthOpen = 0;
        j.tongueOut = 0;
      } else if (t < 2.9) {
        const p = (t - 2.45) / 0.45;
        const pop = Math.sin(p * Math.PI);
        j.bodyY = -10 * pop;
        j.bodyScaleY = 1 + 0.07 * pop;
        j.tailAngle = 28;
        j.mouthOpen = 0.7;
        j.tongueOut = 0.85;
      } else {
        const inKick1 = t >= 2.95 && t <= 3.35;
        const inKick2 = t >= 3.45 && t <= 3.85;
        const kickWave = inKick1
          ? Math.sin(((t - 2.95) / 0.4) * Math.PI)
          : inKick2
            ? Math.sin(((t - 3.45) / 0.4) * Math.PI)
            : 0;
        j.bodyY = -3 * kickWave;
        j.bodyTilt = 7 * kickWave;
        j.hindNearAngle = 58 * kickWave;
        j.hindFarAngle = 44 * kickWave;
        j.hindNearLiftX = -14 * kickWave;
        j.hindNearLiftY = -8 * kickWave;
        j.tailAngle = 26 + Math.sin(t * 16) * 18;
        j.mouthOpen = 0.65;
        j.tongueOut = 0.82;
      }
      return j;
    }

    case "barking": {
      const barkCenters = [0.22, 0.78, 1.42, 1.98];
      let barkPulse = 0;
      for (const c of barkCenters) {
        const d = Math.abs(t - c);
        if (d < 0.18) {
          barkPulse = Math.max(barkPulse, Math.cos((d / 0.18) * (Math.PI / 2)));
        }
      }
      j.bodyY = -11 * barkPulse;
      j.bodyTilt = 6 * barkPulse;
      j.bodyScaleY = 1 + 0.05 * barkPulse;
      j.frontNearAngle = -16 * barkPulse;
      j.frontFarAngle = -12 * barkPulse;
      j.headY = -4 * barkPulse;
      j.headAngle = -10 * barkPulse;
      j.earLeftAngle = -14 * barkPulse;
      j.earRightAngle = 14 * barkPulse;
      j.mouthOpen = 0.35 + 0.65 * barkPulse;
      j.tongueOut = 0.65 + 0.25 * barkPulse;
      j.tailAngle = 22 + Math.sin(t * 16) * 20;
      return j;
    }

    case "away":
    default:
      return j;
  }
}

export function lerpJoints(
  current: LuffyJoints,
  target: LuffyJoints,
  alpha: number
): LuffyJoints {
  const a = clamp(alpha, 0, 1);
  const lerp = (c: number, t: number) => c + (t - c) * a;
  return {
    bodyY: lerp(current.bodyY, target.bodyY),
    bodyTilt: lerp(current.bodyTilt, target.bodyTilt),
    bodyScaleX: lerp(current.bodyScaleX, target.bodyScaleX),
    bodyScaleY: lerp(current.bodyScaleY, target.bodyScaleY),
    sitBlend: lerp(current.sitBlend, target.sitBlend),
    frontFarAngle: lerp(current.frontFarAngle, target.frontFarAngle),
    frontNearAngle: lerp(current.frontNearAngle, target.frontNearAngle),
    frontNearLiftY: lerp(current.frontNearLiftY, target.frontNearLiftY),
    hindFarAngle: lerp(current.hindFarAngle, target.hindFarAngle),
    hindNearAngle: lerp(current.hindNearAngle, target.hindNearAngle),
    hindNearLiftX: lerp(current.hindNearLiftX, target.hindNearLiftX),
    hindNearLiftY: lerp(current.hindNearLiftY, target.hindNearLiftY),
    tailAngle: lerp(current.tailAngle, target.tailAngle),
    headX: lerp(current.headX, target.headX),
    headY: lerp(current.headY, target.headY),
    headAngle: lerp(current.headAngle, target.headAngle),
    earLeftAngle: lerp(current.earLeftAngle, target.earLeftAngle),
    earRightAngle: lerp(current.earRightAngle, target.earRightAngle),
    eyeBlink: lerp(current.eyeBlink, target.eyeBlink),
    eyeLookX: lerp(current.eyeLookX, target.eyeLookX),
    eyeLookY: lerp(current.eyeLookY, target.eyeLookY),
    eyeSquint: lerp(current.eyeSquint, target.eyeSquint),
    eyeWide: lerp(current.eyeWide, target.eyeWide),
    blushOpacity: lerp(current.blushOpacity, target.blushOpacity),
    mouthOpen: lerp(current.mouthOpen, target.mouthOpen),
    tongueOut: lerp(current.tongueOut, target.tongueOut),
    tongueWag: lerp(current.tongueWag, target.tongueWag),
    tongueCurve: lerp(current.tongueCurve, target.tongueCurve),
    noseWiggle: lerp(current.noseWiggle, target.noseWiggle),
    shadowScale: lerp(current.shadowScale, target.shadowScale),
    shadowOpacity: lerp(current.shadowOpacity, target.shadowOpacity),
  };
}

const AUTONOMOUS_ACTION_CYCLE: readonly LuffyState[] = [
  "sniffing",
  "licking",
  "scratching",
  "farting",
  "pooping",
];

export function chooseNextLuffyState(
  prevState: LuffyState,
  actionsSinceExit: number,
  lastAction: LuffyState | null,
  rand = Math.random
): LuffyState {
  if (prevState === "away") return "entering";
  if (prevState === "exiting") return "away";
  if (prevState === "entering") {
    return rand() < 0.6 ? "sniffing" : "sitting";
  }

  if (actionsSinceExit >= 5) {
    return "exiting";
  }

  if (prevState === "walking" || prevState === "jumping") {
    const roll = rand();
    if (roll < 0.45) return "sniffing";
    if (roll < 0.8) return "sitting";
    const idx = lastAction ? AUTONOMOUS_ACTION_CYCLE.indexOf(lastAction) : -1;
    return AUTONOMOUS_ACTION_CYCLE[(idx + 1) % AUTONOMOUS_ACTION_CYCLE.length];
  }

  if (prevState === "sniffing") {
    const roll = rand();
    if (roll < 0.45) return "sitting";
    if (roll < 0.72) return "walking";
    const idx = lastAction ? AUTONOMOUS_ACTION_CYCLE.indexOf(lastAction) : -1;
    return AUTONOMOUS_ACTION_CYCLE[(idx + 1) % AUTONOMOUS_ACTION_CYCLE.length];
  }

  if (prevState === "sitting") {
    const roll = rand();
    if (roll < 0.48) return "walking";
    const idx = lastAction ? AUTONOMOUS_ACTION_CYCLE.indexOf(lastAction) : -1;
    return AUTONOMOUS_ACTION_CYCLE[(idx + 1) % AUTONOMOUS_ACTION_CYCLE.length];
  }

  // After a dog action (licking, scratching, farting, pooping)
  return rand() < 0.55 ? "walking" : "sitting";
}
