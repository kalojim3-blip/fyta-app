import {
  buildFallbackAnalysis,
  DEFAULT_SPECIES_CANDIDATES,
} from "./analysis-defaults";
import {
  assessSpeciesCompatibility,
  computeBalancedCompanionCareProfile,
  sanitizeCompanionCompatibility,
} from "./companion";
import { sanitizePlantDiagnosis } from "./diagnosis";
import {
  CareEvaluationResult,
  DiagnosisSeverity,
  LOCATION_LABELS,
  NoDrainageSensitivity,
  PlantAnalysisResult,
  PlantCareProfile,
  PlantDiagnosis,
  PlantDiagnosisResult,
  PlantLocation,
  POT_MATERIAL_LABELS,
  POT_SIZE_LABELS,
  PotMaterial,
  PotSize,
  SeasonKey,
  SeasonalDepthRange,
  SpeciesCandidate,
  SpeciesProfile,
} from "./types";
import {
  computeEffectiveCheckDepth,
  detectSpeciesProfile,
  POT_DEPTH_DESCRIPTIONS,
  POT_MAX_CHECK_DEPTH_CM,
  sanitizeCareProfile,
} from "./watering";

export const DEFAULT_GEMINI_MODELS: string[] = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
  "gemini-flash-lite-latest",
];

export interface GeminiModelConfig {
  model: string;
  thinkingBudget?: number;
  timeoutMs: number;
}

export const GEMINI_CARE_DEADLINE_MS = 52_000;

export const DEFAULT_GEMINI_CARE_MODELS: GeminiModelConfig[] = [
  { model: "gemini-3-flash-preview", thinkingBudget: 512, timeoutMs: 14_000 },
  { model: "gemini-3.8-flash", thinkingBudget: 512, timeoutMs: 10_000 },
  { model: "gemini-3.5-flash", thinkingBudget: 512, timeoutMs: 8_000 },
  { model: "gemini-3.5-flash-lite", thinkingBudget: 512, timeoutMs: 10_000 },
  { model: "gemini-flash-lite-latest", timeoutMs: 8_000 },
  { model: "gemini-3.1-flash-lite", timeoutMs: 8_000 },
];

const ALL_POT_SIZES: PotSize[] = ["md", "sm", "lg", "xs", "xl"];
const ALL_POT_MATERIALS: PotMaterial[] = ["plastic", "terracotta", "ceramic"];

const SPECIES_CANDIDATE_SCHEMA = {
  type: "OBJECT",
  properties: {
    name: { type: "STRING" },
    scientificName: { type: "STRING" },
    subtitle: { type: "STRING" },
    careProfile: {
      type: "OBJECT",
      properties: {
        speciesProfile: {
          type: "STRING",
          enum: ["succulent", "thirsty", "mediterranean", "tropical"],
        },
        baseFrequencyDays: { type: "INTEGER" },
        checkDepthMinCm: { type: "INTEGER" },
        checkDepthMaxCm: { type: "INTEGER" },
        checkDepthLabel: { type: "STRING" },
        waterFactor: { type: "NUMBER" },
        noDrainageSensitivity: {
          type: "STRING",
          enum: ["low", "medium", "high"],
        },
        careTip: { type: "STRING" },
      },
      required: [
        "speciesProfile",
        "baseFrequencyDays",
        "checkDepthMinCm",
        "checkDepthMaxCm",
        "checkDepthLabel",
        "waterFactor",
        "noDrainageSensitivity",
      ],
    },
  },
  required: ["name", "scientificName", "subtitle", "careProfile"],
};

const GEMINI_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    plantDetected: { type: "BOOLEAN" },
    twoPlantsDetected: { type: "BOOLEAN" },
    twoPlantsReason: { type: "STRING" },
    speciesCandidates: {
      type: "ARRAY",
      items: SPECIES_CANDIDATE_SCHEMA,
    },
    secondarySpeciesCandidates: {
      type: "ARRAY",
      items: SPECIES_CANDIDATE_SCHEMA,
    },
    potSizeRanking: {
      type: "ARRAY",
      items: {
        type: "STRING",
        enum: ["xs", "sm", "md", "lg", "xl"],
      },
    },
    potSizeReason: { type: "STRING" },
    potMaterialRanking: {
      type: "ARRAY",
      items: {
        type: "STRING",
        enum: ["plastic", "terracotta", "ceramic"],
      },
    },
    potMaterialReason: { type: "STRING" },
    hasDrainage: { type: "BOOLEAN" },
    drainageReason: { type: "STRING" },
    location: {
      type: "STRING",
      enum: ["indoor", "balcony"],
    },
    locationReason: { type: "STRING" },
  },
  required: [
    "plantDetected",
    "twoPlantsDetected",
    "speciesCandidates",
    "potSizeRanking",
    "potMaterialRanking",
    "hasDrainage",
    "location",
  ],
};

const ANALYSIS_PROMPT = `Είσαι έμπειρος γεωπόνος και βοηθάς έναν χρήστη στην Ελλάδα να καταχωρίσει το φυτό του από μια φωτογραφία.
Απάντησε ΑΠΟΚΛΕΙΣΤΙΚΑ στα Ελληνικά (εκτός από τα τεχνικά enums) και επέστρεψε έγκυρο JSON.

Οδηγίες ανάλυσης:
1. plantDetected: true αν φαίνεται φυτό στη φωτογραφία, αλλιώς false.
2. twoPlantsDetected: true ΜΟΝΟ αν φαίνονται ξεκάθαρα ΔΥΟ διαφορετικά είδη φυτών φυτεμένα μέσα στην ΙΔΙΑ γλάστρα (όχι απλώς πολλά φύλλα/κλαδιά του ίδιου φυτού, και όχι μια άλλη ξεχωριστή γλάστρα στο φόντο). Αλλιώς false.
   - twoPlantsReason: αν twoPlantsDetected=true, πολύ σύντομη εξήγηση στα Ελληνικά (έως 90 χαρακτήρες, π.χ. "Φαίνονται δύο διαφορετικά φυτά μέσα στην ίδια γλάστρα.").
   - secondarySpeciesCandidates: αν twoPlantsDetected=true, δώσε 3 έως 4 υποψήφια είδη για το 2ο φυτό (διαφορετικό από το 1ο) με την ίδια δομή. Αν twoPlantsDetected=false, επέστρεψε κενή λίστα [].
3. speciesCandidates: Δώσε 3 έως 4 πιο πιθανές επιλογές είδους για το κύριο (1ο) φυτό με κοινό ελληνικό όνομα (π.χ. "Μονστέρα", "Πόθος", "Σπαθίφυλλο", "Φίκος Ελάστικα"), με πρώτη τη μεγαλύτερη πιθανότητα.
   - scientificName: Επίσημη λατινική βοτανική ονομασία (π.χ. "Monstera deliciosa", "Strelitzia reginae", "Epipremnum aureum").
   - subtitle: Πολύ σύντομη ελληνική περιγραφή (έως 65 χαρακτήρες).
   - careProfile για κάθε υποψήφιο είδος:
     - speciesProfile: ένα από "succulent" | "thirsty" | "mediterranean" | "tropical"
     - baseFrequencyDays: ακέραιος 2..28 (ημέρες ελέγχου την άνοιξη για μεσαία κεραμική γλάστρα σε εσωτερικό χώρο)
     - checkDepthMinCm, checkDepthMaxCm: ακέραιοι 1..25 (ρεαλιστικά εκ. βάθους ελέγχου χώματος ανάλογα με το μέγεθος γλάστρας)
     - checkDepthLabel: σύντομη ελληνική οδηγία ελέγχου (π.χ. "Όταν στεγνώσουν τα πρώτα 3–4 εκ. χώματος")
     - waterFactor: αριθμός 0.6..1.3 (σχετική ανάγκη ποσότητας νερού, 1.0 = κανονική, 0.7 = παχύφυτο, 1.15 = υδρόφιλο)
     - noDrainageSensitivity: "low" | "medium" | "high" (πόσο κινδυνεύει αν η γλάστρα δεν έχει τρύπες)
     - careTip: μία σύντομη πρακτική συμβουλή στα Ελληνικά (έως 140 χαρακτήρες).
4. potSizeRanking: Διάταξη των 4 πιο πιθανών μεγεθών γλάστρας από:
   - "xs": Πολύ μικρή (έως 10 εκ. διάμετρος)
   - "sm": Μικρή (11–15 εκ.)
   - "md": Μεσαία (16–22 εκ.)
   - "lg": Μεγάλη (23–30 εκ.)
   - "xl": Πολύ μεγάλη δαπέδου (31+ εκ.)
5. potMaterialRanking: Διάταξη των 3 υλικών ("plastic", "terracotta", "ceramic") από το πιο πιθανό στο λιγότερο πιθανό.
6. hasDrainage: true αν φαίνεται πιατάκι, γλάστρα φυτωρίου με τρύπες ή κλασική πήλινη/πλαστική με αποστράγγιση, false αν φαίνεται κλειστό διακοσμητικό κασπό χωρίς τρύπες.
7. location: "indoor" (εσωτερικός χώρος) ή "balcony" (μπαλκόνι / εξωτερικός χώρος) με βάση το φόντο και το φως.
8. potSizeReason, potMaterialReason, drainageReason, locationReason: πολύ σύντομες αιτιολογήσεις στα Ελληνικά (έως 90 χαρακτήρες η καθεμία).`;

function extractJsonPayload(raw: unknown): Record<string, unknown> | null {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  if (typeof raw !== "string") return null;

  let text = raw.trim();
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    text = fenceMatch[1].trim();
  }

  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    const firstBrace = text.indexOf("{");
    const lastBrace = text.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        const sliced = JSON.parse(text.slice(firstBrace, lastBrace + 1));
        if (sliced && typeof sliced === "object" && !Array.isArray(sliced)) {
          return sliced as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
  }
  return null;
}

function cleanShortGreekText(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.replace(/\s+/g, " ").trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : undefined;
}

function buildFallbackCareProfileForName(name: string): PlantCareProfile {
  const speciesProfile: SpeciesProfile = detectSpeciesProfile(name);
  const defaultsByProfile: Record<
    SpeciesProfile,
    { freq: number; min: number; max: number; waterFactor: number; sens: NoDrainageSensitivity }
  > = {
    succulent: { freq: 14, min: 5, max: 7, waterFactor: 0.7, sens: "high" },
    thirsty: { freq: 4, min: 1, max: 2, waterFactor: 1.15, sens: "medium" },
    mediterranean: { freq: 7, min: 3, max: 5, waterFactor: 0.95, sens: "medium" },
    tropical: { freq: 7, min: 3, max: 4, waterFactor: 1.0, sens: "medium" },
  };
  const cfg = defaultsByProfile[speciesProfile];
  return {
    speciesProfile,
    recognizedSpecies: name,
    baseFrequencyDays: cfg.freq,
    checkDepthMinCm: cfg.min,
    checkDepthMaxCm: cfg.max,
    waterFactor: cfg.waterFactor,
    noDrainageSensitivity: cfg.sens,
  };
}

function extractTextFromGeminiPayload(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const parts = (
    payload as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      }>;
    }
  )?.candidates?.[0]?.content?.parts;

  if (!Array.isArray(parts) || parts.length === 0) return "";

  const nonThought = parts
    .filter((part) => !part.thought && typeof part.text === "string")
    .map((part) => part.text ?? "")
    .join("")
    .trim();

  if (nonThought) return nonThought;

  return parts
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .join("")
    .trim();
}

function normalizeSpeciesCandidates(rawCandidates: unknown): SpeciesCandidate[] {
  const list = Array.isArray(rawCandidates) ? rawCandidates : [];
  const seen = new Set<string>();
  const result: SpeciesCandidate[] = [];

  for (const item of list) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const name = cleanShortGreekText(obj.name, 60);
    if (!name) continue;
    const key = name.toLocaleLowerCase("el-GR");
    if (seen.has(key)) continue;
    seen.add(key);

    const scientificName = cleanShortGreekText(obj.scientificName, 100);
    const subtitle =
      cleanShortGreekText(obj.subtitle, 90) || "Πρόταση αναγνώρισης από φωτογραφία";

    const rawProfile =
      obj.careProfile && typeof obj.careProfile === "object"
        ? {
            ...(obj.careProfile as Record<string, unknown>),
            recognizedSpecies: name,
            ...(scientificName ? { scientificName } : {}),
          }
        : null;

    const careProfile =
      sanitizeCareProfile(rawProfile) ?? buildFallbackCareProfileForName(name);
    if (scientificName && !careProfile.scientificName) {
      careProfile.scientificName = scientificName;
    }

    result.push({ name, scientificName, subtitle, careProfile });
    if (result.length >= 4) break;
  }

  for (const fallback of DEFAULT_SPECIES_CANDIDATES) {
    if (result.length >= 3) break;
    const key = fallback.name.toLocaleLowerCase("el-GR");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(fallback);
  }

  return result;
}

function normalizeRankedList<T extends string>(
  rawList: unknown,
  allowed: readonly T[],
  targetCount: number
): T[] {
  const allowedSet = new Set<string>(allowed);
  const seen = new Set<T>();
  const result: T[] = [];

  if (Array.isArray(rawList)) {
    for (const item of rawList) {
      if (typeof item !== "string") continue;
      const val = item.trim().toLowerCase() as T;
      if (!allowedSet.has(val) || seen.has(val)) continue;
      seen.add(val);
      result.push(val);
      if (result.length >= targetCount) break;
    }
  }

  for (const fallback of allowed) {
    if (result.length >= targetCount) break;
    if (!seen.has(fallback)) {
      seen.add(fallback);
      result.push(fallback);
    }
  }

  return result;
}

/**
 * Μετατρέπει την απάντηση του Gemini σε αυστηρά επικυρωμένο PlantAnalysisResult.
 */
export function parseAndNormalizeGeminiAnalysis(
  raw: unknown,
  meta?: { model?: string }
): PlantAnalysisResult {
  const obj = extractJsonPayload(raw);
  if (!obj) {
    return buildFallbackAnalysis(
      "Δεν ήταν δυνατή η ανάγνωση της απάντησης αναγνώρισης — συνεχίστε εύκολα στις κάρτες."
    );
  }

  const plantDetected =
    typeof obj.plantDetected === "boolean" ? obj.plantDetected : true;

  const speciesCandidates = normalizeSpeciesCandidates(obj.speciesCandidates);
  const twoPlantsDetected =
    typeof obj.twoPlantsDetected === "boolean" ? obj.twoPlantsDetected : false;
  const twoPlantsReason = twoPlantsDetected
    ? cleanShortGreekText(obj.twoPlantsReason, 130)
    : undefined;

  let secondarySpeciesCandidates: SpeciesCandidate[] = [];
  if (twoPlantsDetected) {
    const normalizedSecondary = normalizeSpeciesCandidates(
      obj.secondarySpeciesCandidates
    );
    const primaryKey = speciesCandidates[0]?.name.toLocaleLowerCase("el-GR");
    const hasExplicitSecondary =
      Array.isArray(obj.secondarySpeciesCandidates) &&
      obj.secondarySpeciesCandidates.length > 0;
    if (!hasExplicitSecondary && primaryKey) {
      secondarySpeciesCandidates = normalizedSecondary.filter(
        (c) => c.name.toLocaleLowerCase("el-GR") !== primaryKey
      );
    } else {
      secondarySpeciesCandidates = normalizedSecondary;
    }
  }

  const potSizeRanking = normalizeRankedList<PotSize>(
    obj.potSizeRanking,
    ALL_POT_SIZES,
    4
  );
  const potMaterialRanking = normalizeRankedList<PotMaterial>(
    obj.potMaterialRanking,
    ALL_POT_MATERIALS,
    3
  );
  const hasDrainage =
    typeof obj.hasDrainage === "boolean" ? obj.hasDrainage : true;
  const location: PlantLocation =
    obj.location === "balcony" ? "balcony" : "indoor";

  const notice = plantDetected
    ? null
    : "Δεν διακρίθηκε καθαρά το φυτό — προτείνονται βασικές επιλογές για γρήγορη διόρθωση.";

  return {
    source: "gemini",
    model: meta?.model,
    plantDetected,
    notice,
    speciesCandidates,
    potSizeRanking,
    potSizeReason: cleanShortGreekText(obj.potSizeReason, 110),
    potMaterialRanking,
    potMaterialReason: cleanShortGreekText(obj.potMaterialReason, 110),
    hasDrainage,
    drainageReason: cleanShortGreekText(obj.drainageReason, 110),
    location,
    locationReason: cleanShortGreekText(obj.locationReason, 110),
    twoPlantsDetected,
    ...(twoPlantsReason ? { twoPlantsReason } : {}),
    secondarySpeciesCandidates,
  };
}

function getOrderedGeminiModels(): string[] {
  const configured = process.env.GEMINI_MODEL?.trim();
  if (!configured) return DEFAULT_GEMINI_MODELS;
  return [
    configured,
    ...DEFAULT_GEMINI_MODELS.filter((model) => model !== configured),
  ];
}

/**
 * Αναλύει φωτογραφία φυτού & γλάστρας μέσω του δωρεάν Gemini API.
 * Σε προσωρινή αποτυχία επιστρέφει ασφαλές fallback ώστε να μη μπλοκάρει η ροή.
 */
export async function analyzePlantPhotoWithGemini(
  imageBuffer: Buffer,
  mimeType: string
): Promise<PlantAnalysisResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return buildFallbackAnalysis(
      "Η αυτόματη αναγνώριση δεν είναι ρυθμισμένη ακόμη — επιλέξτε εύκολα στις κάρτες."
    );
  }

  const safeMimeType =
    mimeType === "image/png" || mimeType === "image/webp"
      ? mimeType
      : "image/jpeg";
  const base64Data = imageBuffer.toString("base64");
  const models = getOrderedGeminiModels();
  const deadlineAt = Date.now() + 45_000;

  for (const model of models) {
    const remainingMs = deadlineAt - Date.now();
    if (remainingMs <= 1500) break;
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      Math.min(20_000, remainingMs)
    );

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: ANALYSIS_PROMPT },
                  {
                    inline_data: {
                      mime_type: safeMimeType,
                      data: base64Data,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 2400,
              responseMimeType: "application/json",
              responseSchema: GEMINI_RESPONSE_SCHEMA,
            },
          }),
        }
      );

      if (!response.ok) {
        continue;
      }

      const payload = await response.json().catch(() => null);
      const textPart = extractTextFromGeminiPayload(payload);

      if (!textPart) {
        continue;
      }

      const normalized = parseAndNormalizeGeminiAnalysis(textPart, { model });
      if (normalized.source === "gemini") {
        return normalized;
      }
    } catch {
      // Δοκιμή επόμενου δωρεάν μοντέλου Flash
    } finally {
      clearTimeout(timeoutId);
    }
  }

  return buildFallbackAnalysis(
    "Η αυτόματη αναγνώριση δεν απάντησε προσωρινά — μπορείτε να συνεχίσετε κανονικά χειροκίνητα."
  );
}

export interface CareEvaluationInput {
  name: string;
  scientificName?: string;
  companionName?: string;
  companionScientificName?: string;
  displayName?: string;
  potSize: PotSize;
  potMaterial: PotMaterial;
  hasDrainage: boolean;
  location: PlantLocation;
  notes?: string | null;
}

const SEASONAL_DEPTH_RANGE_SCHEMA = {
  type: "OBJECT",
  properties: {
    minCm: { type: "INTEGER" },
    maxCm: { type: "INTEGER" },
  },
  required: ["minCm", "maxCm"],
};

const CARE_EVALUATION_SCHEMA = {
  type: "OBJECT",
  properties: {
    recognizedSpecies: { type: "STRING" },
    scientificName: { type: "STRING" },
    speciesProfile: {
      type: "STRING",
      enum: ["succulent", "thirsty", "mediterranean", "tropical"],
    },
    baseFrequencyDays: { type: "INTEGER" },
    waterFactor: { type: "NUMBER" },
    noDrainageSensitivity: {
      type: "STRING",
      enum: ["low", "medium", "high"],
    },
    seasonalDepthCm: {
      type: "OBJECT",
      properties: {
        winter: SEASONAL_DEPTH_RANGE_SCHEMA,
        spring: SEASONAL_DEPTH_RANGE_SCHEMA,
        summer: SEASONAL_DEPTH_RANGE_SCHEMA,
        autumn: SEASONAL_DEPTH_RANGE_SCHEMA,
      },
      required: ["winter", "spring", "summer", "autumn"],
    },
    careTip: { type: "STRING" },
    companionCompatibility: {
      type: "STRING",
      enum: ["compatible", "caution", "incompatible"],
    },
    companionAdvice: { type: "STRING" },
  },
  required: [
    "recognizedSpecies",
    "speciesProfile",
    "baseFrequencyDays",
    "waterFactor",
    "noDrainageSensitivity",
    "seasonalDepthCm",
    "careTip",
  ],
};

function buildCareEvaluationPrompt(input: CareEvaluationInput): string {
  const maxDepth = POT_MAX_CHECK_DEPTH_CM[input.potSize];
  const speciesLine = input.scientificName?.trim()
    ? `${input.name} (${input.scientificName.trim()})`
    : input.name;
  const companionName = input.companionName?.trim();
  const companionLine = companionName
    ? input.companionScientificName?.trim()
      ? `${companionName} (${input.companionScientificName.trim()})`
      : companionName
    : "";
  const displayLine =
    input.displayName && input.displayName.trim() !== input.name.trim()
      ? `\n- Προσωπικό όνομα φυτού: ${input.displayName.trim()}`
      : "";
  const notesLine = input.notes?.trim() ? `\n- Σημειώσεις χρήστη: ${input.notes.trim()}` : "";

  const speciesSection = companionName
    ? `- 1ο φυτό στην ίδια γλάστρα: ${speciesLine}\n- 2ο φυτό στην ίδια γλάστρα: ${companionLine}`
    : `- Είδος: ${speciesLine}`;

  const companionInstructions = companionName
    ? `\n\nΕιδικές οδηγίες για 2 φυτά στην ίδια γλάστρα:
- Αυτά τα ΔΥΟ φυτά ζουν μαζί μέσα στην ΙΔΙΑ γλάστρα και μοιράζονται το ίδιο χώμα.
- Υπολόγισε την ΠΙΟ ΙΣΟΡΡΟΠΗΜΕΝΗ φροντίδα (baseFrequencyDays, waterFactor, seasonalDepthCm, noDrainageSensitivity) που σέβεται και προστατεύει ΚΑΙ τα δύο φυτά (ώστε να μη σαπίσει το πιο ευαίσθητο και να μη διψάσει υπερβολικά το άλλο).
- companionCompatibility:
  - "compatible": έχουν παρόμοιες/συμβατές ανάγκες στην ίδια γλάστρα.
  - "caution": θέλουν ήπια προσοχή & ισορροπία στο πότισμα.
  - "incompatible": έχουν αντίθετες ανάγκες (π.χ. παχύφυτο με υδρόφιλο) και συμφέρει να χωριστούν.
- companionAdvice: 1–2 σύντομες, ξεκάθαρες προτάσεις στα Ελληνικά (έως 240 χαρακτήρες) για τη συγκατοίκησή τους. Αν είναι ασύμβατα, πες καθαρά ότι συμφέρει να μεταφυτευτούν σε ξεχωριστές γλάστρες μόλις γίνει εφικτό και δώσε πρακτική συμβουλή μέχρι τότε.`
    : "";

  return `Είσαι έμπειρος γεωπόνος στην Ελλάδα και υπολογίζεις εξατομικευμένο πρόγραμμα φροντίδας για ${
    companionName ? "αυτή τη γλάστρα με 2 φυτά" : "το παρακάτω επιβεβαιωμένο φυτό"
  }.
Απάντησε ΑΠΟΚΛΕΙΣΤΙΚΑ στα Ελληνικά (εκτός από το scientificName και τα τεχνικά enums) σε έγκυρο JSON.

Στοιχεία φυτού:
${speciesSection}${displayLine}
- Μέγεθος γλάστρας: ${POT_SIZE_LABELS[input.potSize]} — ${POT_DEPTH_DESCRIPTIONS[input.potSize]}
- Υλικό γλάστρας: ${POT_MATERIAL_LABELS[input.potMaterial]}
- Αποστράγγιση: ${input.hasDrainage ? "Ναι, έχει τρύπες στον πάτο" : "Όχι, κλειστή γλάστρα χωρίς τρύπες"}
- Θέση: ${LOCATION_LABELS[input.location]}${notesLine}${companionInstructions}

Οδηγίες υπολογισμού:
1. recognizedSpecies: Καθαρό κοινό ελληνικό όνομα ${companionName ? "του 1ου φυτού" : "είδους"}.
2. scientificName: Επίσημη λατινική ονομασία ${companionName ? "του 1ου φυτού " : ""}(αν είναι γνωστή).
3. speciesProfile: "succulent" | "thirsty" | "mediterranean" | "tropical".
4. baseFrequencyDays: ακέραιος 2..28 (βασικό διάστημα ελέγχου σε ημέρες την Άνοιξη για μεσαία κεραμική γλάστρα εσωτερικού χώρου με τρύπες — η εφαρμογή προσαρμόζει επιπλέον αυτόματα για μέγεθος, υλικό, εποχή, αποστράγγιση και θέση).
5. waterFactor: αριθμός 0.55..1.35 (σχετική ανάγκη δόσης νερού: 0.65-0.75 για παχύφυτα, 1.0 κανονική, 1.15-1.25 για υδρόφιλα).
6. noDrainageSensitivity: "low" | "medium" | "high".
7. seasonalDepthCm: Ρεαλιστικό βάθος ελέγχου χώματος (σε ακέραια εκατοστά, minCm <= maxCm, από 1 έως ${maxDepth} εκ. — ΧΩΡΙΣ τεχνητό όριο 10 εκ.) ειδικά για ΑΥΤΟ το είδος, ΑΥΤΗ τη γλάστρα (${POT_SIZE_LABELS[input.potSize]}), ΑΥΤΟ το υλικό και ΑΥΤΗ τη θέση σε κάθε εποχή στην Ελλάδα:
   - winter (Χειμώνας): πιο βαθύ στέγνωμα (π.χ. Στρελίτσια σε γλάστρα 23–30 εκ.: 12–15 εκ.).
   - spring (Άνοιξη): ενδιάμεσο βάθος ελέγχου.
   - summer (Καλοκαίρι): πιο ρηχός έλεγχος λόγω ενεργής ανάπτυξης & εξάτμισης (π.χ. Στρελίτσια σε γλάστρα 23–30 εκ.: 6–9 εκ.).
   - autumn (Φθινόπωρο): ενδιάμεσο προς χειμερινό βάθος.
8. careTip: 1–2 σύντομες πρακτικές συμβουλές στα Ελληνικά (έως 200 χαρακτήρες) ειδικά για ${
    companionName ? "αυτόν τον συνδυασμό στη συγκεκριμένη γλάστρα και θέση" : "αυτό το φυτό στη συγκεκριμένη γλάστρα και θέση"
  }.`;
}

function buildFallbackCareEvaluation(
  input: CareEvaluationInput,
  notice: string | null = null
): CareEvaluationResult {
  const cleanCompanion = cleanShortGreekText(input.companionName, 80);
  const base = cleanCompanion
    ? computeBalancedCompanionCareProfile({
        primaryName: input.name,
        primaryScientificName: input.scientificName,
        companionName: cleanCompanion,
        companionScientificName: input.companionScientificName,
        potSize: input.potSize,
      })
    : buildFallbackCareProfileForName(input.name);
  const seasons: SeasonKey[] = ["winter", "spring", "summer", "autumn"];
  const seasonalDepthCm = {
    winter: computeEffectiveCheckDepth({
      profile: base.speciesProfile,
      potSize: input.potSize,
      season: "winter",
    }),
    spring: computeEffectiveCheckDepth({
      profile: base.speciesProfile,
      potSize: input.potSize,
      season: "spring",
    }),
    summer: computeEffectiveCheckDepth({
      profile: base.speciesProfile,
      potSize: input.potSize,
      season: "summer",
    }),
    autumn: computeEffectiveCheckDepth({
      profile: base.speciesProfile,
      potSize: input.potSize,
      season: "autumn",
    }),
  };

  void seasons;
  return {
    source: "fallback",
    careProfile: {
      ...base,
      recognizedSpecies: cleanShortGreekText(input.name, 80) || base.recognizedSpecies,
      scientificName: cleanShortGreekText(input.scientificName, 100),
      checkDepthMinCm: seasonalDepthCm.spring.minCm,
      checkDepthMaxCm: seasonalDepthCm.spring.maxCm,
      seasonalDepthCm,
      evaluatedForPotSize: input.potSize,
      evaluatedForMaterial: input.potMaterial,
      evaluatedForLocation: input.location,
      evaluatedForDrainage: input.hasDrainage,
      evaluatedAt: new Date().toISOString(),
    },
    notice,
  };
}

function clampSeasonRangeToPot(
  raw: unknown,
  potSize: PotSize,
  fallback: SeasonalDepthRange
): SeasonalDepthRange {
  const maxAllowed = POT_MAX_CHECK_DEPTH_CM[potSize];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return fallback;
  }
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.minCm !== "number" ||
    !Number.isFinite(obj.minCm) ||
    typeof obj.maxCm !== "number" ||
    !Number.isFinite(obj.maxCm)
  ) {
    return fallback;
  }
  const rawMin = Math.max(1, Math.min(maxAllowed, Math.round(obj.minCm)));
  const rawMax = Math.max(1, Math.min(maxAllowed, Math.round(obj.maxCm)));
  return {
    minCm: Math.min(rawMin, rawMax),
    maxCm: Math.max(rawMin, rawMax),
  };
}

/**
 * Μετατρέπει την απάντηση εξατομικευμένης φροντίδας του Gemini σε επικυρωμένο CareEvaluationResult.
 */
export function parseAndNormalizeCareEvaluation(
  raw: unknown,
  input: CareEvaluationInput,
  meta?: { model?: string }
): CareEvaluationResult {
  const obj = extractJsonPayload(raw);
  if (!obj) {
    return buildFallbackCareEvaluation(
      input,
      "Δεν ήταν δυνατή η ανάγνωση της εξατομικευμένης αξιολόγησης — εφαρμόστηκαν ασφαλείς προεπιλογές."
    );
  }

  const recognizedSpecies =
    cleanShortGreekText(obj.recognizedSpecies, 80) ||
    cleanShortGreekText(input.name, 80) ||
    "Φυτό";
  const scientificName =
    cleanShortGreekText(obj.scientificName, 100) ||
    cleanShortGreekText(input.scientificName, 100);

  const sanitizedBase = sanitizeCareProfile({
    ...obj,
    recognizedSpecies,
    scientificName,
    checkDepthMinCm: 3,
    checkDepthMaxCm: 5,
  });

  if (!sanitizedBase) {
    return buildFallbackCareEvaluation(
      input,
      "Η απάντηση φροντίδας δεν ήταν πλήρης — εφαρμόστηκαν ασφαλείς προεπιλογές."
    );
  }

  const rawSeasonal =
    obj.seasonalDepthCm &&
    typeof obj.seasonalDepthCm === "object" &&
    !Array.isArray(obj.seasonalDepthCm)
      ? (obj.seasonalDepthCm as Record<string, unknown>)
      : {};

  const seasonalDepthCm = {
    winter: clampSeasonRangeToPot(
      rawSeasonal.winter,
      input.potSize,
      computeEffectiveCheckDepth({
        profile: sanitizedBase.speciesProfile,
        potSize: input.potSize,
        season: "winter",
      })
    ),
    spring: clampSeasonRangeToPot(
      rawSeasonal.spring,
      input.potSize,
      computeEffectiveCheckDepth({
        profile: sanitizedBase.speciesProfile,
        potSize: input.potSize,
        season: "spring",
      })
    ),
    summer: clampSeasonRangeToPot(
      rawSeasonal.summer,
      input.potSize,
      computeEffectiveCheckDepth({
        profile: sanitizedBase.speciesProfile,
        potSize: input.potSize,
        season: "summer",
      })
    ),
    autumn: clampSeasonRangeToPot(
      rawSeasonal.autumn,
      input.potSize,
      computeEffectiveCheckDepth({
        profile: sanitizedBase.speciesProfile,
        potSize: input.potSize,
        season: "autumn",
      })
    ),
  };

  const cleanCompanionName = cleanShortGreekText(input.companionName, 80);
  const cleanCompanionSci = cleanShortGreekText(input.companionScientificName, 100);
  let companionFields: Pick<
    PlantCareProfile,
    "companionPlant" | "companionCompatibility" | "companionAdvice"
  > = {};

  if (cleanCompanionName) {
    const companionProfile = detectSpeciesProfile(cleanCompanionName);
    const fallbackAssessment = assessSpeciesCompatibility(
      sanitizedBase.speciesProfile,
      companionProfile
    );
    const parsedCompatibility = sanitizeCompanionCompatibility(obj.companionCompatibility);
    const parsedAdvice = cleanShortGreekText(obj.companionAdvice, 260);
    companionFields = {
      companionPlant: {
        name: cleanCompanionName,
        ...(cleanCompanionSci ? { scientificName: cleanCompanionSci } : {}),
        speciesProfile: companionProfile,
      },
      companionCompatibility: parsedCompatibility ?? fallbackAssessment.compatibility,
      companionAdvice: parsedAdvice ?? fallbackAssessment.defaultAdvice,
    };
  }

  const careProfile: PlantCareProfile = {
    ...sanitizedBase,
    recognizedSpecies,
    scientificName,
    checkDepthMinCm: seasonalDepthCm.spring.minCm,
    checkDepthMaxCm: seasonalDepthCm.spring.maxCm,
    seasonalDepthCm,
    evaluatedForPotSize: input.potSize,
    evaluatedForMaterial: input.potMaterial,
    evaluatedForLocation: input.location,
    evaluatedForDrainage: input.hasDrainage,
    evaluationModel: meta?.model,
    evaluatedAt: new Date().toISOString(),
    ...companionFields,
  };

  return {
    source: "gemini",
    model: meta?.model,
    careProfile,
    notice: null,
  };
}

function getOrderedGeminiCareModels(): GeminiModelConfig[] {
  const configured = process.env.GEMINI_CARE_MODEL?.trim();
  if (!configured) return DEFAULT_GEMINI_CARE_MODELS;
  return [
    { model: configured, timeoutMs: 14_000 },
    ...DEFAULT_GEMINI_CARE_MODELS.filter((cfg) => cfg.model !== configured),
  ];
}

/**
 * Υπολογίζει εξατομικευμένο προφίλ φροντίδας με πιο έξυπνο δωρεάν μοντέλο Gemini
 * αφού επιβεβαιωθούν είδος, μέγεθος/υλικό γλάστρας, αποστράγγιση και θέση.
 */
export async function evaluatePlantCareWithGemini(
  input: CareEvaluationInput
): Promise<CareEvaluationResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return buildFallbackCareEvaluation(
      input,
      "Η έξυπνη αξιολόγηση δεν είναι ρυθμισμένη — χρησιμοποιούνται βασικοί κανόνες φροντίδας."
    );
  }

  const prompt = buildCareEvaluationPrompt(input);
  const models = getOrderedGeminiCareModels();
  const deadlineAt = Date.now() + GEMINI_CARE_DEADLINE_MS;

  for (const cfg of models) {
    const remainingMs = deadlineAt - Date.now();
    if (remainingMs <= 1500) break;
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      Math.min(cfg.timeoutMs, remainingMs)
    );

    try {
      const generationConfig: Record<string, unknown> = {
        temperature: 0.2,
        maxOutputTokens: 2048,
        responseMimeType: "application/json",
        responseSchema: CARE_EVALUATION_SCHEMA,
      };
      if (typeof cfg.thinkingBudget === "number") {
        generationConfig.thinkingConfig = { thinkingBudget: cfg.thinkingBudget };
      }

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          cfg.model
        )}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig,
          }),
        }
      );

      if (!response.ok) {
        continue;
      }

      const payload = await response.json().catch(() => null);
      const textPart = extractTextFromGeminiPayload(payload);

      if (!textPart) {
        continue;
      }

      const evaluated = parseAndNormalizeCareEvaluation(textPart, input, {
        model: cfg.model,
      });
      if (evaluated.source === "gemini") {
        return evaluated;
      }
    } catch {
      // Δοκιμή επόμενου δωρεάν μοντέλου
    } finally {
      clearTimeout(timeoutId);
    }
  }

  return buildFallbackCareEvaluation(
    input,
    "Η έξυπνη αξιολόγηση δεν απάντησε προσωρινά — εφαρμόστηκαν ασφαλείς προεπιλογές."
  );
}

export const GEMINI_DOCTOR_DEADLINE_MS = 52_000;

export const DEFAULT_GEMINI_DOCTOR_MODELS: GeminiModelConfig[] = [
  { model: "gemini-3-flash-preview", thinkingBudget: 512, timeoutMs: 14_000 },
  { model: "gemini-3.8-flash", thinkingBudget: 512, timeoutMs: 10_000 },
  { model: "gemini-3.5-flash", thinkingBudget: 512, timeoutMs: 8_000 },
  { model: "gemini-3.5-flash-lite", thinkingBudget: 512, timeoutMs: 10_000 },
  { model: "gemini-flash-lite-latest", timeoutMs: 8_000 },
  { model: "gemini-3.1-flash-lite", timeoutMs: 8_000 },
];

export interface PlantDiagnosisInput {
  name: string;
  recognizedSpecies?: string;
  scientificName?: string;
  companionSpecies?: string;
  companionScientificName?: string;
  potSize: PotSize;
  potMaterial: PotMaterial;
  hasDrainage: boolean;
  location: PlantLocation;
  room?: string | null;
  seasonLabel: string;
  frequencyDays: number;
  waterDisplay: string;
  lastWateredLabel?: string | null;
  recentWateringsSummary?: string | null;
  notes?: string | null;
  userSymptom?: string | null;
}

const DIAGNOSIS_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    plantVisible: { type: "BOOLEAN" },
    severity: {
      type: "STRING",
      enum: ["healthy", "mild", "moderate", "urgent"],
    },
    title: { type: "STRING" },
    summary: { type: "STRING" },
    likelyCauses: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    rescueSteps: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    whatToAvoid: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    followUpTip: { type: "STRING" },
  },
  required: [
    "plantVisible",
    "severity",
    "title",
    "summary",
    "likelyCauses",
    "rescueSteps",
    "whatToAvoid",
  ],
};

function buildPlantDiagnosisPrompt(input: PlantDiagnosisInput): string {
  const speciesText =
    input.recognizedSpecies && input.recognizedSpecies.trim() !== input.name.trim()
      ? `${input.name} (είδος: ${input.recognizedSpecies.trim()}${
          input.scientificName ? `, ${input.scientificName}` : ""
        })`
      : input.scientificName
        ? `${input.name} (${input.scientificName})`
        : input.name;

  const companionLine = input.companionSpecies?.trim()
    ? `\n- Συγκατοικεί στην ίδια γλάστρα με: ${input.companionSpecies.trim()}${
        input.companionScientificName?.trim()
          ? ` (${input.companionScientificName.trim()})`
          : ""
      } (συνυπολόγισε πιθανή ασυμβατότητα υγρασίας ή ανταγωνισμό ριζών)`
    : "";
  const roomLine = input.room?.trim() ? `\n- Δωμάτιο / Σημείο: ${input.room.trim()}` : "";
  const lastWateredLine = input.lastWateredLabel
    ? `\n- Τελευταίο πότισμα: ${input.lastWateredLabel}`
    : "\n- Τελευταίο πότισμα: Δεν έχει καταγραφεί ακόμη";
  const recentLine = input.recentWateringsSummary
    ? `\n- Πρόσφατα ποτίσματα: ${input.recentWateringsSummary}`
    : "";
  const notesLine = input.notes?.trim()
    ? `\n- Σημειώσεις χρήστη: ${input.notes.trim()}`
    : "";
  const symptomLine = input.userSymptom?.trim()
    ? `\n- Τι παρατήρησε ο χρήστης: ${input.userSymptom.trim()}`
    : "";

  return `Είσαι ζεστός, πρακτικός «Γιατρός Φυτών» στην Ελλάδα και βοηθάς έναν απλό χρήστη να καταλάβει τι έπαθε το φυτό του από μια φωτογραφία.
Απάντησε ΑΠΟΚΛΕΙΣΤΙΚΑ σε απλά, καθημερινά Ελληνικά (εκτός από το enum severity) σε έγκυρο JSON.
ΜΗΝ χρησιμοποιείς δύσκολους βοτανικούς ή χημικούς όρους και ΜΗΝ προτείνεις σκληρά χημικά φάρμακα — δώσε ήπιες, ασφαλείς οικιακές λύσεις (π.χ. έλεγχος χώματος, αλλαγή φωτός, αερισμός, καθάρισμα φύλλων με νωπό πανί ή λίγο διάλυμα πράσινου σαπουνιού, κλάδεμα ξερών φύλλων).

Στοιχεία φυτού από την καρτέλα του:
- Φυτό: ${speciesText}${companionLine}
- Μέγεθος γλάστρας: ${POT_SIZE_LABELS[input.potSize]}
- Υλικό γλάστρας: ${POT_MATERIAL_LABELS[input.potMaterial]}
- Τρύπες αποστράγγισης: ${
    input.hasDrainage ? "Ναι, έχει τρύπες" : "Όχι, κλειστή γλάστρα χωρίς τρύπες"
  }
- Θέση: ${LOCATION_LABELS[input.location]}${roomLine}
- Εποχή στην Ελλάδα: ${input.seasonLabel}
- Πρόγραμμα ποτίσματος: κάθε ${input.frequencyDays} ημέρες (${input.waterDisplay})${lastWateredLine}${recentLine}${notesLine}${symptomLine}

Οδηγίες διάγνωσης:
1. Αν στη φωτογραφία ΔΕΝ φαίνεται καθαρά φυτό, φύλλα ή χώμα (ή είναι πολύ θολή / σκοτεινή):
   - plantVisible: false
   - severity: "mild"
   - title: σύντομος φιλικός τίτλος (π.χ. "Δεν φάνηκε καθαρά το φυτό")
   - summary: απλή εξήγηση ότι χρειάζεται πιο καθαρή κοντινή φωτογραφία.
   - likelyCauses: []
   - rescueSteps: 2 απλές οδηγίες για καλύτερη φωτογραφία (π.χ. καλό φως ημέρας, κοντινή λήψη στο φύλλο που έχει θέμα).
   - whatToAvoid: []
2. Αν το φυτό φαίνεται υγιές και χωρίς πρόβλημα:
   - plantVisible: true
   - severity: "healthy"
   - title: ζεστός καθησυχαστικός τίτλος
   - summary: 1–2 απλές προτάσεις που εξηγούν ότι το φυτό φαίνεται σε καλή κατάσταση.
   - likelyCauses: []
   - rescueSteps: 2 απλές προληπτικές συμβουλές φροντίδας.
   - whatToAvoid: 1 απλό λάθος που καλό είναι να αποφεύγεται.
3. Αν φαίνεται πρόβλημα (π.χ. υπερβολικό νερό, έλλειψη νερού, λίγος ή πολύς ήλιος, ξηρός αέρας, παράσιτα, μούχλα, έλλειψη θρεπτικών, ρεύμα αέρα, μικρή γλάστρα):
   - plantVisible: true
   - severity: "mild" | "moderate" | "urgent"
   - title: σύντομος ξεκάθαρος τίτλος στα Ελληνικά (έως 75 χαρακτήρες, π.χ. "Πιθανό υπερβολικό πότισμα" ή "Έντονος ήλιος & ξηρός αέρας").
   - summary: 1–2 απλές, κατανοητές προτάσεις που συνδυάζουν τη φωτογραφία με τα στοιχεία της γλάστρας/θέσης/ποτισμάτων.
   - likelyCauses: 1 έως 3 πιθανές αιτίες σε απλά Ελληνικά.
   - rescueSteps: 2 έως 5 πρακτικά βήματα διάσωσης με σειρά προτεραιότητας.
   - whatToAvoid: 1 έως 2 πράγματα που πρέπει να αποφύγει ο χρήστης τώρα.
   - followUpTip: 1 σύντομη πρόταση για το πότε θα φανεί βελτίωση (έως 150 χαρακτήρες).`;
}

function buildFallbackPlantDiagnosis(
  notice: string,
  meta?: { model?: string; userSymptom?: string; now?: Date }
): PlantDiagnosisResult {
  const diagnosedAt = (meta?.now ?? new Date()).toISOString();
  const diagnosis: PlantDiagnosis = {
    title: "Ο Γιατρός Φυτών δεν μπόρεσε να ολοκληρώσει τον έλεγχο",
    severity: "mild",
    summary: notice,
    likelyCauses: [],
    rescueSteps: [
      "Δοκιμάστε ξανά σε λίγο με μια καθαρή φωτογραφία σε καλό φως ημέρας.",
      "Μέχρι τότε, ελέγξτε με το δάχτυλο αν το χώμα είναι υγρό ή στεγνό πριν ποτίσετε.",
    ],
    whatToAvoid: [
      "Μην δώσετε επιπλέον νερό αν το χώμα είναι ακόμα υγρό στο βάθος.",
    ],
    plantVisible: false,
    ...(meta?.userSymptom ? { userSymptom: meta.userSymptom } : {}),
    diagnosedAt,
    ...(meta?.model ? { model: meta.model } : {}),
  };

  return {
    source: "fallback",
    model: meta?.model,
    diagnosis,
    notice,
  };
}

/**
 * Μετατρέπει την απάντηση του Γιατρού Φυτών (Gemini) σε επικυρωμένο PlantDiagnosisResult.
 */
export function parseAndNormalizePlantDiagnosis(
  raw: unknown,
  meta?: { model?: string; userSymptom?: string; now?: Date }
): PlantDiagnosisResult {
  const obj = extractJsonPayload(raw);
  if (!obj) {
    return buildFallbackPlantDiagnosis(
      "Δεν ήταν δυνατή η ανάγνωση της διάγνωσης — δοκιμάστε ξανά με μια πιο καθαρή φωτογραφία.",
      meta
    );
  }

  const diagnosedAt = (meta?.now ?? new Date()).toISOString();
  const sanitized = sanitizePlantDiagnosis({
    ...obj,
    diagnosedAt,
    ...(meta?.userSymptom ? { userSymptom: meta.userSymptom } : {}),
    ...(meta?.model ? { model: meta.model } : {}),
  });

  if (!sanitized) {
    return buildFallbackPlantDiagnosis(
      "Η απάντηση του Γιατρού Φυτών δεν ήταν πλήρης — δοκιμάστε ξανά.",
      meta
    );
  }

  const defaultStepsByVisibility: Record<DiagnosisSeverity, string[]> = {
    healthy: [
      "Συνεχίστε το κανονικό πρόγραμμα ελέγχου του χώματος.",
      "Καθαρίζετε πού και πού τα φύλλα από τη σκόνη με ένα μαλακό νωπό πανί.",
    ],
    mild: sanitized.plantVisible
      ? [
          "Ελέγξτε την υγρασία του χώματος πριν από το επόμενο πότισμα.",
          "Παρακολουθήστε τα νέα φύλλα για τις επόμενες 5–7 ημέρες.",
        ]
      : [
          "Πλησιάστε λίγο περισσότερο στο σημείο του φυτού που έχει το πρόβλημα.",
          "Βγάλτε τη φωτογραφία σε καλό φυσικό φως χωρίς έντονες σκιές.",
        ],
    moderate: [
      "Ελέγξτε το χώμα σε βάθος πριν ποτίσετε ξανά.",
      "Απομακρύνετε προσεκτικά όσα φύλλα έχουν ξεραθεί εντελώς.",
    ],
    urgent: [
      "Ελέγξτε αμέσως το χώμα και το πιατάκι για στάσιμο νερό.",
      "Μετακινήστε το φυτό σε φωτεινό σημείο χωρίς καυτό ήλιο ή παγωμένο αέρα.",
    ],
  };

  const rescueSteps =
    sanitized.rescueSteps.length > 0
      ? sanitized.rescueSteps
      : defaultStepsByVisibility[sanitized.severity];

  return {
    source: "gemini",
    model: meta?.model,
    diagnosis: {
      ...sanitized,
      rescueSteps,
    },
    notice: null,
  };
}

function getOrderedGeminiDoctorModels(): GeminiModelConfig[] {
  const configured = process.env.GEMINI_DOCTOR_MODEL?.trim();
  if (!configured) return DEFAULT_GEMINI_DOCTOR_MODELS;
  return [
    { model: configured, timeoutMs: 14_000 },
    ...DEFAULT_GEMINI_DOCTOR_MODELS.filter((cfg) => cfg.model !== configured),
  ];
}

/**
 * Αναλύει φωτογραφία φύλλου/φυτού με το δωρεάν Gemini Vision API για διάγνωση προβλημάτων.
 * Δεν αποθηκεύει πουθενά τη φωτογραφία.
 */
export async function diagnosePlantPhotoWithGemini(
  imageBuffer: Buffer,
  mimeType: string,
  input: PlantDiagnosisInput
): Promise<PlantDiagnosisResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const cleanSymptom = cleanShortGreekText(input.userSymptom, 220);

  if (!apiKey) {
    return buildFallbackPlantDiagnosis(
      "Ο Γιατρός Φυτών δεν είναι ρυθμισμένος ακόμη — λείπει το κλειδί Gemini.",
      { userSymptom: cleanSymptom }
    );
  }

  const safeMimeType =
    mimeType === "image/png" || mimeType === "image/webp"
      ? mimeType
      : "image/jpeg";
  const base64Data = imageBuffer.toString("base64");
  const prompt = buildPlantDiagnosisPrompt(input);
  const models = getOrderedGeminiDoctorModels();
  const deadlineAt = Date.now() + GEMINI_DOCTOR_DEADLINE_MS;

  for (const cfg of models) {
    const remainingMs = deadlineAt - Date.now();
    if (remainingMs <= 1500) break;
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      Math.min(cfg.timeoutMs, remainingMs)
    );

    try {
      const generationConfig: Record<string, unknown> = {
        temperature: 0.25,
        maxOutputTokens: 2200,
        responseMimeType: "application/json",
        responseSchema: DIAGNOSIS_RESPONSE_SCHEMA,
      };
      if (typeof cfg.thinkingBudget === "number") {
        generationConfig.thinkingConfig = { thinkingBudget: cfg.thinkingBudget };
      }

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          cfg.model
        )}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  {
                    inline_data: {
                      mime_type: safeMimeType,
                      data: base64Data,
                    },
                  },
                ],
              },
            ],
            generationConfig,
          }),
        }
      );

      if (!response.ok) {
        continue;
      }

      const payload = await response.json().catch(() => null);
      const textPart = extractTextFromGeminiPayload(payload);

      if (!textPart) {
        continue;
      }

      const parsed = parseAndNormalizePlantDiagnosis(textPart, {
        model: cfg.model,
        userSymptom: cleanSymptom,
      });
      if (parsed.source === "gemini") {
        return parsed;
      }
    } catch {
      // Δοκιμή επόμενου δωρεάν μοντέλου Gemini
    } finally {
      clearTimeout(timeoutId);
    }
  }

  return buildFallbackPlantDiagnosis(
    "Ο Γιατρός Φυτών δεν απάντησε προσωρινά — δοκιμάστε ξανά σε λίγο.",
    { userSymptom: cleanSymptom }
  );
}
