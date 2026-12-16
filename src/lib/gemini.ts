import {
  buildFallbackAnalysis,
  DEFAULT_SPECIES_CANDIDATES,
} from "./analysis-defaults";
import {
  CareEvaluationResult,
  LOCATION_LABELS,
  NoDrainageSensitivity,
  PlantAnalysisResult,
  PlantCareProfile,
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

export const DEFAULT_GEMINI_CARE_MODELS: GeminiModelConfig[] = [
  { model: "gemini-3.8-flash", thinkingBudget: 512, timeoutMs: 18_000 },
  { model: "gemini-3.6-flash", thinkingBudget: 512, timeoutMs: 16_000 },
  { model: "gemini-3.5-flash", timeoutMs: 14_000 },
  { model: "gemini-3.5-flash-lite", timeoutMs: 10_000 },
  { model: "gemini-3.1-flash-lite", timeoutMs: 10_000 },
];

const ALL_POT_SIZES: PotSize[] = ["md", "sm", "lg", "xs", "xl"];
const ALL_POT_MATERIALS: PotMaterial[] = ["plastic", "terracotta", "ceramic"];

const GEMINI_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    plantDetected: { type: "BOOLEAN" },
    speciesCandidates: {
      type: "ARRAY",
      items: {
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
      },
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
2. speciesCandidates: Δώσε 3 έως 4 πιο πιθανές επιλογές είδους φυτού με κοινό ελληνικό όνομα (π.χ. "Μονστέρα", "Πόθος", "Σπαθίφυλλο", "Φίκος Ελάστικα"), με πρώτη τη μεγαλύτερη πιθανότητα.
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
3. potSizeRanking: Διάταξη των 4 πιο πιθανών μεγεθών γλάστρας από:
   - "xs": Πολύ μικρή (έως 10 εκ. διάμετρος)
   - "sm": Μικρή (11–15 εκ.)
   - "md": Μεσαία (16–22 εκ.)
   - "lg": Μεγάλη (23–30 εκ.)
   - "xl": Πολύ μεγάλη δαπέδου (31+ εκ.)
4. potMaterialRanking: Διάταξη των 3 υλικών ("plastic", "terracotta", "ceramic") από το πιο πιθανό στο λιγότερο πιθανό.
5. hasDrainage: true αν φαίνεται πιατάκι, γλάστρα φυτωρίου με τρύπες ή κλασική πήλινη/πλαστική με αποστράγγιση, false αν φαίνεται κλειστό διακοσμητικό κασπό χωρίς τρύπες.
6. location: "indoor" (εσωτερικός χώρος) ή "balcony" (μπαλκόνι / εξωτερικός χώρος) με βάση το φόντο και το φως.
7. potSizeReason, potMaterialReason, drainageReason, locationReason: πολύ σύντομες αιτιολογήσεις στα Ελληνικά (έως 90 χαρακτήρες η καθεμία).`;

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

  for (const model of models) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20_000);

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
              maxOutputTokens: 1400,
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
  const displayLine =
    input.displayName && input.displayName.trim() !== input.name.trim()
      ? `\n- Προσωπικό όνομα φυτού: ${input.displayName.trim()}`
      : "";
  const notesLine = input.notes?.trim() ? `\n- Σημειώσεις χρήστη: ${input.notes.trim()}` : "";

  return `Είσαι έμπειρος γεωπόνος στην Ελλάδα και υπολογίζεις εξατομικευμένο πρόγραμμα φροντίδας για το παρακάτω επιβεβαιωμένο φυτό.
Απάντησε ΑΠΟΚΛΕΙΣΤΙΚΑ στα Ελληνικά (εκτός από το scientificName και τα τεχνικά enums) σε έγκυρο JSON.

Στοιχεία φυτού:
- Είδος: ${speciesLine}${displayLine}
- Μέγεθος γλάστρας: ${POT_SIZE_LABELS[input.potSize]} — ${POT_DEPTH_DESCRIPTIONS[input.potSize]}
- Υλικό γλάστρας: ${POT_MATERIAL_LABELS[input.potMaterial]}
- Αποστράγγιση: ${input.hasDrainage ? "Ναι, έχει τρύπες στον πάτο" : "Όχι, κλειστή γλάστρα χωρίς τρύπες"}
- Θέση: ${LOCATION_LABELS[input.location]}${notesLine}

Οδηγίες υπολογισμού:
1. recognizedSpecies: Καθαρό κοινό ελληνικό όνομα είδους.
2. scientificName: Επίσημη λατινική ονομασία (αν είναι γνωστή).
3. speciesProfile: "succulent" | "thirsty" | "mediterranean" | "tropical".
4. baseFrequencyDays: ακέραιος 2..28 (βασικό διάστημα ελέγχου σε ημέρες την Άνοιξη για μεσαία κεραμική γλάστρα εσωτερικού χώρου με τρύπες — η εφαρμογή προσαρμόζει επιπλέον αυτόματα για μέγεθος, υλικό, εποχή, αποστράγγιση και θέση).
5. waterFactor: αριθμός 0.55..1.35 (σχετική ανάγκη δόσης νερού: 0.65-0.75 για παχύφυτα, 1.0 κανονική, 1.15-1.25 για υδρόφιλα).
6. noDrainageSensitivity: "low" | "medium" | "high".
7. seasonalDepthCm: Ρεαλιστικό βάθος ελέγχου χώματος (σε ακέραια εκατοστά, minCm <= maxCm, από 1 έως ${maxDepth} εκ. — ΧΩΡΙΣ τεχνητό όριο 10 εκ.) ειδικά για ΑΥΤΟ το είδος, ΑΥΤΗ τη γλάστρα (${POT_SIZE_LABELS[input.potSize]}), ΑΥΤΟ το υλικό και ΑΥΤΗ τη θέση σε κάθε εποχή στην Ελλάδα:
   - winter (Χειμώνας): πιο βαθύ στέγνωμα (π.χ. Στρελίτσια σε γλάστρα 23–30 εκ.: 12–15 εκ.).
   - spring (Άνοιξη): ενδιάμεσο βάθος ελέγχου.
   - summer (Καλοκαίρι): πιο ρηχός έλεγχος λόγω ενεργής ανάπτυξης & εξάτμισης (π.χ. Στρελίτσια σε γλάστρα 23–30 εκ.: 6–9 εκ.).
   - autumn (Φθινόπωρο): ενδιάμεσο προς χειμερινό βάθος.
8. careTip: 1–2 σύντομες πρακτικές συμβουλές στα Ελληνικά (έως 200 χαρακτήρες) ειδικά για αυτό το φυτό στη συγκεκριμένη γλάστρα και θέση.`;
}

function buildFallbackCareEvaluation(
  input: CareEvaluationInput,
  notice: string | null = null
): CareEvaluationResult {
  const base = buildFallbackCareProfileForName(input.name);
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
    { model: configured, timeoutMs: 18_000 },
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

  for (const cfg of models) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), cfg.timeoutMs);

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
