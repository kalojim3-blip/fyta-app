import { describe, expect, it } from "vitest";
import { addDaysToDateString, diffDays, getAthensToday } from "../dates";

describe("date helpers", () => {
  it("adds days across month and year boundaries cleanly", () => {
    expect(addDaysToDateString("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDaysToDateString("2026-02-27", 2)).toBe("2026-03-01");
  });

  it("computes signed day differences accurately", () => {
    expect(diffDays("2026-04-10", "2026-04-10")).toBe(0);
    expect(diffDays("2026-04-10", "2026-04-14")).toBe(4);
    expect(diffDays("2026-04-10", "2026-04-08")).toBe(-2);
  });

  it("formats Athens date as YYYY-MM-DD", () => {
    const today = getAthensToday(new Date("2026-06-01T22:30:00Z"));
    // 22:30 UTC in summer (UTC+3) is 01:30 next day in Athens
    expect(today).toBe("2026-06-02");
  });
});
