import { getAthensMonth } from "./dates";
import {
  PlantLocation,
  PotMaterial,
  PotSize,
  SeasonKey,
  SpeciesProfile,
  WateringPlan,
} from "./types";

export interface WateringInput {
  name: string;
  potSize: PotSize;
  hasDrainage: boolean;
  potMaterial: PotMaterial;
  location: PlantLocation;
  intervalAdjustmentDays?: number;
}

const SUCCULENT_KEYWORDS = [
  "κακτ",
  "cactus",
  "αλοη",
  "aloe",
  "παχυφυτ",
  "succulent",
  "εχεβερ",
  "echeveria",
  "κρασουλ",
  "crassula",
  "ζαμια",
  "zamioculcas",
  "zz",
  "σανσεβιερ",
  "sansevieria",
  "πεθερας",
  "αγαυη",
  "agave",
  "χαγουορθ",
  "haworthia",
  "καλαγχ",
  "kalanchoe",
  "πορτουλακ",
  "σεντο",
];

const THIRSTY_KEYWORDS = [
  "βασιλικ",
  "basil",
  "δυοσμ",
  "μεντ",
  "mint",
  "μαϊνταν",
  "μαινταν",
  "κολλιανδρ",
  "φτερ",
  "fern",
  "σπαθιφυλλ",
  "peace lily",
  "ορτανσι",
  "hydrangea",
  "γαρδενι",
  "gardenia",
  "καλαθε",
  "calathea",
  "μαραντ",
  "maranta",
  "ιμπαντιενς",
  "πετουν",
  "ντοματ",
  "πιπερι",
  "φραουλ",
  "αζαλε",
  "κυκλαμ",
];

const MEDITERRANEAN_KEYWORDS = [
  "ελια",
  "olive",
  "δεντρολιβαν",
  "rosemary",
  "λεβαντ",
  "lavender",
  "ριγαν",
  "oregano",
  "θυμαρ",
  "thyme",
  "φασκομηλ",
  "sage",
  "βουκαμβιλ",
  "bougainvillea",
  "λεμον",
  "lemon",
  "πορτοκαλ",
  "μανταριν",
  "κιτρ",
  "γεραν",
  "geranium",
  "πελαργον",
  "ιβισκ",
  "hibiscus",
  "γιασεμ",
  "jasmine",
  "τριανταφυλλ",
  "rose",
  "δαφν",
  "μυρτι",
  "κυπαρισσ",
];

/**
 * Κανονικοποιεί το όνομα φυτού αφαιρώντας τόνους και διαλυτικά για εύκολη αναγνώριση.
 */
export function normalizePlantName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function detectSpeciesProfile(name: string): SpeciesProfile {
  const normalized = normalizePlantName(name);
  if (SUCCULENT_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return "succulent";
  }
  if (THIRSTY_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return "thirsty";
  }
  if (MEDITERRANEAN_KEYWORDS.some((kw) => normalized.includes(kw))) {
    return "mediterranean";
  }
  return "tropical";
}

const PROFILE_LABELS: Record<SpeciesProfile, string> = {
  succulent: "Κάκτος / Παχύφυτο",
  thirsty: "Υδρόφιλο φυτό / Αρωματικό",
  mediterranean: "Μεσογειακό / Καρποφόρο",
  tropical: "Φυτό φυλλώματος / Γενικής φροντίδας",
};

export function getSeasonForMonth(month: number): SeasonKey {
  if (month === 12 || month === 1 || month === 2) return "winter";
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  return "autumn";
}

const SEASON_LABELS: Record<SeasonKey, string> = {
  winter: "Χειμώνας",
  spring: "Άνοιξη",
  summer: "Καλοκαίρι",
  autumn: "Φθινόπωρο",
};

const BASE_FREQUENCY_DAYS: Record<SpeciesProfile, number> = {
  succulent: 14,
  mediterranean: 7,
  tropical: 6,
  thirsty: 3.5,
};

const BASE_WATER_ML: Record<PotSize, number> = {
  xs: 80,
  sm: 180,
  md: 320,
  lg: 550,
  xl: 900,
};

const POT_SIZE_FREQ_FACTOR: Record<PotSize, number> = {
  xs: 0.78,
  sm: 0.9,
  md: 1.0,
  lg: 1.15,
  xl: 1.32,
};

const MATERIAL_FREQ_FACTOR: Record<PotMaterial, number> = {
  terracotta: 0.85,
  ceramic: 1.0,
  plastic: 1.12,
};

const MATERIAL_WATER_FACTOR: Record<PotMaterial, number> = {
  terracotta: 1.08,
  ceramic: 1.0,
  plastic: 0.95,
};

const SEASON_LOCATION_FACTOR: Record<SeasonKey, Record<PlantLocation, number>> = {
  winter: { indoor: 1.65, balcony: 1.85 },
  spring: { indoor: 1.0, balcony: 0.9 },
  summer: { indoor: 0.78, balcony: 0.62 },
  autumn: { indoor: 1.15, balcony: 1.12 },
};

const SPECIES_WATER_FACTOR: Record<SpeciesProfile, number> = {
  succulent: 0.7,
  mediterranean: 0.95,
  tropical: 1.0,
  thirsty: 1.15,
};

function roundWaterMl(rawMl: number): number {
  if (rawMl <= 120) {
    return Math.max(30, Math.round(rawMl / 10) * 10);
  }
  if (rawMl <= 400) {
    return Math.round(rawMl / 25) * 25;
  }
  return Math.round(rawMl / 50) * 50;
}

const FRACTIONS: ReadonlyArray<{ frac: number; label: string }> = [
  { frac: 0, label: "" },
  { frac: 0.25, label: "¼" },
  { frac: 0.5, label: "½" },
  { frac: 0.75, label: "¾" },
];

/**
 * Εμφανίζει την ποσότητα νερού ταυτόχρονα σε ml και ποτήρια (1 ποτήρι ≈ 250 ml).
 */
export function formatWaterAmount(ml: number): string {
  const safeMl = Math.max(25, Math.round(ml));
  const rawCups = safeMl / 250;

  if (rawCups < 0.2) {
    return `${safeMl} ml · λιγότερο από ¼ ποτηριού`;
  }

  // Στρογγυλοποίηση στο πλησιέστερο τέταρτο ποτηριού
  const quarterSteps = Math.max(1, Math.round(rawCups * 4));
  const whole = Math.floor(quarterSteps / 4);
  const remainderQuarter = quarterSteps % 4;
  const fracStr = FRACTIONS[remainderQuarter].label;

  let cupCountStr = "";
  let unit = "ποτήρια";

  if (whole === 0) {
    cupCountStr = fracStr;
    unit = "ποτήρι";
  } else if (whole === 1 && remainderQuarter === 0) {
    cupCountStr = "1";
    unit = "ποτήρι";
  } else {
    cupCountStr = `${whole}${fracStr}`;
    unit = "ποτήρια";
  }

  return `${safeMl} ml · περίπου ${cupCountStr} ${unit}`;
}

function getCheckDepthLabel(profile: SpeciesProfile, potSize: PotSize): string {
  if (profile === "succulent") {
    if (potSize === "xs" || potSize === "sm") {
      return "Να έχει στεγνώσει εντελώς το χώμα (4–5 εκ. βάθος)";
    }
    return "Να είναι τελείως στεγνό σε βάθος 6–8 εκ.";
  }

  if (profile === "thirsty") {
    if (potSize === "xs" || potSize === "sm") {
      return "Μόλις στεγνώσει η επιφάνεια (1–2 εκ. βάθος)";
    }
    return "Όταν στεγνώσουν τα πρώτα 2–3 εκ. χώματος";
  }

  if (profile === "mediterranean") {
    if (potSize === "xs" || potSize === "sm") {
      return "Όταν στεγνώσουν τα πρώτα 2–3 εκ. χώματος";
    }
    return "Όταν στεγνώσουν τα πρώτα 4–5 εκ. χώματος";
  }

  // tropical / general
  if (potSize === "xs" || potSize === "sm") {
    return "Όταν στεγνώσουν τα πρώτα 2–3 εκ. χώματος";
  }
  if (potSize === "lg" || potSize === "xl") {
    return "Όταν στεγνώσουν τα πρώτα 4–5 εκ. χώματος";
  }
  return "Όταν στεγνώσουν τα πρώτα 3–4 εκ. χώματος";
}

export function clampIntervalAdjustment(days: number): number {
  return Math.max(-3, Math.min(14, Math.round(days)));
}

export function calculateSnoozeDays(frequencyDays: number): number {
  if (frequencyDays <= 4) return 2;
  if (frequencyDays <= 10) return 3;
  return 4;
}

/**
 * Υπολογίζει βάθος ελέγχου χώματος, συχνότητα σε ημέρες και ποσότητα νερού.
 */
export function calculateWateringPlan(
  input: WateringInput,
  now: Date = new Date()
): WateringPlan {
  const profile = detectSpeciesProfile(input.name);
  const season = getSeasonForMonth(getAthensMonth(now));

  const baseFreq = BASE_FREQUENCY_DAYS[profile];
  const sizeFactor = POT_SIZE_FREQ_FACTOR[input.potSize];
  const materialFactor = MATERIAL_FREQ_FACTOR[input.potMaterial];
  const seasonLocationFactor = SEASON_LOCATION_FACTOR[season][input.location];
  const drainageFreqFactor = input.hasDrainage ? 1.0 : 1.15;

  const computedDays = Math.round(
    baseFreq *
      sizeFactor *
      materialFactor *
      seasonLocationFactor *
      drainageFreqFactor
  );

  const adjustment = clampIntervalAdjustment(input.intervalAdjustmentDays ?? 0);
  const frequencyDays = Math.max(1, Math.min(45, computedDays + adjustment));

  const baseMl = BASE_WATER_ML[input.potSize];
  const drainageWaterFactor = input.hasDrainage ? 1.0 : 0.65;
  const seasonWaterFactor =
    season === "winter" ? 0.85 : season === "summer" && input.location === "balcony" ? 1.1 : 1.0;

  const rawMl =
    baseMl *
    SPECIES_WATER_FACTOR[profile] *
    MATERIAL_WATER_FACTOR[input.potMaterial] *
    drainageWaterFactor *
    seasonWaterFactor;

  const amountMl = roundWaterMl(rawMl);

  const drainageTip = input.hasDrainage
    ? null
    : "Γλάστρα χωρίς τρύπες: δίνουμε μειωμένη δόση νερού για να μη σαπίσουν οι ρίζες.";

  return {
    frequencyDays,
    amountMl,
    waterDisplay: formatWaterAmount(amountMl),
    checkDepthLabel: getCheckDepthLabel(profile, input.potSize),
    season,
    seasonLabel: SEASON_LABELS[season],
    profile,
    profileLabel: PROFILE_LABELS[profile],
    drainageTip,
  };
}
