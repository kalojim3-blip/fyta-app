import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  APP_GUIDE_DISMISSED_PREFIX,
  APP_GUIDE_FEATURES,
  APP_GUIDE_SETTINGS_HINT,
  getAppGuideDismissedKey,
} from "@/lib/app-guide";
import {
  DEFAULT_GEMINI_CARE_MODELS,
  DEFAULT_GEMINI_DOCTOR_MODELS,
  GEMINI_CARE_DEADLINE_MS,
  GEMINI_DOCTOR_DEADLINE_MS,
} from "@/lib/gemini";
import {
  DEFAULT_LUFFY_VISIBLE,
  LUFFY_SCREEN_HINTS,
  resolveStoredLuffyVisibility,
} from "@/lib/luffy";

describe("Phase 21 — Gemini Doctor & Care model ordering & timeouts", () => {
  it("puts gemini-3-flash-preview first with thinkingBudget and removes deprecated 2.5-flash", () => {
    for (const [list, deadlineMs] of [
      [DEFAULT_GEMINI_DOCTOR_MODELS, GEMINI_DOCTOR_DEADLINE_MS],
      [DEFAULT_GEMINI_CARE_MODELS, GEMINI_CARE_DEADLINE_MS],
    ] as const) {
      expect(list[0].model).toBe("gemini-3-flash-preview");
      expect(list[0].thinkingBudget).toBe(512);
      expect(list.some((cfg) => cfg.model === "gemini-2.5-flash")).toBe(false);

      const names = list.map((cfg) => cfg.model);
      expect(names).toContain("gemini-3.5-flash-lite");
      expect(names).toContain("gemini-flash-lite-latest");
      expect(names).toContain("gemini-3.1-flash-lite");

      const firstThreeTimeouts = list
        .slice(0, 3)
        .reduce((sum, cfg) => sum + cfg.timeoutMs, 0);
      expect(deadlineMs - firstThreeTimeouts).toBeGreaterThanOrEqual(15_000);
      expect(deadlineMs).toBeLessThan(60_000);
    }
  });
});

describe("Phase 21 — Luffy hidden by default, opt-in via Settings", () => {
  it("defaults to hidden and enables only when stored value is explicitly '1'", () => {
    expect(DEFAULT_LUFFY_VISIBLE).toBe(false);
    expect(resolveStoredLuffyVisibility(null)).toBe(false);
    expect(resolveStoredLuffyVisibility(undefined)).toBe(false);
    expect(resolveStoredLuffyVisibility("")).toBe(false);
    expect(resolveStoredLuffyVisibility("0")).toBe(false);
    expect(resolveStoredLuffyVisibility("true")).toBe(false);
    expect(resolveStoredLuffyVisibility("1")).toBe(true);
  });

  it("wires AppContext to use DEFAULT_LUFFY_VISIBLE and resolveStoredLuffyVisibility", () => {
    const appContextSource = fs.readFileSync(
      path.join(process.cwd(), "src/components/AppContext.tsx"),
      "utf8"
    );
    expect(appContextSource).toContain("DEFAULT_LUFFY_VISIBLE");
    expect(appContextSource).toContain("resolveStoredLuffyVisibility");
    expect(appContextSource).not.toContain("useState(true)");
  });
});

describe("Phase 21 — New-user App Guide ordering & wiring", () => {
  it("contains 7 concise Greek features ordered from core daily use to extras", () => {
    expect(APP_GUIDE_FEATURES).toHaveLength(7);
    expect(APP_GUIDE_SETTINGS_HINT).toContain("Ρυθμίσεις");

    const ids = APP_GUIDE_FEATURES.map((f) => f.id);
    expect(ids[0]).toBe("photo_add");
    expect(ids[1]).toBe("today_list");
    expect(ids.indexOf("plant_doctor")).toBeLessThan(ids.indexOf("vacation_guide"));
    expect(ids[5]).toBe("vacation_guide");
    expect(ids[6]).toBe("themes_extras");

    for (const feature of APP_GUIDE_FEATURES) {
      expect(feature.title.trim().length).toBeGreaterThan(5);
      expect(feature.description.trim().length).toBeGreaterThan(15);
      expect(feature.title).toMatch(/[\u0370-\u03FF]/);
      expect(feature.description).toMatch(/[\u0370-\u03FF]/);
    }
  });

  it("scopes guide dismissal keys per profile id safely", () => {
    expect(getAppGuideDismissedKey()).toBe(APP_GUIDE_DISMISSED_PREFIX);
    expect(getAppGuideDismissedKey(null)).toBe(APP_GUIDE_DISMISSED_PREFIX);
    expect(getAppGuideDismissedKey("   ")).toBe(APP_GUIDE_DISMISSED_PREFIX);
    expect(getAppGuideDismissedKey("abc-123")).toBe(
      `${APP_GUIDE_DISMISSED_PREFIX}:abc-123`
    );
    expect(getAppGuideDismissedKey(" user-2 ")).toBe(
      `${APP_GUIDE_DISMISSED_PREFIX}:user-2`
    );
  });

  it("wires the guide into Home & Settings while keeping PinScreen clean (Option 2A)", () => {
    const homeSource = fs.readFileSync(
      path.join(process.cwd(), "src/app/page.tsx"),
      "utf8"
    );
    const settingsSource = fs.readFileSync(
      path.join(process.cwd(), "src/app/settings/page.tsx"),
      "utf8"
    );
    const modalSource = fs.readFileSync(
      path.join(process.cwd(), "src/components/AppGuideModal.tsx"),
      "utf8"
    );
    const pinSource = fs.readFileSync(
      path.join(process.cwd(), "src/components/PinScreen.tsx"),
      "utf8"
    );

    expect(homeSource).toContain("AppGuideModal");
    expect(homeSource).toContain("getAppGuideDismissedKey");
    expect(homeSource).toContain("Δες τι κάνει");
    // Banner appears before the plants.length === 0 JSX branch so brand-new users see it
    expect(homeSource.indexOf("guideBannerVisible &&")).toBeLessThan(
      homeSource.indexOf("plants.length === 0 ? (")
    );

    expect(settingsSource).toContain("AppGuideModal");
    expect(settingsSource).toContain("Τι μπορεί να κάνει η εφαρμογή");

    expect(modalSource).toContain("APP_GUIDE_FEATURES");
    expect(modalSource).toContain("APP_GUIDE_SETTINGS_HINT");
    expect(modalSource).toContain('role="dialog"');
    expect(modalSource).toContain("Escape");

    expect(pinSource).not.toContain("AppGuideModal");
    expect(pinSource).not.toContain("app-guide");
  });

  it("reflects the 10-profile limit in guide, Luffy hints, register route, and cron maxDuration", () => {
    expect(
      APP_GUIDE_FEATURES.some((f) => f.description.includes("έως 10 ξεχωριστά προφίλ"))
    ).toBe(true);
    expect(
      LUFFY_SCREEN_HINTS.settings.some((h) =>
        h.includes("έως 10 ξεχωριστά προφίλ")
      )
    ).toBe(true);

    const registerSource = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/auth/register/route.ts"),
      "utf8"
    );
    expect(registerSource).toContain("${MAX_PROFILES}");
    expect(registerSource).not.toContain("και τα 5 προφίλ");

    const cronSource = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/cron/daily-reminder/route.ts"),
      "utf8"
    );
    expect(cronSource).toContain("export const maxDuration = 60;");
  });
});
