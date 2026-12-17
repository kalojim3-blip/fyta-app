import {
  LOCATION_LABELS,
  PlantLocation,
  PlantUndoSnapshot,
} from "./types";
import { clampIntervalAdjustment } from "./watering";

export const MAX_ROOM_LENGTH = 40;
export const UNASSIGNED_ROOM_FILTER = "__none__";

export const ROOM_SUGGESTIONS = [
  "Σαλόνι",
  "Κουζίνα",
  "Υπνοδωμάτιο",
  "Μπαλκόνι",
  "Γραφείο",
  "Μπάνιο",
  "Χολ",
  "Βεράντα",
] as const;

export function normalizePlantRoom(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const collapsed = raw.trim().replace(/\s+/g, " ").slice(0, MAX_ROOM_LENGTH).trim();
  return collapsed.length > 0 ? collapsed : null;
}

export function getRoomCompareKey(room: string): string {
  return room.trim().toLocaleLowerCase("el-GR");
}

export function extractPlantRooms(
  plants: ReadonlyArray<{ room?: string | null }>
): Array<{ room: string; count: number }> {
  const byKey = new Map<string, { room: string; count: number }>();

  for (const plant of plants) {
    const normalized = normalizePlantRoom(plant.room);
    if (!normalized) continue;
    const key = getRoomCompareKey(normalized);
    const existing = byKey.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      byKey.set(key, { room: normalized, count: 1 });
    }
  }

  const presetOrder = new Map<string, number>(
    ROOM_SUGGESTIONS.map((name, idx) => [getRoomCompareKey(name), idx])
  );

  return Array.from(byKey.values()).sort((a, b) => {
    const aIdx = presetOrder.get(getRoomCompareKey(a.room));
    const bIdx = presetOrder.get(getRoomCompareKey(b.room));
    if (aIdx !== undefined && bIdx !== undefined) return aIdx - bIdx;
    if (aIdx !== undefined) return -1;
    if (bIdx !== undefined) return 1;
    return a.room.localeCompare(b.room, "el");
  });
}

export function countPlantsWithoutRoom(
  plants: ReadonlyArray<{ room?: string | null }>
): number {
  let count = 0;
  for (const plant of plants) {
    if (normalizePlantRoom(plant.room) === null) {
      count += 1;
    }
  }
  return count;
}

export function matchesRoomFilter(
  plant: { room?: string | null },
  filter: string
): boolean {
  if (!filter || filter === "all") return true;
  const normalized = normalizePlantRoom(plant.room);
  if (filter === UNASSIGNED_ROOM_FILTER) {
    return normalized === null;
  }
  if (!normalized) return false;
  return getRoomCompareKey(normalized) === getRoomCompareKey(filter);
}

export function getDistinctRoomBadge(
  location: PlantLocation,
  room?: string | null
): string | null {
  const normalized = normalizePlantRoom(room);
  if (!normalized) return null;
  if (getRoomCompareKey(normalized) === getRoomCompareKey(LOCATION_LABELS[location])) {
    return null;
  }
  return normalized;
}

export function validateUndoSnapshots(
  raw: unknown
): { ok: true; snapshots: PlantUndoSnapshot[] } | { ok: false; error: string } {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 100) {
    return { ok: false, error: "Δεν υπάρχουν έγκυρα στοιχεία για αναίρεση." };
  }

  const snapshots: PlantUndoSnapshot[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") {
      return { ok: false, error: "Μη έγκυρη μορφή αναίρεσης." };
    }
    const record = item as Record<string, unknown>;

    const plantId =
      typeof record.plantId === "string" ? record.plantId.trim() : "";
    if (!plantId || plantId.length > 80) {
      return { ok: false, error: "Λείπει η ταυτότητα του φυτού για αναίρεση." };
    }

    let logId: string | null = null;
    if (record.logId !== null && record.logId !== undefined) {
      if (typeof record.logId !== "string") {
        return { ok: false, error: "Μη έγκυρο αναγνωριστικό καταγραφής." };
      }
      const trimmedLog = record.logId.trim();
      if (!trimmedLog || trimmedLog.length > 80) {
        return { ok: false, error: "Μη έγκυρο αναγνωριστικό καταγραφής." };
      }
      logId = trimmedLog;
    }

    const previousNextCheckDate =
      typeof record.previousNextCheckDate === "string"
        ? record.previousNextCheckDate.trim()
        : "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(previousNextCheckDate)) {
      return { ok: false, error: "Μη έγκυρη προηγούμενη ημερομηνία ελέγχου." };
    }

    let previousLastWateredAt: string | null = null;
    if (
      record.previousLastWateredAt !== null &&
      record.previousLastWateredAt !== undefined
    ) {
      if (typeof record.previousLastWateredAt !== "string") {
        return { ok: false, error: "Μη έγκυρη προηγούμενη ημερομηνία ποτίσματος." };
      }
      const trimmedDate = record.previousLastWateredAt.trim();
      if (!trimmedDate || Number.isNaN(Date.parse(trimmedDate))) {
        return { ok: false, error: "Μη έγκυρη προηγούμενη ημερομηνία ποτίσματος." };
      }
      previousLastWateredAt = trimmedDate;
    }

    const rawAdj = record.previousIntervalAdjustmentDays;
    if (
      typeof rawAdj !== "number" ||
      !Number.isFinite(rawAdj) ||
      !Number.isInteger(rawAdj)
    ) {
      return { ok: false, error: "Μη έγκυρη προσαρμογή διαστήματος." };
    }

    snapshots.push({
      plantId,
      logId,
      previousLastWateredAt,
      previousNextCheckDate,
      previousIntervalAdjustmentDays: clampIntervalAdjustment(rawAdj),
    });
  }

  return { ok: true, snapshots };
}
