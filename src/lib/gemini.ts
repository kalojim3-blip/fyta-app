import {
  buildFallbackAnalysis,
  DEFAULT_SPECIES_CANDIDATES,
} from "./analysis-defaults";
import {
  NoDrainageSensitivity,
  PlantAnalysisResult,
  PlantCareProfile,
  PlantLocation,
  PotMaterial,
  PotSize,
  SpeciesCandidate,
  SpeciesProfile,
} from "./types";
import { detectSpeciesProfile, sanitizeCareProfile } from "./watering";

export const DEFAULT_GEMINI_MODELS: string[] = [
  "gemini-flash-lite-latest",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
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
        required: ["name", "subtitle", "careProfile"],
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
   - subtitle: Πολύ σύντομη ελληνική περιγραφή (έως 65 χαρακτήρες).
   - careProfile για κάθε υποψήφιο είδος:
     - speciesProfile: ένα από "succulent" | "thirsty" | "mediterranean" | "tropical"
     - baseFrequencyDays: ακέραιος 2..28 (ημέρες ελέγχου την άνοιξη για μεσαία κεραμική γλάστρα σε εσωτερικό χώρο)
     - checkDepthMinCm, checkDepthMaxCm: ακέραιοι 1..10 (εκ. βάθους ελέγχου χώματος)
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

    const subtitle =
      cleanShortGreekText(obj.subtitle, 90) || "Πρόταση αναγνώρισης από φωτογραφία";

    const rawProfile =
      obj.careProfile && typeof obj.careProfile === "object"
        ? { ...(obj.careProfile as Record<string, unknown>), recognizedSpecies: name }
        : null;

    const careProfile =
      sanitizeCareProfile(rawProfile) ?? buildFallbackCareProfileForName(name);

    result.push({ name, subtitle, careProfile });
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

      const payload = (await response.json().catch(() => null)) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      } | null;

      const textPart =
        payload?.candidates?.[0]?.content?.parts
          ?.map((part) => part.text ?? "")
          .join("")
          .trim() ?? "";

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
