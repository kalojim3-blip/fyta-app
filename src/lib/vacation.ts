import {
  addDaysToDateString,
  formatGreekShortDate,
  formatGreekWeekdayDate,
} from "./dates";
import { getDistinctRoomBadge, normalizePlantRoom } from "./rooms";
import { LOCATION_LABELS, PlantLocation, PlantWithMeta } from "./types";

export const VACATION_PRESET_DAYS = [3, 5, 7, 10, 14] as const;
export const MIN_VACATION_DAYS = 1;
export const MAX_VACATION_DAYS = 60;
export const DEFAULT_VACATION_DAYS = 7;

export interface VacationWateringItem {
  plantId: string;
  plantName: string;
  photoUrl: string | null;
  location: PlantLocation;
  room: string | null;
  locationLabel: string;
  dueDate: string;
  isOverdue: boolean;
  occurrenceNumber: number;
  isRepeatDuringTrip: boolean;
  amountMl: number;
  waterDisplay: string;
  checkDepthLabel: string;
  hasDrainage: boolean;
  drainageWarning: string | null;
  companionWarning: string | null;
  notes: string | null;
}

export interface VacationDayGroup {
  date: string;
  dateLabel: string;
  items: VacationWateringItem[];
}

export interface VacationNotNeededPlant {
  id: string;
  name: string;
  locationLabel: string;
  nextCheckDate: string;
}

export interface VacationPlan {
  todayYmd: string;
  departureDate: string;
  returnDate: string;
  daysCount: number;
  beforeTripItems: VacationWateringItem[];
  days: VacationDayGroup[];
  notNeededPlants: VacationNotNeededPlant[];
  totalWaterings: number;
  uniquePlantsCount: number;
}

export interface BuildVacationPlanOptions {
  todayYmd: string;
  departureDate: string;
  days: number;
}

export interface BuildVacationMessageOptions {
  includeBeforeTrip?: boolean;
  ownerName?: string;
}

/**
 * Περιορίζει τη διάρκεια απουσίας σε ασφαλή όρια (1 έως 60 ημέρες).
 */
export function clampVacationDays(days: number): number {
  if (!Number.isFinite(days)) return DEFAULT_VACATION_DAYS;
  return Math.max(MIN_VACATION_DAYS, Math.min(MAX_VACATION_DAYS, Math.round(days)));
}

/**
 * Μορφοποιεί καθαρά το δωμάτιο και τη θέση του φυτού χωρίς διπλοεγγραφές (π.χ. «Σαλόνι (Εσωτερικός χώρος)» ή «Μπαλκόνι»).
 */
export function formatPlantPlaceLabel(
  location: PlantLocation,
  room?: string | null
): string {
  const baseLabel = LOCATION_LABELS[location];
  const distinctRoom = getDistinctRoomBadge(location, room);
  if (distinctRoom) {
    return `${distinctRoom} (${baseLabel})`;
  }
  return baseLabel;
}

function cleanOptionalNote(notes: string | null | undefined): string | null {
  if (typeof notes !== "string") return null;
  const normalized = notes.trim().replace(/\s+/g, " ");
  return normalized.length > 0 ? normalized : null;
}

function createWateringItem(
  plant: PlantWithMeta,
  params: {
    dueDate: string;
    isOverdue: boolean;
    occurrenceNumber: number;
  }
): VacationWateringItem {
  const locationLabel = formatPlantPlaceLabel(plant.location, plant.room);
  return {
    plantId: plant.id,
    plantName: plant.name,
    photoUrl: plant.photo_url,
    location: plant.location,
    room: normalizePlantRoom(plant.room),
    locationLabel,
    dueDate: params.dueDate,
    isOverdue: params.isOverdue,
    occurrenceNumber: params.occurrenceNumber,
    isRepeatDuringTrip: params.occurrenceNumber > 1,
    amountMl: plant.plan.amountMl,
    waterDisplay: plant.plan.waterDisplay,
    checkDepthLabel: plant.plan.checkDepthLabel,
    hasDrainage: plant.has_drainage,
    drainageWarning: plant.has_drainage
      ? null
      : "Προσοχή: γλάστρα χωρίς τρύπες, ρίξε λίγο-λίγο το νερό.",
    companionWarning:
      plant.plan.isCompanionPot && plant.plan.companionCompatibility === "incompatible"
        ? "2 φυτά στην ίδια γλάστρα — προσοχή στο πότισμα."
        : null,
    notes: cleanOptionalNote(plant.notes),
  };
}

function sortItemsWithinDay(items: VacationWateringItem[]): VacationWateringItem[] {
  return [...items].sort((a, b) => {
    const placeCmp = a.locationLabel.localeCompare(b.locationLabel, "el");
    if (placeCmp !== 0) return placeCmp;
    return a.plantName.localeCompare(b.plantName, "el");
  });
}

/**
 * Υπολογίζει αναλυτικά όλα τα ποτίσματα κατά τη διάρκεια απουσίας,
 * διαχωρίζοντας όσα θέλουν φροντίδα πριν την αναχώρηση.
 */
export function buildVacationPlan(
  plants: ReadonlyArray<PlantWithMeta>,
  options: BuildVacationPlanOptions
): VacationPlan {
  const todayYmd = options.todayYmd;
  const departureDate =
    options.departureDate < todayYmd ? todayYmd : options.departureDate;
  const daysCount = clampVacationDays(options.days);
  const returnDate = addDaysToDateString(departureDate, daysCount);

  const beforeTripItems: VacationWateringItem[] = [];
  const itemsByDate = new Map<string, VacationWateringItem[]>();
  const notNeededPlants: VacationNotNeededPlant[] = [];
  const uniquePlantIds = new Set<string>();
  let totalWaterings = 0;

  for (const plant of plants) {
    const freq = Math.max(1, Math.round(plant.plan.frequencyDays));
    let cursor = plant.next_check_date < todayYmd ? todayYmd : plant.next_check_date;

    if (plant.next_check_date <= todayYmd || cursor < departureDate) {
      if (departureDate === todayYmd) {
        beforeTripItems.push(
          createWateringItem(plant, {
            dueDate: todayYmd,
            isOverdue: plant.next_check_date < todayYmd,
            occurrenceNumber: 0,
          })
        );
        cursor = addDaysToDateString(todayYmd, freq);
      } else {
        let lastPreTripDate = cursor;
        let nextCursor = addDaysToDateString(cursor, freq);
        while (nextCursor < departureDate) {
          lastPreTripDate = nextCursor;
          nextCursor = addDaysToDateString(nextCursor, freq);
        }
        beforeTripItems.push(
          createWateringItem(plant, {
            dueDate: lastPreTripDate,
            isOverdue: plant.next_check_date < todayYmd && lastPreTripDate === todayYmd,
            occurrenceNumber: 0,
          })
        );
        cursor = nextCursor;
      }
    }

    let occurrenceNumber = 0;
    while (cursor < returnDate) {
      occurrenceNumber += 1;
      totalWaterings += 1;
      uniquePlantIds.add(plant.id);

      const item = createWateringItem(plant, {
        dueDate: cursor,
        isOverdue: false,
        occurrenceNumber,
      });
      const existing = itemsByDate.get(cursor) ?? [];
      existing.push(item);
      itemsByDate.set(cursor, existing);

      cursor = addDaysToDateString(cursor, freq);
    }

    if (occurrenceNumber === 0) {
      notNeededPlants.push({
        id: plant.id,
        name: plant.name,
        locationLabel: formatPlantPlaceLabel(plant.location, plant.room),
        nextCheckDate: cursor,
      });
    }
  }

  const days: VacationDayGroup[] = Array.from(itemsByDate.entries())
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([date, dayItems]) => ({
      date,
      dateLabel: formatGreekWeekdayDate(date),
      items: sortItemsWithinDay(dayItems),
    }));

  const sortedBeforeTrip = [...beforeTripItems].sort((a, b) => {
    const dateCmp = a.dueDate.localeCompare(b.dueDate);
    if (dateCmp !== 0) return dateCmp;
    const placeCmp = a.locationLabel.localeCompare(b.locationLabel, "el");
    if (placeCmp !== 0) return placeCmp;
    return a.plantName.localeCompare(b.plantName, "el");
  });

  const sortedNotNeeded = [...notNeededPlants].sort((a, b) =>
    a.name.localeCompare(b.name, "el")
  );

  return {
    todayYmd,
    departureDate,
    returnDate,
    daysCount,
    beforeTripItems: sortedBeforeTrip,
    days,
    notNeededPlants: sortedNotNeeded,
    totalWaterings,
    uniquePlantsCount: uniquePlantIds.size,
  };
}

function formatMessagePlantBlock(item: VacationWateringItem): string[] {
  const repeatNote = item.isRepeatDuringTrip ? " (ξανά)" : "";
  const lines = [
    `• ${item.plantName} — ${item.locationLabel}${repeatNote}`,
    `  💧 Νερό: ${item.waterDisplay}`,
    `  👆 Έλεγχος: ${item.checkDepthLabel}`,
  ];
  if (item.drainageWarning) {
    lines.push(`  ⚠️ ${item.drainageWarning}`);
  }
  if (item.companionWarning) {
    lines.push(`  🪴 ${item.companionWarning}`);
  }
  if (item.notes) {
    lines.push(`  📝 Σημείωση: ${item.notes}`);
  }
  return lines;
}

/**
 * Δημιουργεί το έτοιμο ελληνικό μήνυμα (οργανωμένο ανά ημέρα — 2Α)
 * για αντιγραφή ή αποστολή σε Viber, WhatsApp, Messenger ή Email.
 */
export function buildVacationMessage(
  plan: VacationPlan,
  options?: BuildVacationMessageOptions
): string {
  const includeBeforeTrip = Boolean(options?.includeBeforeTrip);
  const ownerName = options?.ownerName?.trim();
  const daysWord = plan.daysCount === 1 ? "ημέρα" : "ημέρες";

  const lines: string[] = [
    "🌿 Οδηγός ποτίσματος φυτών",
    ...(ownerName ? [`👤 Από: ${ownerName}`] : []),
    `📅 Απουσία: ${formatGreekShortDate(plan.departureDate)} – ${formatGreekShortDate(
      plan.returnDate
    )} (${plan.daysCount} ${daysWord})`,
  ];

  const hasBeforeTrip = includeBeforeTrip && plan.beforeTripItems.length > 0;
  const hasTripDays = plan.days.length > 0;

  if (!hasBeforeTrip && !hasTripDays) {
    lines.push(
      "",
      "✅ Κανένα φυτό δεν χρειάζεται πότισμα αυτές τις ημέρες — δεν χρειάζεται να κάνεις τίποτα!"
    );
    return lines.join("\n");
  }

  if (hasBeforeTrip) {
    lines.push("", "📆 Σήμερα / Πριν την αναχώρηση");
    for (const item of plan.beforeTripItems) {
      lines.push(...formatMessagePlantBlock(item));
    }
  }

  for (const day of plan.days) {
    lines.push("", `📆 ${day.dateLabel}`);
    for (const item of day.items) {
      lines.push(...formatMessagePlantBlock(item));
    }
  }

  const beforeTripIds = new Set(
    includeBeforeTrip ? plan.beforeTripItems.map((item) => item.plantId) : []
  );
  const filteredNotNeeded = plan.notNeededPlants.filter(
    (p) => !beforeTripIds.has(p.id)
  );

  if (filteredNotNeeded.length > 0) {
    const names = filteredNotNeeded.map((p) => p.name).join(", ");
    lines.push("", `🌵 Δεν χρειάζονται πότισμα όσο λείπω: ${names}.`);
  }

  lines.push(
    "",
    "💡 3 απλοί κανόνες:",
    "1. Ακούμπησε το χώμα με το δάχτυλο πριν ποτίσεις — αν έχει υγρασία, άφησέ το 1–2 μέρες.",
    "2. Άδειασε το νερό που περισσεύει στο πιατάκι μετά από 10 λεπτά.",
    "3. Αν έχεις οποιαδήποτε απορία, στείλε μου μήνυμα!"
  );

  return lines.join("\n");
}

const MAX_MAILTO_URL_LENGTH = 1800;

/**
 * Χτίζει mailto URL για άμεσο άνοιγμα προγράμματος email με έτοιμο θέμα και οδηγίες.
 */
export function buildVacationMailtoUrl(plan: VacationPlan, message: string): string {
  const subject = `Οδηγός ποτίσματος φυτών (${formatGreekShortDate(
    plan.departureDate
  )} – ${formatGreekShortDate(plan.returnDate)})`;
  const encodedSubject = encodeURIComponent(subject);
  const prefix = `mailto:?subject=${encodedSubject}&body=`;
  const encodedFull = `${prefix}${encodeURIComponent(message)}`;

  if (encodedFull.length <= MAX_MAILTO_URL_LENGTH) {
    return encodedFull;
  }

  const notice =
    "\n\n...\n(Το πλήρες μήνυμα αντιγράφηκε στο πρόχειρο — κάντε Επικόλληση για όλο τον οδηγό.)";
  const budget = Math.max(200, MAX_MAILTO_URL_LENGTH - prefix.length);
  const lines = message.split("\n");
  let acc = "";

  for (const line of lines) {
    const candidate = acc ? `${acc}\n${line}` : line;
    if (encodeURIComponent(candidate + notice).length > budget) {
      break;
    }
    acc = candidate;
  }

  if (!acc) {
    const fallbackNote =
      "Ο οδηγός ποτίσματος φυτών αντιγράφηκε στο πρόχειρο — κάντε Επικόλληση εδώ.";
    return `${prefix}${encodeURIComponent(fallbackNote)}`;
  }

  return `${prefix}${encodeURIComponent(acc + notice)}`;
}
