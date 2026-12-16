import { describe, expect, it } from "vitest";
import {
  getDefaultLuffyPose,
  getLuffyHint,
  getLuffyReactionBubble,
  getLuffyReactionMeta,
  getNextLuffyReaction,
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
        // Must contain Greek characters
        expect(hint).toMatch(/[\u0370-\u03FF]/);
      }

      const pose = getDefaultLuffyPose(screen);
      expect(["perch-right", "perch-left", "peek-right", "peek-left"]).toContain(
        pose
      );
    }
  });

  it("cycles cleanly through all 4 reactions without consecutive duplicates", () => {
    const first = getNextLuffyReaction(null);
    const second = getNextLuffyReaction(first);
    const third = getNextLuffyReaction(second);
    const fourth = getNextLuffyReaction(third);
    const fifth = getNextLuffyReaction(fourth);

    expect([first, second, third, fourth]).toEqual([...LUFFY_REACTION_ORDER]);
    expect(fifth).toBe(first);
    expect(second).not.toBe(first);
    expect(third).not.toBe(second);
    expect(fourth).not.toBe(third);
  });

  it("provides Greek bubbles, badges, particles, and animations for every reaction", () => {
    for (const reaction of LUFFY_REACTION_ORDER) {
      const meta = getLuffyReactionMeta(reaction);
      expect(meta.badge.trim().length).toBeGreaterThan(0);
      expect(meta.animationClass).toMatch(/^luffy-react-/);
      expect(meta.durationMs).toBeGreaterThanOrEqual(800);
      expect(meta.particles.length).toBeGreaterThanOrEqual(2);

      const bubble = getLuffyReactionBubble(reaction, 0);
      expect(bubble).toMatch(/[\u0370-\u03FF]/);
    }
  });

  it("playLuffySound safely returns false in Node or when muted", () => {
    expect(playLuffySound("bark", true)).toBe(false);
    expect(playLuffySound("bark", false)).toBe(false);
    expect(playLuffySound("rub", false)).toBe(false);
    expect(playLuffySound("happy", false)).toBe(false);
    expect(playLuffySound("bite", false)).toBe(false);
  });
});
