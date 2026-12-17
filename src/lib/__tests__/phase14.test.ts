import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildDailyReminderEmail,
  buildPushPayload,
} from "@/lib/notifications";
import { isMissingWeatherCityColumnError } from "@/lib/profiles-server";
import {
  computeSeasonalCareTips,
  isWithinPeriodicWindow,
} from "@/lib/seasonal-care";
import {
  DEFAULT_WEATHER_CITY,
  getWeatherCityOption,
  isValidWeatherCityInput,
  resolveWeatherCity,
  WEATHER_CITY_OPTIONS,
  WeatherAlert,
} from "@/lib/types";
import { calculateWateringPlan } from "@/lib/watering";
import {
  clearWeatherCacheForTests,
  evaluateWeatherAlert,
  fetchWeatherForecastForCity,
  FROST_THRESHOLD_C,
  HEATWAVE_THRESHOLD_C,
  parseOpenMeteoDailyResponse,
} from "@/lib/weather";

describe("Phase 14 — Weather cities & profile validation", () => {
  it("lists Thessaloniki, Athens, and Komotini in the exact order with no default badge", () => {
    expect(WEATHER_CITY_OPTIONS.map((c) => c.value)).toEqual([
      "thessaloniki",
      "athens",
      "komotini",
    ]);
    expect(WEATHER_CITY_OPTIONS.map((c) => c.label)).toEqual([
      "Θεσσαλονίκη",
      "Αθήνα",
      "Κομοτηνή",
    ]);
    expect(WEATHER_CITY_OPTIONS.every((c) => !c.isDefault)).toBe(true);
    expect(DEFAULT_WEATHER_CITY).toBe("thessaloniki");
  });

  it("resolves Greek and Latin city names safely with Thessaloniki fallback", () => {
    expect(resolveWeatherCity("komotini")).toBe("komotini");
    expect(resolveWeatherCity("Κομοτηνή")).toBe("komotini");
    expect(resolveWeatherCity("thessaloniki")).toBe("thessaloniki");
    expect(resolveWeatherCity("Θεσσαλονίκη")).toBe("thessaloniki");
    expect(resolveWeatherCity("ATHENS")).toBe("athens");
    expect(resolveWeatherCity("Αθήνα")).toBe("athens");
    expect(resolveWeatherCity("unknown")).toBe("thessaloniki");
    expect(resolveWeatherCity(null)).toBe("thessaloniki");

    expect(isValidWeatherCityInput("")).toBe(false);
    expect(isValidWeatherCityInput("komotini")).toBe(true);
    expect(isValidWeatherCityInput("Thessaloniki")).toBe(true);
    expect(isValidWeatherCityInput("Αθήνα")).toBe(true);
    expect(isValidWeatherCityInput("patras")).toBe(false);
    expect(isValidWeatherCityInput(123)).toBe(false);
    expect(getWeatherCityOption("thessaloniki").label).toBe("Θεσσαλονίκη");
  });

  it("detects missing weather_city column errors cleanly", () => {
    expect(
      isMissingWeatherCityColumnError({
        code: "42703",
        message: 'column "weather_city" of relation "profiles" does not exist',
      })
    ).toBe(true);
    expect(
      isMissingWeatherCityColumnError({
        code: "PGRST204",
        message: "Could not find the 'weather_city' column of 'profiles' in the schema cache",
      })
    ).toBe(true);
    expect(
      isMissingWeatherCityColumnError({
        code: "42703",
        message: 'column "avatar_icon" does not exist',
      })
    ).toBe(false);
  });
});

describe("Phase 14 — Open-Meteo parsing, thresholds & caching", () => {
  beforeEach(() => {
    clearWeatherCacheForTests();
  });

  it("parses valid Open-Meteo 2-day daily response and rejects malformed payloads", () => {
    const parsed = parseOpenMeteoDailyResponse("athens", {
      daily: {
        temperature_2m_max: [37.4, 33.1],
        temperature_2m_min: [24.2, 22.8],
      },
    });
    expect(parsed).not.toBeNull();
    expect(parsed!.city).toBe("athens");
    expect(parsed!.todayMaxC).toBe(37.4);
    expect(parsed!.todayMinC).toBe(24.2);
    expect(parsed!.tomorrowMaxC).toBe(33.1);
    expect(parsed!.tomorrowMinC).toBe(22.8);

    // 1-day fallback
    const singleDay = parseOpenMeteoDailyResponse("komotini", {
      daily: {
        temperature_2m_max: [18],
        temperature_2m_min: [7],
      },
    });
    expect(singleDay?.tomorrowMaxC).toBe(18);
    expect(singleDay?.tomorrowMinC).toBe(7);

    expect(parseOpenMeteoDailyResponse("komotini", null)).toBeNull();
    expect(parseOpenMeteoDailyResponse("komotini", { daily: {} })).toBeNull();
  });

  it("returns null in mild weather and alerts only at >= 36°C or <= 4°C", () => {
    const mild = evaluateWeatherAlert({
      city: "komotini",
      todayMaxC: HEATWAVE_THRESHOLD_C - 0.5,
      todayMinC: FROST_THRESHOLD_C + 0.5,
      tomorrowMaxC: 29,
      tomorrowMinC: 15,
      fetchedAt: 1,
    });
    expect(mild).toBeNull();

    const heatToday = evaluateWeatherAlert({
      city: "athens",
      todayMaxC: 36,
      todayMinC: 24,
      tomorrowMaxC: 34,
      tomorrowMinC: 23,
      fetchedAt: 1,
    });
    expect(heatToday?.kind).toBe("heatwave");
    expect(heatToday?.timeframe).toBe("today");
    expect(heatToday?.temperatureC).toBe(36);
    expect(heatToday?.title).toContain("Καύσωνας");
    expect(heatToday?.title).toContain("Αθήνα");

    const frostTomorrow = evaluateWeatherAlert({
      city: "thessaloniki",
      todayMaxC: 11,
      todayMinC: 5,
      tomorrowMaxC: 9,
      tomorrowMinC: 3.6,
      fetchedAt: 1,
    });
    expect(frostTomorrow?.kind).toBe("frost");
    expect(frostTomorrow?.timeframe).toBe("tomorrow");
    expect(frostTomorrow?.temperatureC).toBe(4);
    expect(frostTomorrow?.title).toContain("Παγωνιά");
    expect(frostTomorrow?.title).toContain("Θεσσαλονίκη");
  });

  it("caches Open-Meteo forecasts for 3 hours and returns null on network errors", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        daily: {
          temperature_2m_max: [25, 26],
          temperature_2m_min: [14, 15],
        },
      }),
    });

    const first = await fetchWeatherForecastForCity("komotini", {
      fetchImpl: fetchMock as unknown as typeof fetch,
      nowMs: 1_000_000,
    });
    const second = await fetchWeatherForecastForCity("komotini", {
      fetchImpl: fetchMock as unknown as typeof fetch,
      nowMs: 1_000_000 + 60_000,
    });
    expect(first?.todayMaxC).toBe(25);
    expect(second?.todayMaxC).toBe(25);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    clearWeatherCacheForTests();
    const failFetch = vi.fn().mockRejectedValue(new Error("network down"));
    const failed = await fetchWeatherForecastForCity("athens", {
      fetchImpl: failFetch as unknown as typeof fetch,
    });
    expect(failed).toBeNull();
  });
});

describe("Phase 14 — Seasonal fertilizing & pot rotation tips (3B + rotation)", () => {
  it("never triggers fertilizing tip on watering cards in winter or late autumn, and covers every cycle in spring/summer", () => {
    // Χειμώνας -> fertilizingTip πάντα null, αλλά rotationTip εμφανίζεται στον κύκλο του
    const winterPlan = calculateWateringPlan(
      {
        name: "Μονστέρα",
        potSize: "md",
        hasDrainage: true,
        potMaterial: "plastic",
        location: "indoor",
      },
      new Date("2026-12-17T10:00:00Z")
    );
    expect(winterPlan.fertilizingTip).toBeNull();
    expect(winterPlan.fertilizingSchedule).toContain("Χειμώνας");
    expect(winterPlan.rotationSchedule).toContain("Μισή στροφή");

    // Έλεγχος ότι σε ένα πλήρες καλοκαιρινό παράθυρο 21 ημερών, κάθε φυτό με frequency 6 ημ.
    // πετυχαίνει τη συμβουλή λίπανσης τουλάχιστον 1 φορά (χωρίς να χάνει κύκλο).
    let hits = 0;
    for (let day = 1; day <= 21; day += 1) {
      const ymd = `2026-06-${String(day).padStart(2, "0")}`;
      const res = computeSeasonalCareTips({
        profile: "tropical",
        location: "indoor",
        season: "summer",
        month: 6,
        todayYmd: ymd,
        frequencyDays: 6,
      });
      if (res.fertilizingTip) hits += 1;
    }
    expect(hits).toBe(6);

    // Οκτώβριος -> fertilizingTip null, Σεπτέμβριος -> διαθέσιμο ήπιο λίπασμα
    const oct = computeSeasonalCareTips({
      profile: "mediterranean",
      location: "balcony",
      season: "autumn",
      month: 10,
      todayYmd: "2026-10-15",
      frequencyDays: 28,
    });
    expect(oct.fertilizingTip).toBeNull();

    const sep = computeSeasonalCareTips({
      profile: "mediterranean",
      location: "balcony",
      season: "autumn",
      month: 9,
      todayYmd: "2026-09-01",
      frequencyDays: 28,
    });
    expect(sep.fertilizingTip).toContain("Τελευταίο ήπιο λίπασμα");

    expect(isWithinPeriodicWindow("2026-05-01", 14, 14)).toBe(true);
  });
});

describe("Phase 14 — Weather alerts inside daily reminder emails & push payloads", () => {
  const sampleDue = [
    {
      id: "p1",
      name: "Βασιλικός",
      daysOverdue: 0,
      checkDepthLabel: "Μόλις στεγνώσει η επιφάνεια",
      waterDisplay: "180 ml · περίπου ¾ ποτηριού",
      amountMl: 180,
      drainageTip: null,
      locationLabel: "Μπαλκόνι",
      potSizeLabel: "Μικρή (11–15 εκ.)",
      hasDrainage: true,
    },
  ];

  const heatAlert: WeatherAlert = {
    kind: "heatwave",
    timeframe: "today",
    city: "komotini",
    cityLabel: "Κομοτηνή",
    temperatureC: 39,
    todayMaxC: 39,
    todayMinC: 24,
    title: "Καύσωνας σήμερα (39°C · Κομοτηνή)",
    shortBanner: "Προσοχή: Καύσωνας 39°C (Κομοτηνή)",
    tips: ["Σκιά το μεσημέρι", "Πότισμα πρωί ή βράδυ"],
  };

  it("includes weather alert block in email and push only when weatherAlert is provided", () => {
    const plainEmail = buildDailyReminderEmail(sampleDue, {
      appUrl: "https://fyta-app.vercel.app",
      dateLabel: "17 Δεκ 2026",
      profileName: "Δημήτρης",
    });
    expect(plainEmail.text).not.toContain("Καύσωνας");
    expect(plainEmail.html).not.toContain("Καύσωνας");

    const alertEmail = buildDailyReminderEmail(sampleDue, {
      appUrl: "https://fyta-app.vercel.app",
      dateLabel: "17 Δεκ 2026",
      profileName: "Δημήτρης",
      weatherAlert: heatAlert,
    });
    expect(alertEmail.text).toContain("Καύσωνας σήμερα (39°C · Κομοτηνή)");
    expect(alertEmail.html).toContain("Καύσωνας σήμερα (39°C · Κομοτηνή)");
    expect(alertEmail.html).toContain("Σκιά το μεσημέρι");

    const plainPush = buildPushPayload(sampleDue, { profileName: "Δημήτρης" });
    expect(plainPush.body).not.toContain("Καύσωνας");

    const alertPush = buildPushPayload(sampleDue, {
      profileName: "Δημήτρης",
      weatherAlert: heatAlert,
    });
    expect(alertPush.body).toContain("Προσοχή: Καύσωνας 39°C (Κομοτηνή)");
  });
});
