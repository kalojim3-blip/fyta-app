import {
  CompanionCompatibility,
  CompanionPlantInfo,
  NoDrainageSensitivity,
  PlantCareProfile,
  PotSize,
  SpeciesProfile,
} from "./types";

const VALID_SPECIES_PROFILES = new Set<SpeciesProfile>([
  "succulent",
  "thirsty",
  "mediterranean",
  "tropical",
]);

const VALID_COMPATIBILITIES = new Set<CompanionCompatibility>([
  "compatible",
  "caution",
  "incompatible",
]);

const SUCCULENT_KW = [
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

const THIRSTY_KW = [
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

const MEDITERRANEAN_KW = [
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

function inferSpeciesProfileLocal(name: string): SpeciesProfile {
  const normalized = name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (SUCCULENT_KW.some((kw) => normalized.includes(kw))) return "succulent";
  if (THIRSTY_KW.some((kw) => normalized.includes(kw))) return "thirsty";
  if (MEDITERRANEAN_KW.some((kw) => normalized.includes(kw))) return "mediterranean";
  return "tropical";
}

function defaultFreqForProfile(profile: SpeciesProfile): number {
  switch (profile) {
    case "succulent":
      return 14;
    case "mediterranean":
      return 7;
    case "thirsty":
      return 4;
    case "tropical":
      return 7;
  }
}

function defaultWaterFactorForProfile(profile: SpeciesProfile): number {
  switch (profile) {
    case "succulent":
      return 0.7;
    case "mediterranean":
      return 0.95;
    case "thirsty":
      return 1.15;
    case "tropical":
      return 1.0;
  }
}

function defaultDepthForProfile(profile: SpeciesProfile): [number, number] {
  switch (profile) {
    case "succulent":
      return [5, 7];
    case "thirsty":
      return [2, 3];
    case "mediterranean":
      return [3, 5];
    case "tropical":
      return [3, 4];
  }
}

function defaultDrainageSensitivityForProfile(
  profile: SpeciesProfile
): NoDrainageSensitivity {
  return profile === "succulent" ? "high" : "medium";
}

function maxSensitivity(
  a: NoDrainageSensitivity,
  b: NoDrainageSensitivity
): NoDrainageSensitivity {
  const rank: Record<NoDrainageSensitivity, number> = {
    low: 0,
    medium: 1,
    high: 2,
  };
  return rank[a] >= rank[b] ? a : b;
}

export function sanitizeCompanionPlantInfo(raw: unknown): CompanionPlantInfo | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.name !== "string") return null;
  const name = obj.name.replace(/\s+/g, " ").trim().slice(0, 80);
  if (!name) return null;

  const scientificName =
    typeof obj.scientificName === "string"
      ? obj.scientificName.replace(/\s+/g, " ").trim().slice(0, 100) || undefined
      : undefined;

  const speciesProfile =
    typeof obj.speciesProfile === "string" &&
    VALID_SPECIES_PROFILES.has(obj.speciesProfile as SpeciesProfile)
      ? (obj.speciesProfile as SpeciesProfile)
      : undefined;

  return {
    name,
    ...(scientificName ? { scientificName } : {}),
    ...(speciesProfile ? { speciesProfile } : {}),
  };
}

export function sanitizeCompanionCompatibility(
  raw: unknown
): CompanionCompatibility | undefined {
  if (typeof raw !== "string") return undefined;
  const val = raw.trim().toLowerCase() as CompanionCompatibility;
  return VALID_COMPATIBILITIES.has(val) ? val : undefined;
}

/**
 * Φτιάχνει σύντομο συνδυαστικό όνομα για γλάστρα με 2 φυτά (έως 80 χαρακτήρες).
 */
export function formatCompanionPotName(
  primaryName: string,
  companionName: string
): string {
  const a = primaryName.replace(/\s+/g, " ").trim();
  const b = companionName.replace(/\s+/g, " ").trim();
  if (!a) return b.slice(0, 80);
  if (!b) return a.slice(0, 80);
  if (a.toLocaleLowerCase("el-GR") === b.toLocaleLowerCase("el-GR")) {
    return a.slice(0, 80);
  }
  const combined = `${a} & ${b}`;
  if (combined.length <= 80) return combined;

  const maxPerSide = 38;
  const shortA = a.length > maxPerSide ? `${a.slice(0, maxPerSide - 1).trim()}…` : a;
  const shortB = b.length > maxPerSide ? `${b.slice(0, maxPerSide - 1).trim()}…` : b;
  return `${shortA} & ${shortB}`.slice(0, 80);
}

/**
 * Αξιολογεί τη συμβατότητα 2 φυτών στην ίδια γλάστρα και δίνει πρακτική συμβουλή στα Ελληνικά.
 */
export function assessSpeciesCompatibility(
  profileA: SpeciesProfile,
  profileB: SpeciesProfile
): { compatibility: CompanionCompatibility; defaultAdvice: string } {
  if (profileA === profileB) {
    return {
      compatibility: "compatible",
      defaultAdvice:
        "Τα δύο φυτά έχουν παρόμοιες ανάγκες υγρασίας και ταιριάζουν πολύ καλά στην ίδια γλάστρα.",
    };
  }

  const pair = new Set<SpeciesProfile>([profileA, profileB]);

  if (pair.has("succulent") && pair.has("thirsty")) {
    return {
      compatibility: "incompatible",
      defaultAdvice:
        "Ασύμβατος συνδυασμός: το ένα θέλει ελάχιστο νερό και το άλλο συχνό. Συμφέρει να τα χωρίσετε σε 2 γλάστρες μόλις μπορέσετε· μέχρι τότε ποτίζετε τοπικά μόνο στη ρίζα του πιο διψασμένου.",
    };
  }

  if (pair.has("succulent") && pair.has("tropical")) {
    return {
      compatibility: "incompatible",
      defaultAdvice:
        "Δύσκολος συνδυασμός: το παχύφυτο κινδυνεύει να σαπίσει από το συχνό πότισμα. Ιδανικά μεταφυτέψτε τα χωριστά· προσωρινά αφήνετε το χώμα να στεγνώνει πιο βαθιά πριν ποτίσετε.",
    };
  }

  if (pair.has("succulent") && pair.has("mediterranean")) {
    return {
      compatibility: "caution",
      defaultAdvice:
        "Θέλει λίγη προσοχή: αφήνετε το χώμα να στεγνώνει καλά ανάμεσα στα ποτίσματα για να προστατεύεται το παχύφυτο και ποτίζετε λίγο πιο προσεκτικά γύρω από το μεσογειακό.",
    };
  }

  if (pair.has("thirsty") && pair.has("mediterranean")) {
    return {
      compatibility: "caution",
      defaultAdvice:
        "Μέτρια συμβατότητα: το υδρόφιλο διψάει πιο συχνά ενώ το μεσογειακό θέλει καλό στέγνωμα. Ελέγχετε το χώμα ενδιάμεσα και δίνετε μέτρια δόση χωρίς λιμνάζον νερό.",
    };
  }

  if (pair.has("thirsty") && pair.has("tropical")) {
    return {
      compatibility: "compatible",
      defaultAdvice:
        "Καλός συνδυασμός: ταιριάζουν καλά μαζί, με ελαφρώς πιο τακτικό έλεγχο υγρασίας και προσοχή να μη λιμνάζει νερό στον πάτο.",
    };
  }

  return {
    compatibility: "compatible",
    defaultAdvice:
      "Καλός συνδυασμός: οι ανάγκες τους εξισορροπούνται εύκολα με μέτριο πότισμα μόλις στεγνώσουν τα πρώτα εκατοστά χώματος.",
  };
}

/**
 * Υπολογίζει ισορροπημένο προφίλ φροντίδας για 1 γλάστρα με 2 φυτά,
 * σεβόμενο και τα δύο είδη (ασφάλεια ριζών + επαρκής υγρασία).
 */
export function computeBalancedCompanionCareProfile(params: {
  primaryName: string;
  primaryScientificName?: string;
  primaryCareProfile?: PlantCareProfile | null;
  companionName: string;
  companionScientificName?: string;
  companionCareProfile?: PlantCareProfile | null;
  potSize?: PotSize;
}): PlantCareProfile {
  const cleanPrimary = params.primaryName.replace(/\s+/g, " ").trim() || "Φυτό 1";
  const cleanCompanion = params.companionName.replace(/\s+/g, " ").trim() || "Φυτό 2";

  const profileA: SpeciesProfile =
    params.primaryCareProfile?.speciesProfile ?? inferSpeciesProfileLocal(cleanPrimary);
  const profileB: SpeciesProfile =
    params.companionCareProfile?.speciesProfile ?? inferSpeciesProfileLocal(cleanCompanion);

  const freqA =
    params.primaryCareProfile?.baseFrequencyDays ?? defaultFreqForProfile(profileA);
  const freqB =
    params.companionCareProfile?.baseFrequencyDays ?? defaultFreqForProfile(profileB);

  const waterA =
    params.primaryCareProfile?.waterFactor ?? defaultWaterFactorForProfile(profileA);
  const waterB =
    params.companionCareProfile?.waterFactor ?? defaultWaterFactorForProfile(profileB);

  const sensA =
    params.primaryCareProfile?.noDrainageSensitivity ??
    defaultDrainageSensitivityForProfile(profileA);
  const sensB =
    params.companionCareProfile?.noDrainageSensitivity ??
    defaultDrainageSensitivityForProfile(profileB);

  const [defMinA, defMaxA] = defaultDepthForProfile(profileA);
  const [defMinB, defMaxB] = defaultDepthForProfile(profileB);

  const minA = params.primaryCareProfile?.checkDepthMinCm ?? defMinA;
  const maxA = params.primaryCareProfile?.checkDepthMaxCm ?? defMaxA;
  const minB = params.companionCareProfile?.checkDepthMinCm ?? defMinB;
  const maxB = params.companionCareProfile?.checkDepthMaxCm ?? defMaxB;

  const { compatibility, defaultAdvice } = assessSpeciesCompatibility(profileA, profileB);

  // Ισορροπία: όταν είναι ασύμβατα, γέρνουμε ελαφρά προς την προστασία από σάπισμα (60/40 προς το πιο ανθεκτικό στην ξηρασία)
  const higherFreq = Math.max(freqA, freqB);
  const lowerFreq = Math.min(freqA, freqB);
  const balancedFreq =
    compatibility === "incompatible"
      ? Math.round(higherFreq * 0.55 + lowerFreq * 0.45)
      : Math.round((freqA + freqB) / 2);

  const balancedWaterFactor = Number(
    Math.max(
      0.55,
      Math.min(
        1.35,
        compatibility === "incompatible"
          ? Math.min(waterA, waterB) * 0.45 + ((waterA + waterB) / 2) * 0.55
          : (waterA + waterB) / 2
      )
    ).toFixed(2)
  );

  const rawMinDepth = Math.max(1, Math.round((minA + minB) / 2));
  const rawMaxDepth = Math.max(rawMinDepth, Math.round((maxA + maxB) / 2));

  // Επιλογή κύριου προφίλ εμφάνισης/βάθους: αν υπάρχει succ+other κρατάμε tropical/mediterranean ισορροπίας
  const hasSucculent = profileA === "succulent" || profileB === "succulent";
  const hasThirsty = profileA === "thirsty" || profileB === "thirsty";
  const representativeProfile: SpeciesProfile =
    profileA === profileB
      ? profileA
      : hasSucculent && hasThirsty
        ? "mediterranean"
        : hasSucculent
          ? "mediterranean"
          : hasThirsty
            ? "tropical"
            : profileA;

  const scaleNote =
    params.potSize && (params.potSize === "xs" || params.potSize === "sm")
      ? " Σε μικρή γλάστρα οι ρίζες μοιράζονται λίγο χώρο — ελέγχετε τακτικά."
      : "";

  const companionInfo: CompanionPlantInfo = {
    name: cleanCompanion.slice(0, 80),
    ...(params.companionScientificName?.trim()
      ? { scientificName: params.companionScientificName.trim().slice(0, 100) }
      : {}),
    speciesProfile: profileB,
  };

  return {
    speciesProfile: representativeProfile,
    recognizedSpecies: cleanPrimary.slice(0, 80),
    ...(params.primaryScientificName?.trim()
      ? { scientificName: params.primaryScientificName.trim().slice(0, 100) }
      : {}),
    baseFrequencyDays: Math.max(2, Math.min(28, balancedFreq)),
    checkDepthMinCm: rawMinDepth,
    checkDepthMaxCm: rawMaxDepth,
    waterFactor: balancedWaterFactor,
    noDrainageSensitivity: maxSensitivity(sensA, sensB),
    careTip: `${defaultAdvice}${scaleNote}`.slice(0, 220),
    companionPlant: companionInfo,
    companionCompatibility: compatibility,
    companionAdvice: defaultAdvice,
  };
}

/**
 * Αναβαθμίζει ανάλυση thumbnail από Wikimedia Commons για καθαρή μεγέθυνση (640px),
 * διατηρώντας ασφαλώς οποιοδήποτε άλλο URL.
 */
export function getEnlargedPreviewUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (
      host.endsWith("wikimedia.org") &&
      parsed.pathname.includes("/thumb/")
    ) {
      const upgraded = trimmed.replace(/\/(\d+)px-([^/]+)$/, (match, widthStr, file) => {
        const width = Number.parseInt(widthStr, 10);
        if (Number.isFinite(width) && width < 640) {
          return `/640px-${file}`;
        }
        return match;
      });
      return upgraded;
    }
  } catch {
    return trimmed;
  }
  return trimmed;
}
