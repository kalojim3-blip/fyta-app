import { describe, expect, it } from "vitest";
import { buildDuePlantReminders } from "@/lib/notifications";
import {
  isMissingRoomColumnError,
  validateAndParsePlantPayload,
} from "@/lib/plants-server";
import {
  countPlantsWithoutRoom,
  extractPlantRooms,
  getDistinctRoomBadge,
  matchesRoomFilter,
  normalizePlantRoom,
  UNASSIGNED_ROOM_FILTER,
  validateUndoSnapshots,
} from "@/lib/rooms";
import { PlantRow } from "@/lib/types";

function makePlantRow(overrides: Partial<PlantRow> = {}): PlantRow {
  return {
    id: "p1",
    name: "Μονστέρα",
    notes: null,
    photo_path: null,
    pot_size: "md",
    has_drainage: true,
    pot_material: "plastic",
    location: "indoor",
    room: null,
    care_profile: null,
    interval_adjustment_days: 0,
    last_watered_at: null,
    next_check_date: "2026-12-15",
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
    ...overrides,
  };
}

describe("Phase 12 — Rooms/Spots helpers", () => {
  it("normalizes room strings and limits length to 40 chars", () => {
    expect(normalizePlantRoom("   Σαλόνι   ")).toBe("Σαλόνι");
    expect(normalizePlantRoom("  Δίπλα   στο   παράθυρο  ")).toBe(
      "Δίπλα στο παράθυρο"
    );
    expect(normalizePlantRoom("   ")).toBeNull();
    expect(normalizePlantRoom(null)).toBeNull();
    expect(normalizePlantRoom("α".repeat(60))).toHaveLength(40);
  });

  it("extracts unique rooms case-insensitively with preset priority and counts", () => {
    const rooms = extractPlantRooms([
      { room: "Κήπος" },
      { room: "σαλόνι" },
      { room: "Σαλόνι" },
      { room: "Μπαλκόνι" },
      { room: "Αποθήκη" },
      { room: null },
      { room: "   " },
    ]);

    expect(rooms).toEqual([
      { room: "σαλόνι", count: 2 },
      { room: "Μπαλκόνι", count: 1 },
      { room: "Αποθήκη", count: 1 },
      { room: "Κήπος", count: 1 },
    ]);
    expect(
      countPlantsWithoutRoom([{ room: null }, { room: "  " }, { room: "Σαλόνι" }])
    ).toBe(2);
  });

  it("filters plants by room or unassigned status", () => {
    const livingRoom = { room: "Σαλόνι" };
    const none = { room: null };

    expect(matchesRoomFilter(livingRoom, "all")).toBe(true);
    expect(matchesRoomFilter(none, "all")).toBe(true);
    expect(matchesRoomFilter(livingRoom, "σαλόνι")).toBe(true);
    expect(matchesRoomFilter(none, "σαλόνι")).toBe(false);
    expect(matchesRoomFilter(none, UNASSIGNED_ROOM_FILTER)).toBe(true);
    expect(matchesRoomFilter(livingRoom, UNASSIGNED_ROOM_FILTER)).toBe(false);
  });

  it("avoids duplicate balcony badge while showing distinct room badges", () => {
    expect(getDistinctRoomBadge("balcony", "Μπαλκόνι")).toBeNull();
    expect(getDistinctRoomBadge("balcony", "μπαλκόνι")).toBeNull();
    expect(getDistinctRoomBadge("indoor", "Σαλόνι")).toBe("Σαλόνι");
    expect(getDistinctRoomBadge("balcony", "Βεράντα")).toBe("Βεράντα");
  });
});

describe("Phase 12 — Undo snapshots validation", () => {
  it("accepts single and multiple valid snapshots and clamps adjustment", () => {
    const res = validateUndoSnapshots([
      {
        plantId: "p1",
        logId: "log-1",
        previousLastWateredAt: "2026-12-10T09:00:00.000Z",
        previousNextCheckDate: "2026-12-17",
        previousIntervalAdjustmentDays: 25,
      },
      {
        plantId: "p2",
        logId: null,
        previousLastWateredAt: null,
        previousNextCheckDate: "2026-12-17",
        previousIntervalAdjustmentDays: 0,
      },
    ]);

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.snapshots).toHaveLength(2);
      expect(res.snapshots[0].previousIntervalAdjustmentDays).toBe(14);
      expect(res.snapshots[1].logId).toBeNull();
    }
  });

  it("rejects empty arrays, invalid dates, and missing plantId", () => {
    expect(validateUndoSnapshots([]).ok).toBe(false);
    expect(validateUndoSnapshots(null).ok).toBe(false);
    expect(
      validateUndoSnapshots([
        {
          plantId: "",
          logId: null,
          previousLastWateredAt: null,
          previousNextCheckDate: "2026-12-17",
          previousIntervalAdjustmentDays: 0,
        },
      ]).ok
    ).toBe(false);
    expect(
      validateUndoSnapshots([
        {
          plantId: "p1",
          logId: null,
          previousLastWateredAt: null,
          previousNextCheckDate: "invalid-date",
          previousIntervalAdjustmentDays: 0,
        },
      ]).ok
    ).toBe(false);
  });
});

describe("Phase 12 — Plant payload & reminders with room", () => {
  it("parses optional room field cleanly and detects missing column errors", () => {
    const withRoom = validateAndParsePlantPayload({
      name: "Πόθος",
      pot_size: "md",
      pot_material: "plastic",
      location: "indoor",
      has_drainage: true,
      room: "  Σαλόνι  ",
    });
    expect(withRoom.ok).toBe(true);
    if (withRoom.ok) {
      expect(withRoom.data.hasRoomField).toBe(true);
      expect(withRoom.data.room).toBe("Σαλόνι");
    }

    const withoutRoom = validateAndParsePlantPayload({
      name: "Πόθος",
      pot_size: "md",
      pot_material: "plastic",
      location: "indoor",
      has_drainage: true,
    });
    expect(withoutRoom.ok).toBe(true);
    if (withoutRoom.ok) {
      expect(withoutRoom.data.hasRoomField).toBe(false);
      expect(withoutRoom.data.room).toBeNull();
    }

    expect(
      isMissingRoomColumnError({
        code: "42703",
        message: 'column "room" of relation "plants" does not exist',
      })
    ).toBe(true);
    expect(
      isMissingRoomColumnError({
        code: "42703",
        message: 'column "avatar_icon" does not exist',
      })
    ).toBe(false);
  });

  it("includes distinct room label in due reminders without duplicating location", () => {
    const now = new Date("2026-12-17T10:00:00Z");
    const reminders = buildDuePlantReminders(
      [
        makePlantRow({ id: "p1", name: "Αλόη", location: "indoor", room: "Σαλόνι" }),
        makePlantRow({ id: "p2", name: "Ελιά", location: "balcony", room: "Μπαλκόνι" }),
        makePlantRow({ id: "p3", name: "Κάκτος", location: "indoor", room: null }),
      ],
      now
    );

    const byId = Object.fromEntries(reminders.map((r) => [r.id, r]));
    expect(byId.p1.locationLabel).toBe("Εσωτερικός χώρος · Σαλόνι");
    expect(byId.p2.locationLabel).toBe("Μπαλκόνι");
    expect(byId.p3.locationLabel).toBe("Εσωτερικός χώρος");
  });
});
