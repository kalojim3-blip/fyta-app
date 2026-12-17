import { describe, expect, it } from "vitest";
import { formatGreekShortDate, formatGreekWeekdayDate } from "@/lib/dates";
import { inferLuffyScreenFromPath, LUFFY_SCREEN_HINTS } from "@/lib/luffy";
import { PlantWithMeta } from "@/lib/types";
import {
  buildVacationMailtoUrl,
  buildVacationMessage,
  buildVacationPlan,
  clampVacationDays,
  formatPlantPlaceLabel,
} from "@/lib/vacation";
import { calculateWateringPlan } from "@/lib/watering";

function makePlant(overrides: Partial<PlantWithMeta> = {}): PlantWithMeta {
  const name = overrides.name ?? "Μονστέρα";
  const potSize = overrides.pot_size ?? "md";
  const hasDrainage = overrides.has_drainage ?? true;
  const potMaterial = overrides.pot_material ?? "plastic";
  const location = overrides.location ?? "indoor";
  const plan =
    overrides.plan ??
    calculateWateringPlan(
      {
        name,
        potSize,
        hasDrainage,
        potMaterial,
        location,
      },
      new Date("2026-12-17T10:00:00Z")
    );

  return {
    id: overrides.id ?? "plant-1",
    profile_id: "prof-1",
    name,
    notes: overrides.notes ?? null,
    photo_path: null,
    photo_url: null,
    pot_size: potSize,
    has_drainage: hasDrainage,
    pot_material: potMaterial,
    location,
    room: overrides.room ?? null,
    care_profile: null,
    interval_adjustment_days: 0,
    last_watered_at: "2026-12-10T10:00:00Z",
    next_check_date: overrides.next_check_date ?? "2026-12-20",
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-10T10:00:00Z",
    plan,
    recent_waterings: [],
    days_until_check: 3,
    is_due_today: false,
    is_overdue: false,
  };
}

describe("Phase 15 — Dates & place labels", () => {
  it("formats short and weekday Greek dates cleanly", () => {
    expect(formatGreekShortDate("2026-12-18")).toContain("18");
    const weekday = formatGreekWeekdayDate("2026-12-18");
    expect(weekday).toMatch(/^[Α-ΩΆΈΉΊΌΎΏ]/);
    expect(weekday).toContain("18");
  });

  it("formats room + location without duplicating Μπαλκόνι", () => {
    expect(formatPlantPlaceLabel("indoor", "Σαλόνι")).toBe(
      "Σαλόνι (Εσωτερικός χώρος)"
    );
    expect(formatPlantPlaceLabel("indoor", null)).toBe("Εσωτερικός χώρος");
    expect(formatPlantPlaceLabel("balcony", "Μπαλκόνι")).toBe("Μπαλκόνι");
    expect(formatPlantPlaceLabel("balcony", "Βεράντα")).toBe("Βεράντα (Μπαλκόνι)");
  });

  it("provides Greek Luffy hints and route inference for /vacation", () => {
    expect(inferLuffyScreenFromPath("/vacation")).toBe("vacation");
    expect(LUFFY_SCREEN_HINTS.vacation.length).toBeGreaterThanOrEqual(3);
    expect(LUFFY_SCREEN_HINTS.vacation[0]).toMatch(/[\u0370-\u03FF]/);
  });
});

describe("Phase 15 — Vacation plan calculation (1A / 2A)", () => {
  it("clamps vacation duration safely between 1 and 60 days", () => {
    expect(clampVacationDays(0)).toBe(1);
    expect(clampVacationDays(-5)).toBe(1);
    expect(clampVacationDays(7)).toBe(7);
    expect(clampVacationDays(120)).toBe(60);
    expect(clampVacationDays(Number.NaN)).toBe(7);
  });

  it("groups waterings by day, detects repeat waterings, and separates before-trip & not-needed plants", () => {
    const basilPlan = calculateWateringPlan(
      {
        name: "Βασιλικός",
        potSize: "xs",
        hasDrainage: false,
        potMaterial: "plastic",
        location: "indoor",
      },
      new Date("2026-12-17T10:00:00Z")
    );
    // Δημιουργούμε προβλέψιμη συχνότητα 3 ημερών για επαναλαμβανόμενο πότισμα μέσα σε 7 μέρες
    const basil = makePlant({
      id: "p-basil",
      name: "Βασιλικός",
      pot_size: "xs",
      has_drainage: false,
      location: "indoor",
      room: "Κουζίνα",
      notes: "Μακριά από καλοριφέρ",
      next_check_date: "2026-12-19",
      plan: { ...basilPlan, frequencyDays: 3, amountMl: 60, waterDisplay: "60 ml · περίπου ¼ ποτηριού (4 κουταλιές της σούπας)" },
    });

    const monsteraPlan = calculateWateringPlan(
      {
        name: "Μονστέρα",
        potSize: "md",
        hasDrainage: true,
        potMaterial: "plastic",
        location: "indoor",
      },
      new Date("2026-12-17T10:00:00Z")
    );
    // Λήγει σήμερα -> πάει στο "Πριν φύγετε" και το επόμενο (17 + 5 = 22 Δεκ) μέσα στις διακοπές (18..25)
    const monstera = makePlant({
      id: "p-monstera",
      name: "Μονστέρα",
      room: "Σαλόνι",
      next_check_date: "2026-12-17",
      plan: { ...monsteraPlan, frequencyDays: 5 },
    });

    const cactusPlan = calculateWateringPlan(
      {
        name: "Κάκτος",
        potSize: "sm",
        hasDrainage: true,
        potMaterial: "terracotta",
        location: "balcony",
      },
      new Date("2026-12-17T10:00:00Z")
    );
    // Επόμενος έλεγχος μετά την επιστροφή -> notNeededPlants
    const cactus = makePlant({
      id: "p-cactus",
      name: "Κάκτος",
      location: "balcony",
      next_check_date: "2026-12-30",
      plan: { ...cactusPlan, frequencyDays: 14 },
    });

    const plan = buildVacationPlan([basil, monstera, cactus], {
      todayYmd: "2026-12-17",
      departureDate: "2026-12-18",
      days: 7, // [2026-12-18, 2026-12-25)
    });

    expect(plan.departureDate).toBe("2026-12-18");
    expect(plan.returnDate).toBe("2026-12-25");
    expect(plan.daysCount).toBe(7);

    // Μονστέρα είναι για σήμερα (17 Δεκ) -> beforeTripItems
    expect(plan.beforeTripItems.map((i) => i.plantId)).toEqual(["p-monstera"]);

    // Κάκτος δεν χρειάζεται πότισμα
    expect(plan.notNeededPlants.map((p) => p.id)).toEqual(["p-cactus"]);

    // Μέσα στις διακοπές:
    // Βασιλικός: 19 Δεκ (1η φορά) και 22 Δεκ (ξανά!)
    // Μονστέρα: 22 Δεκ (1η φορά, μετά το 17+5)
    expect(plan.days.map((d) => d.date)).toEqual(["2026-12-19", "2026-12-22"]);
    expect(plan.days[0].items).toHaveLength(1);
    expect(plan.days[0].items[0].isRepeatDuringTrip).toBe(false);
    expect(plan.days[0].items[0].drainageWarning).toContain("χωρίς τρύπες");
    expect(plan.days[0].items[0].notes).toBe("Μακριά από καλοριφέρ");

    expect(plan.days[1].items).toHaveLength(2);
    const repeatBasil = plan.days[1].items.find((i) => i.plantId === "p-basil");
    expect(repeatBasil?.isRepeatDuringTrip).toBe(true);

    expect(plan.totalWaterings).toBe(3);
    expect(plan.uniquePlantsCount).toBe(2);
  });

  it("handles trips with zero waterings cleanly", () => {
    const cactus = makePlant({
      id: "p-cactus",
      name: "Κάκτος",
      next_check_date: "2027-01-05",
    });

    const plan = buildVacationPlan([cactus], {
      todayYmd: "2026-12-17",
      departureDate: "2026-12-18",
      days: 5,
    });

    expect(plan.totalWaterings).toBe(0);
    expect(plan.days).toEqual([]);
    expect(plan.notNeededPlants).toHaveLength(1);

    const msg = buildVacationMessage(plan, { ownerName: "Δημήτρης" });
    expect(msg).toContain("Κανένα φυτό δεν χρειάζεται πότισμα");
    expect(msg).toContain("Από: Δημήτρης");
    expect(msg).not.toContain("💡 3 απλοί κανόνες:");
  });
});

describe("Phase 15 — Vacation message formatting & mailto", () => {
  it("formats a day-by-day Greek message with tablespoons, drainage warning, notes, and optional before-trip items", () => {
    const basilPlan = calculateWateringPlan(
      {
        name: "Βασιλικός",
        potSize: "xs",
        hasDrainage: false,
        potMaterial: "plastic",
        location: "indoor",
      },
      new Date("2026-12-17T10:00:00Z")
    );
    const basil = makePlant({
      id: "p-basil",
      name: "Βασιλικός",
      pot_size: "xs",
      has_drainage: false,
      room: "Κουζίνα",
      notes: "Λίγο νερό τη φορά",
      next_check_date: "2026-12-19",
      plan: {
        ...basilPlan,
        frequencyDays: 4,
        amountMl: 60,
        waterDisplay: "60 ml · περίπου ¼ ποτηριού (4 κουταλιές της σούπας)",
      },
    });
    const aloe = makePlant({
      id: "p-aloe",
      name: "Αλόη",
      next_check_date: "2026-12-17",
    });

    const plan = buildVacationPlan([basil, aloe], {
      todayYmd: "2026-12-17",
      departureDate: "2026-12-18",
      days: 4,
    });

    const msgWithoutBefore = buildVacationMessage(plan, {
      includeBeforeTrip: false,
      ownerName: "Μαρία",
    });
    expect(msgWithoutBefore).toContain("🌿 Οδηγός ποτίσματος φυτών");
    expect(msgWithoutBefore).toContain("👤 Από: Μαρία");
    expect(msgWithoutBefore).toContain("Βασιλικός — Κουζίνα (Εσωτερικός χώρος)");
    expect(msgWithoutBefore).toContain("4 κουταλιές της σούπας");
    expect(msgWithoutBefore).toContain("γλάστρα χωρίς τρύπες");
    expect(msgWithoutBefore).toContain("Λίγο νερό τη φορά");
    expect(msgWithoutBefore).toContain("Δεν χρειάζονται πότισμα όσο λείπω: Αλόη");
    expect(msgWithoutBefore).toContain("💡 3 απλοί κανόνες:");
    expect(msgWithoutBefore).not.toContain("Σήμερα / Πριν την αναχώρηση");

    const msgWithBefore = buildVacationMessage(plan, {
      includeBeforeTrip: true,
    });
    expect(msgWithBefore).toContain("📆 Σήμερα / Πριν την αναχώρηση");
    expect(msgWithBefore).toContain("• Αλόη");

    const mailto = buildVacationMailtoUrl(plan, msgWithoutBefore);
    expect(mailto.startsWith("mailto:?subject=")).toBe(true);
    expect(mailto).toContain("&body=");
    expect(decodeURIComponent(mailto)).toContain("Οδηγός ποτίσματος φυτών");
  });
});
