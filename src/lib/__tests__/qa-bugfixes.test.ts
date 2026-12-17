import { describe, expect, it } from "vitest";
import {
  checkLoginRateLimit,
  clearFailedLogins,
  recordFailedLogin,
} from "@/lib/auth";
import { encodeMimeHeader } from "@/lib/gmail-smtp";
import { buildDailyReminderEmail, buildPushPayload } from "@/lib/notifications";
import { resolveInstallCardMode } from "@/lib/pwa-install";
import {
  buildVacationMailtoUrl,
  buildVacationMessage,
  buildVacationPlan,
} from "@/lib/vacation";
import {
  calculateWateringPlan,
  clampIntervalAdjustment,
  didCareProfileWateringChange,
  formatWaterAmount,
  normalizePlantName,
} from "@/lib/watering";
import { PlantCareProfile, PlantWithMeta } from "@/lib/types";

function makeTestPlant(overrides: Partial<PlantWithMeta> = {}): PlantWithMeta {
  const name = overrides.name ?? "Μονστέρα";
  const plan =
    overrides.plan ??
    calculateWateringPlan(
      {
        name,
        potSize: "md",
        hasDrainage: true,
        potMaterial: "plastic",
        location: "indoor",
      },
      new Date("2026-12-17T10:00:00Z")
    );
  return {
    id: overrides.id ?? "p-qa-1",
    profile_id: "prof-1",
    name,
    notes: null,
    photo_path: null,
    photo_url: null,
    pot_size: "md",
    has_drainage: true,
    pot_material: "plastic",
    location: "indoor",
    room: null,
    care_profile: null,
    interval_adjustment_days: 0,
    last_watered_at: "2026-12-10T10:00:00Z",
    next_check_date: overrides.next_check_date ?? "2026-12-17",
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-10T10:00:00Z",
    plan,
    recent_waterings: [],
    days_until_check: 0,
    is_due_today: true,
    is_overdue: false,
    ...overrides,
  };
}

describe("QA regression bugfixes", () => {
  it("locks out after 5 consecutive failed PIN attempts and clears cleanly", () => {
    const key = `qa-test-key-${Date.now()}`;
    clearFailedLogins(key);

    for (let i = 0; i < 4; i += 1) {
      recordFailedLogin(key);
      expect(checkLoginRateLimit(key).allowed).toBe(true);
    }

    recordFailedLogin(key);
    const locked = checkLoginRateLimit(key);
    expect(locked.allowed).toBe(false);
    expect(locked.retryAfterSeconds).toBeGreaterThan(0);

    clearFailedLogins(key);
    expect(checkLoginRateLimit(key).allowed).toBe(true);
  });

  it("handles NaN safely in clampIntervalAdjustment and formatWaterAmount", () => {
    expect(clampIntervalAdjustment(Number.NaN)).toBe(0);
    expect(clampIntervalAdjustment(Infinity)).toBe(0);
    expect(formatWaterAmount(Number.NaN)).toContain("15 ml");
  });

  it("matches Greek plant names and rooms regardless of accents (tonoi)", () => {
    expect(normalizePlantName("Μονστέρα")).toBe("μονστερα");
    expect(normalizePlantName("Σαλόνι")).toBe("σαλονι");
    expect(normalizePlantName("Μονστέρα").includes(normalizePlantName("μονστερα"))).toBe(
      true
    );
  });

  it("ignores lastDiagnosis-only changes in didCareProfileWateringChange", () => {
    const base: PlantCareProfile = {
      speciesProfile: "tropical",
      recognizedSpecies: "Μονστέρα",
      baseFrequencyDays: 6,
      checkDepthMinCm: 3,
      checkDepthMaxCm: 4,
      waterFactor: 1,
      noDrainageSensitivity: "medium",
    };

    const withDiagnosis: PlantCareProfile = {
      ...base,
      lastDiagnosis: {
        plantVisible: true,
        severity: "mild",
        title: "Ξηρές άκρες",
        summary: "Ήπια ξήρανση στα φύλλα λόγω χαμηλής υγρασίας.",
        likelyCauses: ["Ξηρός αέρας"],
        rescueSteps: ["Ψεκασμός φύλλων"],
        whatToAvoid: ["Μην το βάζετε δίπλα σε καλοριφέρ"],
        diagnosedAt: "2026-12-17T10:00:00Z",
      },
    };

    expect(didCareProfileWateringChange(base, withDiagnosis)).toBe(false);
    expect(
      didCareProfileWateringChange(base, { ...base, baseFrequencyDays: 9 })
    ).toBe(true);
  });

  it("avoids repeating before-trip plants in not-needed section of vacation message and caps mailto length", () => {
    const aloe = makeTestPlant({
      id: "p-aloe",
      name: "Αλόη",
      next_check_date: "2026-12-17",
      plan: {
        ...makeTestPlant().plan,
        frequencyDays: 10,
      },
    });
    const basil = makeTestPlant({
      id: "p-basil",
      name: "Βασιλικός",
      next_check_date: "2026-12-19",
      plan: {
        ...makeTestPlant().plan,
        frequencyDays: 3,
      },
    });

    const plan = buildVacationPlan([aloe, basil], {
      todayYmd: "2026-12-17",
      departureDate: "2026-12-18",
      days: 4,
    });

    const msgWithBefore = buildVacationMessage(plan, { includeBeforeTrip: true });
    expect(msgWithBefore).toContain("📆 Σήμερα / Πριν την αναχώρηση");
    expect(msgWithBefore).toContain("• Αλόη");
    expect(msgWithBefore).not.toContain("Δεν χρειάζονται πότισμα όσο λείπω: Αλόη");

    const hugeMessage = Array.from({ length: 40 }, () => msgWithBefore).join("\n");
    const mailto = buildVacationMailtoUrl(plan, hugeMessage);
    expect(mailto.length).toBeLessThanOrEqual(1800);
    expect(decodeURIComponent(mailto)).toContain("πρόχειρο");
  });

  it("folds RFC 2047 MIME headers into <=75 char encoded words and strips CRLF", () => {
    const longGreek =
      "Τα Φυτά μου — 5 φυτά για έλεγχο σήμερα με πολύ μεγάλο τίτλο και ειδοποίηση καύσωνα στη Θεσσαλονίκη\r\nBcc: evil@example.com";
    const encoded = encodeMimeHeader(longGreek);
    expect(encoded).not.toContain("\r\nBcc:");
    const parts = encoded.split("\r\n ");
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) {
      expect(part.length).toBeLessThanOrEqual(75);
      expect(part).toMatch(/^=\?UTF-8\?B\?.*\?=$/);
    }
  });

  it("detects iOS in-app browser mode separately from standard iOS Safari", () => {
    expect(
      resolveInstallCardMode({
        isInstalled: false,
        hasNativePrompt: false,
        isIos: true,
        isAndroidInApp: false,
        isIosInApp: true,
      })
    ).toBe("ios_in_app");
  });

  it("builds weather-only email and push when 0 plants are due during extreme weather", () => {
    const alert = {
      kind: "heatwave" as const,
      timeframe: "today" as const,
      city: "thessaloniki" as const,
      cityLabel: "Θεσσαλονίκη",
      temperatureC: 39,
      todayMaxC: 39,
      todayMinC: 25,
      title: "Καύσωνας 39°C",
      shortBanner: "Καύσωνας 39°C στη Θεσσαλονίκη",
      tips: ["Μετακινήστε τα φυτά μπαλκονιού σε σκιερό σημείο."],
    };

    const email = buildDailyReminderEmail([], {
      appUrl: "https://fyta-app.vercel.app",
      dateLabel: "17 Ιουλ 2026",
      profileName: "Μαρία",
      weatherAlert: alert,
    });
    expect(email.subject).toContain("Καύσωνας 39°C");
    expect(email.html).toContain("φυτά μπαλκονιού");

    const push = buildPushPayload([], {
      profileName: "Μαρία",
      weatherAlert: alert,
    });
    expect(push.title).toContain("Μαρία: Καύσωνας 39°C");
    expect(push.tag).toBe("fyta-weather-alert");
  });
});
