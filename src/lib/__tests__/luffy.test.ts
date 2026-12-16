import { describe, expect, it } from "vitest";
import {
  getDefaultLuffyPose,
  getLuffyHint,
  getLuffyReactionBubble,
  getLuffyReactionMeta,
  getNextAutonomousAction,
  getNextLuffyReaction,
  LUFFY_ALL_SPRITE_URLS,
  LUFFY_AUTONOMOUS_ACTIONS,
  LUFFY_REACTION_ORDER,
  LUFFY_SCREEN_HINTS,
  LuffyScreen,
} from "@/lib/luffy";
import { playLuffySound } from "@/lib/luffy-sound";

const ALL_SCREENS: LuffyScreen[] = [
  "today_due",
  "today_done",
  "today_empty",
  "plants_list",
  "plant_detail",
  "plant_edit",
  "settings",
  "login_profiles",
  "login_pin",
  "wizard_0",
  "wizard_1",
  "wizard_2",
  "wizard_3",
  "wizard_4",
  "wizard_5",
  "wizard_6",
];

describe("Luffy assistant logic & sounds", () => {
  it("provides non-empty Greek hints and valid poses for all 16 screens", () => {
    for (const screen of ALL_SCREENS) {
      const hints = LUFFY_SCREEN_HINTS[screen];
      expect(hints.length).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < hints.length; i += 1) {
        const hint = getLuffyHint(screen, i);
        expect(hint.trim().length).toBeGreaterThan(10);
        expect(hint).toMatch(/[\u0370-\u03FF]/);
      }

      const pose = getDefaultLuffyPose(screen);
      expect(["perch-right", "perch-left", "peek-right", "peek-left"]).toContain(
        pose
      );
    }
  });

  it("cycles cleanly through all 6 reactions without consecutive duplicates", () => {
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
  });

  it("cycles cleanly across autonomous living dog actions", () => {
    const seq = [];
    let current = getNextAutonomousAction(null);
    seq.push(current);
    for (let i = 1; i < LUFFY_AUTONOMOUS_ACTIONS.length; i += 1) {
      const next = getNextAutonomousAction(current);
      expect(next).not.toBe(current);
      seq.push(next);
      current = next;
    }

    expect(seq).toEqual([...LUFFY_AUTONOMOUS_ACTIONS]);
    expect(getNextAutonomousAction(current)).toBe(seq[0]);
  });

  it("ensures every reaction runs >= 2 seconds with valid webp sprites & Greek text", () => {
    expect(LUFFY_ALL_SPRITE_URLS).toHaveLength(6);
    for (const url of LUFFY_ALL_SPRITE_URLS) {
      expect(url).toMatch(/^\/luffy\/.+\.webp$/);
    }

    for (const reaction of LUFFY_REACTION_ORDER) {
      const meta = getLuffyReactionMeta(reaction);
      expect(meta.label).toMatch(/[\u0370-\u03FF]/);
      expect(meta.badge.trim().length).toBeGreaterThan(0);
      expect(meta.sprite).toMatch(/^\/luffy\/.+\.webp$/);
      expect(meta.animationClass).toMatch(/^luffy-react-/);
      expect(meta.durationMs).toBeGreaterThanOrEqual(2000);
      expect(meta.particles.length).toBeGreaterThanOrEqual(2);

      const bubble = getLuffyReactionBubble(reaction, 0);
      expect(bubble).toMatch(/[\u0370-\u03FF]/);
    }
  });

  it("playLuffySound safely returns false in Node or when muted for all 6 reactions", () => {
    for (const reaction of LUFFY_REACTION_ORDER) {
      expect(playLuffySound(reaction, true)).toBe(false);
      expect(playLuffySound(reaction, false)).toBe(false);
    }
  });
});
