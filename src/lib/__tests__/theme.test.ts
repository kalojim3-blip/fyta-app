import { describe, expect, it } from "vitest";
import { normalizeAvatarColor } from "@/lib/profiles-server";
import {
  DEFAULT_PROFILE_THEME,
  PROFILE_AVATAR_OPTIONS,
  resolveProfileTheme,
} from "@/lib/types";

describe("Ghibli profile themes", () => {
  it("exposes exactly 3 themes with emerald as default", () => {
    expect(PROFILE_AVATAR_OPTIONS).toHaveLength(3);
    expect(PROFILE_AVATAR_OPTIONS.map((t) => t.value)).toEqual([
      "emerald",
      "amber",
      "sky",
    ]);
    expect(DEFAULT_PROFILE_THEME).toBe("emerald");
    const defaultOpt = PROFILE_AVATAR_OPTIONS.find((t) => t.isDefault);
    expect(defaultOpt?.value).toBe("emerald");
  });

  it("resolves valid themes ignoring whitespace and casing", () => {
    expect(resolveProfileTheme("emerald")).toBe("emerald");
    expect(resolveProfileTheme(" AMBER ")).toBe("amber");
    expect(resolveProfileTheme("Sky")).toBe("sky");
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
  });
});
