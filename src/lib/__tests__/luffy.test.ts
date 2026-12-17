import { describe, expect, it } from "vitest";
import {
  getLuffyHint,
  getLuffyReactionBubble,
  getLuffyReactionMeta,
  getNextLuffyReaction,
  inferLuffyScreenFromPath,
  LUFFY_AWAY_MAX_MS,
  LUFFY_AWAY_MIN_MS,
  LUFFY_REACTION_ORDER,
  LUFFY_SCREEN_HINTS,
  LuffyScreen,
} from "@/lib/luffy";
import {
  chooseNextLuffyState,
  computeTargetJoints,
  lerpJoints,
  LuffyState,
} from "@/lib/luffy-brain";
import {
  getRigModeForState,
  LUFFY_RIG_PARTS,
  LUFFY_RIG_URLS,
} from "@/lib/luffy-rig";
import { playLuffySound } from "@/lib/luffy-sound";

const ALL_SCREENS: LuffyScreen[] = [
  "today_due",
  "today_done",
  "today_empty",
  "plants_list",
  "plant_detail",
  "plant_edit",
  "vacation",
  "settings",
  "login_profiles",
  "login_pin",
  "register_wizard",
  "wizard_0",
  "wizard_1",
  "wizard_2",
  "wizard_3",
  "wizard_4",
  "wizard_5",
  "wizard_6",
];

const ALL_STATES: LuffyState[] = [
  "entering",
  "walking",
  "jumping",
  "sniffing",
  "sitting",
  "licking",
  "scratching",
  "farting",
  "pooping",
  "barking",
  "exiting",
  "away",
];

describe("Luffy roaming assistant logic, 60fps brain & sounds", () => {
  it("provides non-empty Greek hints for all 18 screens and infers routes cleanly", () => {
    for (const screen of ALL_SCREENS) {
      const hints = LUFFY_SCREEN_HINTS[screen];
      expect(hints.length).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < hints.length; i += 1) {
        const hint = getLuffyHint(screen, i);
        expect(hint.trim().length).toBeGreaterThan(10);
        expect(hint).toMatch(/[\u0370-\u03FF]/);
      }
    }

    expect(inferLuffyScreenFromPath("/")).toBe("today_due");
    expect(inferLuffyScreenFromPath("/plants")).toBe("plants_list");
    expect(inferLuffyScreenFromPath("/plants/new")).toBe("wizard_0");
    expect(inferLuffyScreenFromPath("/plants/abc-123")).toBe("plant_detail");
    expect(inferLuffyScreenFromPath("/plants/abc-123/edit")).toBe("plant_edit");
    expect(inferLuffyScreenFromPath("/vacation")).toBe("vacation");
    expect(inferLuffyScreenFromPath("/settings")).toBe("settings");
  });

  it("cycles cleanly through all 6 interactive reactions >= 2.5s each", () => {
    const seq = [];
    let current = getNextLuffyReaction(null);
    seq.push(current);
    for (let i = 1; i < LUFFY_REACTION_ORDER.length; i += 1) {
      const next = getNextLuffyReaction(current);
      expect(next).not.toBe(current);
      seq.push(next);
      current = next;
    }

    expect(seq).toEqual([...LUFFY_REACTION_ORDER]);
    expect(getNextLuffyReaction(current)).toBe(seq[0]);

    for (const reaction of LUFFY_REACTION_ORDER) {
      const meta = getLuffyReactionMeta(reaction);
      expect(meta.label).toMatch(/[\u0370-\u03FF]/);
      expect(meta.badge.trim().length).toBeGreaterThan(0);
      expect(meta.durationMs).toBeGreaterThanOrEqual(2500);
      expect(meta.particles.length).toBeGreaterThanOrEqual(2);
      expect(getLuffyReactionBubble(reaction, 0)).toMatch(/[\u0370-\u03FF]/);
    }
  });

  it("computes finite joints for all 12 states and ensures sitting is continuously alive", () => {
    for (const st of ALL_STATES) {
      const j = computeTargetJoints(st, 1.1, 2.3, 0.4);
      for (const value of Object.values(j)) {
        expect(Number.isFinite(value)).toBe(true);
      }
    }

    // Verify sitting has continuous subtle breathing/tail/head/tongue motion (never frozen)
    const sitA = computeTargetJoints("sitting", 0.2, 0.2, 0);
    const sitB = computeTargetJoints("sitting", 0.95, 0.95, 0);
    expect(sitA.sitBlend).toBe(1);
    expect(sitB.sitBlend).toBe(1);
    expect(sitA.tailAngle).not.toBeCloseTo(sitB.tailAngle, 1);
    expect(sitA.headAngle).not.toBeCloseTo(sitB.headAngle, 1);
    expect(sitA.bodyY).not.toBeCloseTo(sitB.bodyY, 1);

    // Verify walking moves diagonal legs smoothly
    const walkA = computeTargetJoints("walking", 0.1, 0.1, 0);
    const walkB = computeTargetJoints("walking", 0.35, 0.35, 0);
    expect(walkA.frontNearAngle).not.toBeCloseTo(walkB.frontNearAngle, 1);

    // Verify lerpJoints interpolates cleanly
    const blended = lerpJoints(sitA, walkB, 0.5);
    expect(blended.sitBlend).toBeCloseTo(0.5, 4);
  });

  it("plans natural roaming, exit, short away duration, and re-entry", () => {
    expect(LUFFY_AWAY_MIN_MS).toBeGreaterThanOrEqual(2000);
    expect(LUFFY_AWAY_MAX_MS).toBeLessThanOrEqual(6000);

    expect(chooseNextLuffyState("away", 0, null)).toBe("entering");
    expect(chooseNextLuffyState("exiting", 5, null)).toBe("away");
    expect(chooseNextLuffyState("sitting", 5, "licking")).toBe("exiting");
    expect(chooseNextLuffyState("entering", 0, null, () => 0.2)).toBe("sniffing");
    expect(chooseNextLuffyState("entering", 0, null, () => 0.8)).toBe("sitting");
  });

  it("playLuffySound safely returns false in Node or when muted for all 6 actions", () => {
    for (const reaction of LUFFY_REACTION_ORDER) {
      expect(playLuffySound(reaction, true)).toBe(false);
      expect(playLuffySound(reaction, false)).toBe(false);
    }
  });

  it("provides valid 3D Disney rig manifest metadata and state-to-rig mappings", () => {
    expect(LUFFY_RIG_URLS.length).toBeGreaterThanOrEqual(27);
    for (const part of Object.values(LUFFY_RIG_PARTS)) {
      expect(part.src).toMatch(/^\/luffy\/rig\/.+\.webp$/);
      expect(part.w).toBeGreaterThan(0);
      expect(part.h).toBeGreaterThan(0);
      expect(Number.isFinite(part.pivotX)).toBe(true);
      expect(Number.isFinite(part.pivotY)).toBe(true);
    }

    expect(getRigModeForState("walking", 0.5)).toBe("side");
    expect(getRigModeForState("sniffing", 1.0)).toBe("side");
    expect(getRigModeForState("farting", 1.0)).toBe("side");
    expect(getRigModeForState("sitting", 1.0)).toBe("sit");
    expect(getRigModeForState("licking", 1.0)).toBe("lick");
    expect(getRigModeForState("scratching", 1.0)).toBe("scratch");
    expect(getRigModeForState("pooping", 0.3)).toBe("side");
    expect(getRigModeForState("pooping", 1.5)).toBe("squat");
    expect(getRigModeForState("pooping", 3.2)).toBe("side");
  });
});
