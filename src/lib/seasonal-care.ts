import { PlantLocation, SeasonKey, SpeciesProfile } from "./types";

export interface SeasonalCareTipsResult {
  fertilizingTip: string | null;
  fertilizingSchedule: string;
  rotationTip: string | null;
  rotationSchedule: string;
}

function parseYmdToEpochDays(todayYmd: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayYmd);
  if (!match) return 0;
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const utcMs = Date.UTC(year, month - 1, day);
  return Math.floor(utcMs / 86_400_000);
}

/**
 * Ελέγχει αν η τρέχουσα ημέρα πέφτει μέσα στο παράθυρο εμφάνισης περιοδικής συμβουλής.
 * Το πλάτος του παραθύρου ισούται με το διάστημα ποτίσματος, ώστε να εμφανίζεται
 * τουλάχιστον μία φορά σε κάθε κύκλο χωρίς επιπλέον καταγραφή στη βάση.
 */
export function isWithinPeriodicWindow(
  todayYmd: string,
  periodDays: number,
  frequencyDays: number
): boolean {
  const safePeriod = Math.max(1, Math.round(periodDays));
  const windowWidth = Math.max(1, Math.min(safePeriod, Math.round(frequencyDays)));
  const epochDays = parseYmdToEpochDays(todayYmd);
  const dayInCycle = ((epochDays % safePeriod) + safePeriod) % safePeriod;
  return dayInCycle < windowWidth;
}

function getFertilizingMeta(
  profile: SpeciesProfile,
  season: SeasonKey,
  month: number
): {
  periodDays: number;
  tip: string | null;
  schedule: string;
} {
  if (season === "winter") {
    return {
      periodDays: 0,
      tip: null,
      schedule:
        "Χειμώνας: παύση λίπανσης — τα φυτά ξεκουράζονται μέχρι την άνοιξη.",
    };
  }

  if (season === "autumn") {
    if (month === 9) {
      return {
        periodDays: profile === "succulent" ? 30 : 28,
        tip: "Τελευταίο ήπιο λίπασμα (μισή δόση) πριν τον χειμώνα, σε νωπό χώμα.",
        schedule:
          "Αρχές φθινοπώρου: ένα τελευταίο ήπιο λίπασμα (μισή δόση) και μετά παύση.",
      };
    }
    return {
      periodDays: 0,
      tip: null,
      schedule:
        "Φθινόπωρο: σταματάμε σταδιακά τη λίπανση ενόψει χειμώνα.",
    };
  }

  // Άνοιξη ή Καλοκαίρι
  if (profile === "succulent") {
    return {
      periodDays: 30,
      tip: "Ώρα για ελαφρύ λίπασμα για κάκτους/παχύφυτα (1 φορά τον μήνα, σε νωπό χώμα).",
      schedule:
        "Άνοιξη–Καλοκαίρι: ελαφρύ λίπασμα για κάκτους 1 φορά τον μήνα.",
    };
  }

  if (profile === "thirsty") {
    return {
      periodDays: 14,
      tip: "Ώρα για υγρό λίπασμα σε νωπό χώμα (κάθε ~2 εβδομάδες).",
      schedule:
        "Άνοιξη–Καλοκαίρι: υγρό λίπασμα κάθε ~2 εβδομάδες σε νωπό χώμα.",
    };
  }

  if (profile === "mediterranean") {
    return {
      periodDays: 21,
      tip: "Ώρα για ισορροπημένο λίπασμα σε νωπό χώμα (κάθε ~3 εβδομάδες).",
      schedule:
        "Άνοιξη–Καλοκαίρι: ισορροπημένο λίπασμα κάθε ~3 εβδομάδες.",
    };
  }

  return {
    periodDays: 21,
    tip: "Ώρα για υγρό λίπασμα πράσινων φυτών σε νωπό χώμα (κάθε ~3 εβδομάδες).",
    schedule:
      "Άνοιξη–Καλοκαίρι: υγρό λίπασμα πράσινων φυτών κάθε ~3 εβδομάδες.",
  };
}

function getRotationMeta(location: PlantLocation): {
  periodDays: number;
  tip: string;
  schedule: string;
} {
  if (location === "indoor") {
    return {
      periodDays: 14,
      tip: "Κάντε μισή στροφή τη γλάστρα για ομοιόμορφη ανάπτυξη προς το φως.",
      schedule:
        "Μισή στροφή κάθε ~2 εβδομάδες για να μεγαλώνει ίσια προς το φως.",
    };
  }

  return {
    periodDays: 28,
    tip: "Αν παίρνει φως κυρίως από τη μία πλευρά, κάντε μισή στροφή τη γλάστρα.",
    schedule:
      "Αν παίρνει φως από τη μία πλευρά, μισή στροφή ~1 φορά τον μήνα.",
  };
}

/**
 * Υπολογίζει τις ήπιες εποχιακές συμβουλές λίπανσης και περιστροφής γλάστρας.
 */
export function computeSeasonalCareTips(params: {
  profile: SpeciesProfile;
  location: PlantLocation;
  season: SeasonKey;
  month: number;
  todayYmd: string;
  frequencyDays: number;
}): SeasonalCareTipsResult {
  const { profile, location, season, month, todayYmd, frequencyDays } = params;

  const fert = getFertilizingMeta(profile, season, month);
  const fertilizingTip =
    fert.tip && fert.periodDays > 0 && isWithinPeriodicWindow(todayYmd, fert.periodDays, frequencyDays)
      ? fert.tip
      : null;

  const rot = getRotationMeta(location);
  const rotationTip = isWithinPeriodicWindow(todayYmd, rot.periodDays, frequencyDays)
    ? rot.tip
    : null;

  return {
    fertilizingTip,
    fertilizingSchedule: fert.schedule,
    rotationTip,
    rotationSchedule: rot.schedule,
  };
}
