import { describe, expect, it } from "vitest";
import {
  calculateSnoozeDays,
  calculateWateringPlan,
  clampIntervalAdjustment,
  detectSpeciesProfile,
  formatWaterAmount,
  getSeasonForMonth,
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

  it("formats water amount with both ml and glasses", () => {
    expect(formatWaterAmount(250)).toBe("250 ml · περίπου 1 ποτήρι");
    expect(formatWaterAmount(125)).toBe("125 ml · περίπου ½ ποτήρι");
    expect(formatWaterAmount(375)).toBe("375 ml · περίπου 1½ ποτήρια");
    expect(formatWaterAmount(500)).toBe("500 ml · περίπου 2 ποτήρια");
    expect(formatWaterAmount(40)).toBe("40 ml · λιγότερο από ¼ ποτηριού");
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
});
