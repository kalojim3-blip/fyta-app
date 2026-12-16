import { describe, expect, it } from "vitest";
import {
  calculateSnoozeDays,
  calculateWateringPlan,
  clampIntervalAdjustment,
  detectSpeciesProfile,
  formatWaterAmount,
  getSeasonForMonth,
  sanitizeCareProfile,
} from "../watering";

describe("watering logic", () => {
  it("detects Greek plant species profiles regardless of accents or casing", () => {
    expect(detectSpeciesProfile("Κάκτος μικρός")).toBe("succulent");
    expect(detectSpeciesProfile("ΑΛΟΗ ΒΕΡΑ")).toBe("succulent");
    expect(detectSpeciesProfile("Βασιλικός")).toBe("thirsty");
    expect(detectSpeciesProfile("Ελιά στο μπαλκόνι")).toBe("mediterranean");
    expect(detectSpeciesProfile("Μονστέρα")).toBe("tropical");
  });

  it("classifies Greek seasons accurately", () => {
    expect(getSeasonForMonth(1)).toBe("winter");
    expect(getSeasonForMonth(4)).toBe("spring");
    expect(getSeasonForMonth(7)).toBe("summer");
    expect(getSeasonForMonth(10)).toBe("autumn");
  });

  it("formats water amount with ml, glasses, and tablespoons for small doses (<= 90 ml)", () => {
    expect(formatWaterAmount(250)).toBe("250 ml · περίπου 1 ποτήρι");
    expect(formatWaterAmount(125)).toBe("125 ml · περίπου ½ ποτήρι");
    expect(formatWaterAmount(375)).toBe("375 ml · περίπου 1½ ποτήρια");
    expect(formatWaterAmount(500)).toBe("500 ml · περίπου 2 ποτήρια");
    expect(formatWaterAmount(40)).toBe(
      "40 ml · λιγότερο από ¼ ποτηριού (3 κουταλιές της σούπας)"
    );
    expect(formatWaterAmount(15)).toBe(
      "15 ml · λιγότερο από ¼ ποτηριού (1 κουταλιά της σούπας)"
    );
    expect(formatWaterAmount(30)).toBe(
      "30 ml · λιγότερο από ¼ ποτηριού (2 κουταλιές της σούπας)"
    );
    expect(formatWaterAmount(60)).toBe(
      "60 ml · περίπου ¼ ποτήρι (4 κουταλιές της σούπας)"
    );
    expect(formatWaterAmount(75)).toBe(
      "75 ml · περίπου ¼ ποτήρι (5 κουταλιές της σούπας)"
    );
    expect(formatWaterAmount(90)).toBe(
      "90 ml · περίπου ¼ ποτήρι (6 κουταλιές της σούπας)"
    );
    expect(formatWaterAmount(95)).toBe("95 ml · περίπου ½ ποτήρι");
    expect(formatWaterAmount(100)).toBe("100 ml · περίπου ½ ποτήρι");
  });

  it("gives conservative water amount and tip when pot has no drainage", () => {
    const springDate = new Date("2026-04-15T10:00:00Z");
    const withDrainage = calculateWateringPlan(
      {
        name: "Μονστέρα",
        potSize: "md",
        hasDrainage: true,
        potMaterial: "plastic",
        location: "indoor",
      },
      springDate
    );

    const withoutDrainage = calculateWateringPlan(
      {
        name: "Μονστέρα",
        potSize: "md",
        hasDrainage: false,
        potMaterial: "plastic",
        location: "indoor",
      },
      springDate
    );

    expect(withoutDrainage.amountMl).toBeLessThan(withDrainage.amountMl);
    expect(withoutDrainage.frequencyDays).toBeGreaterThanOrEqual(
      withDrainage.frequencyDays
    );
    expect(withDrainage.drainageTip).toBeNull();
    expect(withoutDrainage.drainageTip).toContain("χωρίς τρύπες");
  });

  it("scales water amounts monotonically across all 5 pot sizes", () => {
    const springDate = new Date("2026-04-15T10:00:00Z");
    const sizes = ["xs", "sm", "md", "lg", "xl"] as const;
    const amounts = sizes.map(
      (potSize) =>
        calculateWateringPlan(
          {
            name: "Πόθος",
            potSize,
            hasDrainage: true,
            potMaterial: "ceramic",
            location: "indoor",
          },
          springDate
        ).amountMl
    );

    for (let i = 1; i < amounts.length; i++) {
      expect(amounts[i]).toBeGreaterThan(amounts[i - 1]);
    }
  });

  it("waters terracotta balcony plants more frequently in summer than winter", () => {
    const summerDate = new Date("2026-07-15T10:00:00Z");
    const winterDate = new Date("2026-01-15T10:00:00Z");

    const summerBalcony = calculateWateringPlan(
      {
        name: "Γεράνι",
        potSize: "md",
        hasDrainage: true,
        potMaterial: "terracotta",
        location: "balcony",
      },
      summerDate
    );

    const winterBalcony = calculateWateringPlan(
      {
        name: "Γεράνι",
        potSize: "md",
        hasDrainage: true,
        potMaterial: "terracotta",
        location: "balcony",
      },
      winterDate
    );

    expect(summerBalcony.frequencyDays).toBeLessThan(winterBalcony.frequencyDays);
  });

  it("calculates snooze days and clamps interval adjustment safely", () => {
    expect(calculateSnoozeDays(3)).toBe(2);
    expect(calculateSnoozeDays(7)).toBe(3);
    expect(calculateSnoozeDays(15)).toBe(4);
    expect(clampIntervalAdjustment(99)).toBe(14);
    expect(clampIntervalAdjustment(-10)).toBe(-3);
  });

  it("sanitizes careProfile bounds and preserves species watering when renamed", () => {
    const clamped = sanitizeCareProfile({
      speciesProfile: "succulent",
      recognizedSpecies: "Αλόη",
      baseFrequencyDays: 60,
      checkDepthMinCm: 7,
      checkDepthMaxCm: 3,
      waterFactor: 0.2,
      noDrainageSensitivity: "high",
      careTip: "Χρειάζεται πολύ φως.",
    });

    expect(clamped).not.toBeNull();
    expect(clamped!.baseFrequencyDays).toBe(28);
    expect(clamped!.checkDepthMinCm).toBe(3);
    expect(clamped!.checkDepthMaxCm).toBe(7);
    expect(clamped!.waterFactor).toBe(0.55);

    const springDate = new Date("2026-04-15T10:00:00Z");
    const renamedPlan = calculateWateringPlan(
      {
        name: "Το αγαπημένο μου γλαστράκι",
        potSize: "md",
        hasDrainage: true,
        potMaterial: "ceramic",
        location: "indoor",
        careProfile: {
          speciesProfile: "succulent",
          recognizedSpecies: "Αλόη",
          baseFrequencyDays: 16,
          checkDepthMinCm: 5,
          checkDepthMaxCm: 7,
          waterFactor: 0.7,
          noDrainageSensitivity: "high",
          careTip: "Μην το ποτίζετε συχνά.",
        },
      },
      springDate
    );

    expect(renamedPlan.profile).toBe("succulent");
    expect(renamedPlan.frequencyDays).toBe(16);
    expect(renamedPlan.checkDepthLabel).toContain("5–7 εκ.");
    expect(renamedPlan.careTip).toBe("Μην το ποτίζετε συχνά.");

    // Legacy profile without seasonalDepthCm scales dynamically in winter & larger pots
    const winterLgLegacyPlan = calculateWateringPlan(
      {
        name: "Αλόη",
        potSize: "lg",
        hasDrainage: true,
        potMaterial: "terracotta",
        location: "indoor",
        careProfile: {
          speciesProfile: "succulent",
          recognizedSpecies: "Αλόη",
          baseFrequencyDays: 16,
          checkDepthMinCm: 5,
          checkDepthMaxCm: 7,
          waterFactor: 0.7,
          noDrainageSensitivity: "high",
        },
      },
      new Date("2026-01-15T10:00:00Z")
    );
    expect(winterLgLegacyPlan.checkDepthLabel).toContain("12–16 εκ.");
  });

  it("supports seasonal check depths above 10 cm for large pots and scales when pot shrinks", () => {
    const strelitziaCare = {
      speciesProfile: "tropical" as const,
      recognizedSpecies: "Στρελίτσια",
      scientificName: "Strelitzia reginae",
      baseFrequencyDays: 7,
      checkDepthMinCm: 8,
      checkDepthMaxCm: 11,
      seasonalDepthCm: {
        winter: { minCm: 12, maxCm: 15 },
        spring: { minCm: 8, maxCm: 11 },
        summer: { minCm: 6, maxCm: 9 },
        autumn: { minCm: 9, maxCm: 12 },
      },
      waterFactor: 1.0,
      noDrainageSensitivity: "medium" as const,
      evaluatedForPotSize: "lg" as const,
    };

    const winterLg = calculateWateringPlan(
      {
        name: "Στρελίτσια",
        potSize: "lg",
        hasDrainage: true,
        potMaterial: "terracotta",
        location: "indoor",
        careProfile: strelitziaCare,
      },
      new Date("2026-01-15T10:00:00Z")
    );
    expect(winterLg.checkDepthLabel).toBe("Όταν στεγνώσουν τα πρώτα 12–15 εκ. χώματος");

    const summerLg = calculateWateringPlan(
      {
        name: "Στρελίτσια",
        potSize: "lg",
        hasDrainage: true,
        potMaterial: "terracotta",
        location: "indoor",
        careProfile: strelitziaCare,
      },
      new Date("2026-07-15T10:00:00Z")
    );
    expect(summerLg.checkDepthLabel).toBe("Όταν στεγνώσουν τα πρώτα 6–9 εκ. χώματος");

    const winterXs = calculateWateringPlan(
      {
        name: "Στρελίτσια",
        potSize: "xs",
        hasDrainage: true,
        potMaterial: "terracotta",
        location: "indoor",
        careProfile: strelitziaCare,
      },
      new Date("2026-01-15T10:00:00Z")
    );
    expect(winterXs.checkDepthLabel).toBe("Όταν στεγνώσουν τα πρώτα 5–6 εκ. χώματος");
  });

  it("scales no-drainage water dose by sensitivity (high < medium < low)", () => {
    const springDate = new Date("2026-04-15T10:00:00Z");
    const makePlan = (noDrainageSensitivity: "high" | "medium" | "low") =>
      calculateWateringPlan(
        {
          name: "Φυτό",
          potSize: "lg",
          hasDrainage: false,
          potMaterial: "plastic",
          location: "indoor",
          careProfile: {
            speciesProfile: "tropical",
            baseFrequencyDays: 7,
            checkDepthMinCm: 3,
            checkDepthMaxCm: 4,
            waterFactor: 1.0,
            noDrainageSensitivity,
          },
        },
        springDate
      );

    const high = makePlan("high");
    const medium = makePlan("medium");
    const low = makePlan("low");

    expect(high.amountMl).toBeLessThan(medium.amountMl);
    expect(medium.amountMl).toBeLessThan(low.amountMl);
    expect(high.drainageTip).toContain("πολύ μικρή δόση");
  });
});
