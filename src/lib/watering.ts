import {
  assessSpeciesCompatibility,
  sanitizeCompanionCompatibility,
  sanitizeCompanionPlantInfo,
} from "./companion";
import { getAthensMonth, getAthensToday } from "./dates";
import { sanitizePlantDiagnosis } from "./diagnosis";
import { computeSeasonalCareTips } from "./seasonal-care";
import {
  NoDrainageSensitivity,
  PlantCareProfile,
  PlantDiagnosis,
  PlantLocation,
  PotMaterial,
  PotSize,
  SeasonKey,
  SeasonalDepthRange,
  SpeciesProfile,
  WateringPlan,
} from "./types";

export interface WateringInput {
  name: string;
  potSize: PotSize;
  hasDrainage: boolean;
  potMaterial: PotMaterial;
  location: PlantLocation;
  careProfile?: PlantCareProfile | null;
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

export const POT_DEPTH_SCALE: Record<PotSize, number> = {
  xs: 0.65,
  sm: 0.82,
  md: 1.0,
  lg: 1.65,
  xl: 2.15,
};

export const POT_MAX_CHECK_DEPTH_CM: Record<PotSize, number> = {
  xs: 7,
  sm: 10,
  md: 15,
  lg: 22,
  xl: 30,
};

export const POT_DEPTH_DESCRIPTIONS: Record<PotSize, string> = {
  xs: "διάμετρος έως 10 εκ., βάθος χώματος ~8–10 εκ. (μέγιστο βάθος ελέγχου 7 εκ.)",
  sm: "διάμετρος 11–15 εκ., βάθος χώματος ~12–14 εκ. (μέγιστο βάθος ελέγχου 10 εκ.)",
  md: "διάμετρος 16–22 εκ., βάθος χώματος ~16–20 εκ. (μέγιστο βάθος ελέγχου 15 εκ.)",
  lg: "διάμετρος 23–30 εκ., βάθος χώματος ~24–30 εκ. (μέγιστο βάθος ελέγχου 22 εκ.)",
  xl: "διάμετρος 31+ εκ. (δαπέδου), βάθος χώματος ~32–42 εκ. (μέγιστο βάθος ελέγχου 30 εκ.)",
};

export const SEASON_DEPTH_FACTOR: Record<SeasonKey, number> = {
  winter: 1.4,
  spring: 1.0,
  summer: 0.78,
  autumn: 1.12,
};

function formatTablespoonsHint(ml: number): string {
  if (ml > 90) return "";
  const tbsp = Math.max(1, Math.round(ml / 15));
  return tbsp === 1 ? " (1 κουταλιά της σούπας)" : ` (${tbsp} κουταλιές της σούπας)`;
}

/**
 * Εμφανίζει την ποσότητα νερού ταυτόχρονα σε ml και ποτήρια (1 ποτήρι ≈ 250 ml),
 * προσθέτοντας κουταλιές της σούπας σε παρένθεση για μικρές δόσεις (έως 90 ml).
 */
export function formatWaterAmount(ml: number): string {
  const numericMl = typeof ml === "number" && Number.isFinite(ml) ? ml : 15;
  const safeMl = Math.max(15, Math.round(numericMl));
  const rawCups = safeMl / 250;
  const tbspHint = formatTablespoonsHint(safeMl);

  if (rawCups < 0.2) {
    return `${safeMl} ml · λιγότερο από ¼ ποτηριού${tbspHint}`;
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

  return `${safeMl} ml · περίπου ${cupCountStr} ${unit}${tbspHint}`;
}

export function clampIntervalAdjustment(days: number): number {
  if (typeof days !== "number" || !Number.isFinite(days)) {
    return 0;
  }
  return Math.max(-3, Math.min(14, Math.round(days)));
}

export function calculateSnoozeDays(frequencyDays: number): number {
  if (frequencyDays <= 4) return 2;
  if (frequencyDays <= 10) return 3;
  return 4;
}

const VALID_SPECIES_PROFILES = new Set<SpeciesProfile>([
  "succulent",
  "thirsty",
  "mediterranean",
  "tropical",
]);

const VALID_SENSITIVITIES = new Set<NoDrainageSensitivity>(["low", "medium", "high"]);

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function cleanOptionalText(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim().slice(0, maxLength);
  return trimmed.length > 0 ? trimmed : undefined;
}

const VALID_POT_SIZES = new Set<PotSize>(["xs", "sm", "md", "lg", "xl"]);
const VALID_POT_MATERIALS = new Set<PotMaterial>(["plastic", "terracotta", "ceramic"]);
const VALID_LOCATIONS = new Set<PlantLocation>(["indoor", "balcony"]);

function sanitizeDepthRange(
  raw: unknown,
  maxCap: number = 35
): SeasonalDepthRange | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.minCm !== "number" ||
    !Number.isFinite(obj.minCm) ||
    typeof obj.maxCm !== "number" ||
    !Number.isFinite(obj.maxCm)
  ) {
    return null;
  }
  const rawMin = Math.round(clampNumber(obj.minCm, 1, maxCap, 2));
  const rawMax = Math.round(clampNumber(obj.maxCm, 1, maxCap, rawMin));
  return {
    minCm: Math.min(rawMin, rawMax),
    maxCm: Math.max(rawMin, rawMax),
  };
}

/**
 * Επικυρώνει και περιορίζει σε ασφαλή όρια το προφίλ φροντίδας από AI ή βάση.
 */
export function sanitizeCareProfile(raw: unknown): PlantCareProfile | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }

  const obj = raw as Record<string, unknown>;
  const speciesProfile =
    typeof obj.speciesProfile === "string" &&
    VALID_SPECIES_PROFILES.has(obj.speciesProfile as SpeciesProfile)
      ? (obj.speciesProfile as SpeciesProfile)
      : null;

  if (!speciesProfile) {
    return null;
  }

  const baseFrequencyDays = Math.round(
    clampNumber(obj.baseFrequencyDays, 2, 28, BASE_FREQUENCY_DAYS[speciesProfile])
  );
  const rawMin = Math.round(clampNumber(obj.checkDepthMinCm, 1, 35, 2));
  const rawMax = Math.round(clampNumber(obj.checkDepthMaxCm, 1, 35, Math.max(rawMin, 4)));
  const checkDepthMinCm = Math.min(rawMin, rawMax);
  const checkDepthMaxCm = Math.max(rawMin, rawMax);
  const waterFactor = Number(
    clampNumber(obj.waterFactor, 0.55, 1.35, SPECIES_WATER_FACTOR[speciesProfile]).toFixed(2)
  );
  const noDrainageSensitivity =
    typeof obj.noDrainageSensitivity === "string" &&
    VALID_SENSITIVITIES.has(obj.noDrainageSensitivity as NoDrainageSensitivity)
      ? (obj.noDrainageSensitivity as NoDrainageSensitivity)
      : "medium";

  let seasonalDepthCm: PlantCareProfile["seasonalDepthCm"];
  if (
    obj.seasonalDepthCm &&
    typeof obj.seasonalDepthCm === "object" &&
    !Array.isArray(obj.seasonalDepthCm)
  ) {
    const s = obj.seasonalDepthCm as Record<string, unknown>;
    const winter = sanitizeDepthRange(s.winter, 35);
    const spring = sanitizeDepthRange(s.spring, 35);
    const summer = sanitizeDepthRange(s.summer, 35);
    const autumn = sanitizeDepthRange(s.autumn, 35);
    if (winter && spring && summer && autumn) {
      seasonalDepthCm = { winter, spring, summer, autumn };
    }
  }

  const evaluatedForPotSize =
    typeof obj.evaluatedForPotSize === "string" &&
    VALID_POT_SIZES.has(obj.evaluatedForPotSize as PotSize)
      ? (obj.evaluatedForPotSize as PotSize)
      : undefined;

  const evaluatedForMaterial =
    typeof obj.evaluatedForMaterial === "string" &&
    VALID_POT_MATERIALS.has(obj.evaluatedForMaterial as PotMaterial)
      ? (obj.evaluatedForMaterial as PotMaterial)
      : undefined;

  const evaluatedForLocation =
    typeof obj.evaluatedForLocation === "string" &&
    VALID_LOCATIONS.has(obj.evaluatedForLocation as PlantLocation)
      ? (obj.evaluatedForLocation as PlantLocation)
      : undefined;

  const evaluatedForDrainage =
    typeof obj.evaluatedForDrainage === "boolean" ? obj.evaluatedForDrainage : undefined;

  const lastDiagnosis = obj.lastDiagnosis
    ? sanitizePlantDiagnosis(obj.lastDiagnosis)
    : undefined;

  const companionPlant = sanitizeCompanionPlantInfo(obj.companionPlant);
  const companionCompatibility = companionPlant
    ? sanitizeCompanionCompatibility(obj.companionCompatibility)
    : undefined;
  const companionAdvice = companionPlant
    ? cleanOptionalText(obj.companionAdvice, 260)
    : undefined;

  return {
    speciesProfile,
    recognizedSpecies: cleanOptionalText(obj.recognizedSpecies, 80),
    scientificName: cleanOptionalText(obj.scientificName, 100),
    baseFrequencyDays,
    checkDepthMinCm,
    checkDepthMaxCm,
    checkDepthLabel: cleanOptionalText(obj.checkDepthLabel, 140),
    seasonalDepthCm,
    waterFactor,
    noDrainageSensitivity,
    careTip: cleanOptionalText(obj.careTip, 220),
    evaluatedForPotSize,
    evaluatedForMaterial,
    evaluatedForLocation,
    evaluatedForDrainage,
    evaluationModel: cleanOptionalText(obj.evaluationModel, 80),
    evaluatedAt: cleanOptionalText(obj.evaluatedAt, 40),
    ...(lastDiagnosis ? { lastDiagnosis } : {}),
    ...(companionPlant ? { companionPlant } : {}),
    ...(companionCompatibility ? { companionCompatibility } : {}),
    ...(companionAdvice ? { companionAdvice } : {}),
  };
}

const DEFAULT_SPRING_MD_DEPTH: Record<SpeciesProfile, [number, number]> = {
  succulent: [5, 7],
  thirsty: [2, 3],
  mediterranean: [3, 5],
  tropical: [3, 4],
};

/**
 * Χτίζει ένα ασφαλές βασικό προφίλ φροντίδας όταν δεν υπάρχει αποθηκευμένο care_profile.
 */
export function buildDefaultCareProfileForPlant(name: string): PlantCareProfile {
  const profile = detectSpeciesProfile(name);
  const [minCm, maxCm] = DEFAULT_SPRING_MD_DEPTH[profile];
  return {
    speciesProfile: profile,
    recognizedSpecies: cleanOptionalText(name, 80),
    baseFrequencyDays: Math.round(BASE_FREQUENCY_DAYS[profile]),
    checkDepthMinCm: minCm,
    checkDepthMaxCm: maxCm,
    waterFactor: SPECIES_WATER_FACTOR[profile],
    noDrainageSensitivity: "medium",
  };
}

/**
 * Ενσωματώνει ή καθαρίζει την τελευταία διάγνωση στο care_profile διατηρώντας όλα τα υπόλοιπα πεδία.
 */
export function mergeDiagnosisIntoCareProfile(
  existingProfile: PlantCareProfile | null | undefined,
  plantName: string,
  diagnosis: PlantDiagnosis | null
): PlantCareProfile | null {
  const sanitizedExisting = sanitizeCareProfile(existingProfile);
  if (diagnosis === null) {
    if (!sanitizedExisting) return null;
    const withoutDiagnosis: PlantCareProfile = { ...sanitizedExisting };
    delete withoutDiagnosis.lastDiagnosis;
    return withoutDiagnosis;
  }

  const base = sanitizedExisting ?? buildDefaultCareProfileForPlant(plantName);
  return {
    ...base,
    lastDiagnosis: diagnosis,
  };
}

function stableCareWateringSignature(
  profile: PlantCareProfile | null | undefined
): string {
  const sanitized = sanitizeCareProfile(profile);
  if (!sanitized) return "null";
  return JSON.stringify({
    speciesProfile: sanitized.speciesProfile,
    recognizedSpecies: sanitized.recognizedSpecies ?? null,
    baseFrequencyDays: sanitized.baseFrequencyDays,
    waterFactor: sanitized.waterFactor,
    checkDepthMinCm: sanitized.checkDepthMinCm,
    checkDepthMaxCm: sanitized.checkDepthMaxCm,
    seasonalDepthCm: sanitized.seasonalDepthCm ?? null,
    noDrainageSensitivity: sanitized.noDrainageSensitivity,
    companionPlant: sanitized.companionPlant ?? null,
    companionCompatibility: sanitized.companionCompatibility ?? null,
  });
}

/**
 * Ελέγχει αν άλλαξαν πεδία του care_profile που επηρεάζουν το πρόγραμμα ποτίσματος
 * (αγνοεί πεδία όπως η τελευταία διάγνωση του Γιατρού Φυτών).
 */
export function didCareProfileWateringChange(
  prev: PlantCareProfile | null | undefined,
  next: PlantCareProfile | null | undefined
): boolean {
  return stableCareWateringSignature(prev) !== stableCareWateringSignature(next);
}

/**
 * Υπολογίζει δυναμικά το βάθος ελέγχου χώματος (σε εκ.) ανάλογα με τη γλάστρα και την εποχή.
 */
export function computeEffectiveCheckDepth(params: {
  profile: SpeciesProfile;
  potSize: PotSize;
  season: SeasonKey;
  careProfile?: PlantCareProfile | null;
}): SeasonalDepthRange {
  const { profile, potSize, season, careProfile } = params;
  const maxAllowed = POT_MAX_CHECK_DEPTH_CM[potSize];

  if (careProfile?.seasonalDepthCm) {
    const baseRange = careProfile.seasonalDepthCm[season];
    const scale =
      careProfile.evaluatedForPotSize && careProfile.evaluatedForPotSize !== potSize
        ? POT_DEPTH_SCALE[potSize] / POT_DEPTH_SCALE[careProfile.evaluatedForPotSize]
        : 1.0;

    const scaledMin = Math.max(1, Math.min(maxAllowed, Math.round(baseRange.minCm * scale)));
    const scaledMax = Math.max(1, Math.min(maxAllowed, Math.round(baseRange.maxCm * scale)));
    return {
      minCm: Math.min(scaledMin, scaledMax),
      maxCm: Math.max(scaledMin, scaledMax),
    };
  }

  if (careProfile) {
    const referenceScale = POT_DEPTH_SCALE[careProfile.evaluatedForPotSize ?? "md"];
    const scaleFactor = (POT_DEPTH_SCALE[potSize] / referenceScale) * SEASON_DEPTH_FACTOR[season];
    const scaledMin = Math.max(
      1,
      Math.min(maxAllowed, Math.round(careProfile.checkDepthMinCm * scaleFactor))
    );
    const scaledMax = Math.max(
      1,
      Math.min(maxAllowed, Math.round(careProfile.checkDepthMaxCm * scaleFactor))
    );
    return {
      minCm: Math.min(scaledMin, scaledMax),
      maxCm: Math.max(scaledMin, scaledMax),
    };
  }

  const [baseMin, baseMax] = DEFAULT_SPRING_MD_DEPTH[profile];
  const scaleFactor = POT_DEPTH_SCALE[potSize] * SEASON_DEPTH_FACTOR[season];
  const scaledMin = Math.max(1, Math.min(maxAllowed, Math.round(baseMin * scaleFactor)));
  const scaledMax = Math.max(1, Math.min(maxAllowed, Math.round(baseMax * scaleFactor)));
  return {
    minCm: Math.min(scaledMin, scaledMax),
    maxCm: Math.max(scaledMin, scaledMax),
  };
}

function formatDepthRangeLabel(
  profile: SpeciesProfile,
  minCm: number,
  maxCm: number
): string {
  if (minCm === 1 && maxCm === 1) {
    if (profile === "thirsty") {
      return "Μόλις στεγνώσει η επιφάνεια (περίπου 1 εκ. βάθος)";
    }
    if (profile === "succulent") {
      return "Να έχει στεγνώσει εντελώς το χώμα (περίπου 1 εκ. βάθος)";
    }
    return "Όταν στεγνώσει το πρώτο 1 εκ. χώματος";
  }

  if (minCm === maxCm) {
    if (profile === "succulent") {
      return `Να έχει στεγνώσει εντελώς το χώμα (περίπου ${minCm} εκ. βάθος)`;
    }
    if (profile === "thirsty" && maxCm <= 2) {
      return `Μόλις στεγνώσει η επιφάνεια (περίπου ${minCm} εκ. βάθος)`;
    }
    return `Όταν στεγνώσουν τα πρώτα ${minCm} εκ. χώματος`;
  }

  const range = `${minCm}–${maxCm}`;
  if (profile === "succulent") {
    return `Να έχει στεγνώσει εντελώς το χώμα (${range} εκ. βάθος)`;
  }
  if (profile === "thirsty" && maxCm <= 2) {
    return `Μόλις στεγνώσει η επιφάνεια (${range} εκ. βάθος)`;
  }
  return `Όταν στεγνώσουν τα πρώτα ${range} εκ. χώματος`;
}

const NO_DRAINAGE_FREQ_FACTOR: Record<NoDrainageSensitivity, number> = {
  low: 1.1,
  medium: 1.15,
  high: 1.22,
};

const NO_DRAINAGE_WATER_FACTOR: Record<NoDrainageSensitivity, number> = {
  low: 0.75,
  medium: 0.65,
  high: 0.55,
};

/**
 * Υπολογίζει βάθος ελέγχου χώματος, συχνότητα σε ημέρες και ποσότητα νερού.
 */
export function calculateWateringPlan(
  input: WateringInput,
  now: Date = new Date()
): WateringPlan {
  const careProfile = sanitizeCareProfile(input.careProfile);
  const profile = careProfile ? careProfile.speciesProfile : detectSpeciesProfile(input.name);
  const season = getSeasonForMonth(getAthensMonth(now));

  const baseFreq = careProfile ? careProfile.baseFrequencyDays : BASE_FREQUENCY_DAYS[profile];
  const sizeFactor = POT_SIZE_FREQ_FACTOR[input.potSize];
  const materialFactor = MATERIAL_FREQ_FACTOR[input.potMaterial];
  const seasonLocationFactor = SEASON_LOCATION_FACTOR[season][input.location];
  const drainageFreqFactor = input.hasDrainage
    ? 1.0
    : careProfile
      ? NO_DRAINAGE_FREQ_FACTOR[careProfile.noDrainageSensitivity]
      : 1.15;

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
  const drainageWaterFactor = input.hasDrainage
    ? 1.0
    : careProfile
      ? NO_DRAINAGE_WATER_FACTOR[careProfile.noDrainageSensitivity]
      : 0.65;
  const seasonWaterFactor =
    season === "winter" ? 0.85 : season === "summer" && input.location === "balcony" ? 1.1 : 1.0;
  const speciesWaterFactor = careProfile ? careProfile.waterFactor : SPECIES_WATER_FACTOR[profile];

  const rawMl =
    baseMl *
    speciesWaterFactor *
    MATERIAL_WATER_FACTOR[input.potMaterial] *
    drainageWaterFactor *
    seasonWaterFactor;

  const amountMl = roundWaterMl(rawMl);

  const drainageTip = input.hasDrainage
    ? null
    : careProfile?.noDrainageSensitivity === "high"
      ? "Προσοχή — γλάστρα χωρίς τρύπες: αυτό το φυτό είναι ευαίσθητο σε στάσιμο νερό, δίνουμε πολύ μικρή δόση."
      : "Γλάστρα χωρίς τρύπες: δίνουμε μειωμένη δόση νερού για να μη σαπίσουν οι ρίζες.";

  const depth = computeEffectiveCheckDepth({
    profile,
    potSize: input.potSize,
    season,
    careProfile,
  });
  const checkDepthLabel = formatDepthRangeLabel(profile, depth.minCm, depth.maxCm);
  const month = getAthensMonth(now);
  const todayYmd = getAthensToday(now);
  const seasonalCare = computeSeasonalCareTips({
    profile,
    location: input.location,
    season,
    month,
    todayYmd,
    frequencyDays,
  });

  const companionPlant = careProfile?.companionPlant ?? null;
  let companionCompatibility: WateringPlan["companionCompatibility"] = null;
  let companionAdvice: string | null = null;
  if (companionPlant?.name) {
    const companionProfile =
      companionPlant.speciesProfile ?? detectSpeciesProfile(companionPlant.name);
    const assessed = assessSpeciesCompatibility(profile, companionProfile);
    companionCompatibility = careProfile?.companionCompatibility ?? assessed.compatibility;
    companionAdvice = careProfile?.companionAdvice ?? assessed.defaultAdvice;
  }

  return {
    frequencyDays,
    amountMl,
    waterDisplay: formatWaterAmount(amountMl),
    checkDepthLabel,
    season,
    seasonLabel: SEASON_LABELS[season],
    profile,
    profileLabel: PROFILE_LABELS[profile],
    drainageTip,
    careTip: careProfile?.careTip ?? null,
    fertilizingTip: seasonalCare.fertilizingTip,
    fertilizingSchedule: seasonalCare.fertilizingSchedule,
    rotationTip: seasonalCare.rotationTip,
    rotationSchedule: seasonalCare.rotationSchedule,
    isCompanionPot: Boolean(companionPlant?.name),
    companionPlantName: companionPlant?.name ?? null,
    companionCompatibility,
    companionAdvice,
  };
}
