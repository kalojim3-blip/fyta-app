import { describe, expect, it } from "vitest";
import {
  isMissingAvatarIconColumnError,
  normalizeAvatarIcon,
} from "@/lib/profiles-server";
import {
  DEFAULT_PROFILE_AVATAR,
  PROFILE_AVATAR_ICON_OPTIONS,
  resolveProfileAvatar,
} from "@/lib/types";

describe("Profile 2D avatars", () => {
  it("exposes 9 unique Greek-labeled avatars with sprout as default", () => {
    expect(PROFILE_AVATAR_ICON_OPTIONS).toHaveLength(9);
    expect(DEFAULT_PROFILE_AVATAR).toBe("sprout");

    const values = PROFILE_AVATAR_ICON_OPTIONS.map((a) => a.value);
    expect(new Set(values).size).toBe(9);
    expect(values).toEqual([
      "sprout",
      "sunflower",
      "cactus",
      "cat",
      "puppy",
      "fox",
      "owl",
      "frog",
      "bee",
    ]);

    const defaultOpt = PROFILE_AVATAR_ICON_OPTIONS.find((a) => a.isDefault);
    expect(defaultOpt?.value).toBe("sprout");

    for (const opt of PROFILE_AVATAR_ICON_OPTIONS) {
      expect(opt.label).toMatch(/[\u0370-\u03FF]/);
      expect(opt.bg).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(opt.ring).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it("resolves valid avatar icons ignoring casing/whitespace and falls back to sprout", () => {
    expect(resolveProfileAvatar("fox")).toBe("fox");
    expect(resolveProfileAvatar(" CAT ")).toBe("cat");
    expect(resolveProfileAvatar("Owl")).toBe("owl");
    expect(resolveProfileAvatar("unknown")).toBe("sprout");
    expect(resolveProfileAvatar("")).toBe("sprout");
    expect(resolveProfileAvatar(null)).toBe("sprout");
    expect(resolveProfileAvatar(undefined)).toBe("sprout");

    expect(normalizeAvatarIcon("bee")).toBe("bee");
    expect(normalizeAvatarIcon("invalid")).toBe("sprout");
  });

  it("detects missing avatar_icon column database errors accurately", () => {
    expect(
      isMissingAvatarIconColumnError({
        code: "42703",
        message: "column profiles.avatar_icon does not exist",
      })
    ).toBe(true);
    expect(
      isMissingAvatarIconColumnError({
        code: "PGRST204",
        message: "Could not find the 'avatar_icon' column of 'profiles' in the schema cache",
      })
    ).toBe(true);
    expect(
      isMissingAvatarIconColumnError({
        code: "42703",
        message: "column other_column does not exist",
      })
    ).toBe(false);
    expect(isMissingAvatarIconColumnError(null)).toBe(false);
  });
});
