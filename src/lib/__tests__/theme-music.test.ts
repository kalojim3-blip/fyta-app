import { describe, expect, it } from "vitest";
import {
  duckThemeMusic,
  getThemeMusicState,
  isMusicalThemeKey,
  midiToFreq,
  pauseThemeMusic,
  playThemeSelectCue,
  startThemeMusic,
  stopThemeMusic,
  THEME_TRACK_DATA,
  THEME_TRACK_META,
} from "@/lib/theme-music";

describe("Theme music synthesizer", () => {
  it("recognizes valid musical theme keys", () => {
    expect(isMusicalThemeKey("retro")).toBe(true);
    expect(isMusicalThemeKey("arcade")).toBe(true);
    expect(isMusicalThemeKey("witcher")).toBe(true);
    expect(isMusicalThemeKey("emerald")).toBe(false);
    expect(isMusicalThemeKey("amber")).toBe(false);
    expect(isMusicalThemeKey("sky")).toBe(false);
    expect(isMusicalThemeKey(null)).toBe(false);
  });

  it("converts MIDI notes to accurate frequencies", () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 5);
    expect(midiToFreq(60)).toBeCloseTo(261.625565, 4);
    expect(midiToFreq(81)).toBeCloseTo(880, 5);
  });

  it("defines valid track metadata and matching loop lengths", () => {
    const keys = ["retro", "arcade", "witcher"] as const;
    for (const key of keys) {
      const meta = THEME_TRACK_META[key];
      const data = THEME_TRACK_DATA[key];
      expect(meta.title.length).toBeGreaterThan(0);
      expect(meta.bpm).toBeGreaterThan(60);
      expect(data.bpm).toBe(meta.bpm);
      expect(data.stepsPerLoop).toBe(meta.stepsPerLoop);
      expect(data.lead).toHaveLength(data.stepsPerLoop);
      expect(data.harmony).toHaveLength(data.stepsPerLoop);
      expect(data.bass).toHaveLength(data.stepsPerLoop);
      expect(data.lead.some((note) => note !== null)).toBe(true);
      expect(data.bass.some((note) => note !== null)).toBe(true);
      if (data.spectral) {
        expect(data.spectral).toHaveLength(data.stepsPerLoop);
        expect(data.spectral.some((note) => note !== null)).toBe(true);
      }
    }

    expect(THEME_TRACK_META.witcher.title).toBe("Fields of Ard Skellig");
    expect(THEME_TRACK_DATA.witcher.stepsPerLoop).toBe(96);
  });

  it("handles SSR / Node environments gracefully without throwing", () => {
    expect(startThemeMusic("retro")).toBe("unsupported");
    expect(startThemeMusic("witcher")).toBe("unsupported");
    expect(() => duckThemeMusic(1500)).not.toThrow();
    expect(() => playThemeSelectCue("arcade")).not.toThrow();
    expect(() => pauseThemeMusic()).not.toThrow();
    expect(() => stopThemeMusic()).not.toThrow();
    expect(getThemeMusicState()).toEqual({ playing: false, currentTheme: null });
  });
});
