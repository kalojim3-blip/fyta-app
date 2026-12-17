import { describe, expect, it } from "vitest";
import { normalizeAvatarColor } from "@/lib/profiles-server";
import {
  DEFAULT_PROFILE_THEME,
  isMusicalTheme,
  PROFILE_AVATAR_OPTIONS,
  resolveProfileTheme,
} from "@/lib/types";

describe("Profile themes (6 themes)", () => {
  it("exposes exactly 6 themes with emerald as default", () => {
    expect(PROFILE_AVATAR_OPTIONS).toHaveLength(6);
    expect(PROFILE_AVATAR_OPTIONS.map((t) => t.value)).toEqual([
      "emerald",
      "amber",
      "sky",
      "retro",
      "arcade",
      "witcher",
    ]);
    expect(DEFAULT_PROFILE_THEME).toBe("emerald");
    const defaultOpt = PROFILE_AVATAR_OPTIONS.find((t) => t.isDefault);
    expect(defaultOpt?.value).toBe("emerald");
  });

  it("identifies musical and dark themes accurately", () => {
    expect(isMusicalTheme("emerald")).toBe(false);
    expect(isMusicalTheme("amber")).toBe(false);
    expect(isMusicalTheme("sky")).toBe(false);
    expect(isMusicalTheme("retro")).toBe(true);
    expect(isMusicalTheme("arcade")).toBe(true);
    expect(isMusicalTheme("witcher")).toBe(true);

    const byKey = Object.fromEntries(
      PROFILE_AVATAR_OPTIONS.map((t) => [t.value, t])
    );
    expect(byKey.retro.hasMusic).toBe(true);
    expect(byKey.retro.isDark).toBe(false);
    expect(byKey.arcade.hasMusic).toBe(true);
    expect(byKey.arcade.isDark).toBe(true);
    expect(byKey.witcher.hasMusic).toBe(true);
    expect(byKey.witcher.isDark).toBe(true);
    expect(byKey.witcher.label).toBe("Witcher");
    expect(byKey.witcher.musicLabel).toBe("Fields of Ard Skellig");
  });

  it("resolves valid themes ignoring whitespace and casing", () => {
    expect(resolveProfileTheme("emerald")).toBe("emerald");
    expect(resolveProfileTheme(" AMBER ")).toBe("amber");
    expect(resolveProfileTheme("Sky")).toBe("sky");
    expect(resolveProfileTheme(" RETRO ")).toBe("retro");
    expect(resolveProfileTheme("Arcade")).toBe("arcade");
    expect(resolveProfileTheme("WITCHER")).toBe("witcher");
  });

  it("falls back legacy or invalid values to default emerald theme", () => {
    expect(resolveProfileTheme("violet")).toBe("emerald");
    expect(resolveProfileTheme("rose")).toBe("emerald");
    expect(resolveProfileTheme("")).toBe("emerald");
    expect(resolveProfileTheme(null)).toBe("emerald");
    expect(resolveProfileTheme(undefined)).toBe("emerald");
    expect(normalizeAvatarColor("violet")).toBe("emerald");
    expect(normalizeAvatarColor("amber")).toBe("amber");
    expect(normalizeAvatarColor("sky")).toBe("sky");
    expect(normalizeAvatarColor("retro")).toBe("retro");
    expect(normalizeAvatarColor("arcade")).toBe("arcade");
    expect(normalizeAvatarColor("witcher")).toBe("witcher");
  });
});
