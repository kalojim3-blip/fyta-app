import { describe, expect, it } from "vitest";
import { buildFallbackAnalysis } from "../analysis-defaults";
import {
  parseAndNormalizeCareEvaluation,
  parseAndNormalizeGeminiAnalysis,
} from "../gemini";

describe("gemini analysis normalization", () => {
  it("parses valid Gemini JSON with 3-4 Greek species, care profiles, and rankings", () => {
    const rawJson = JSON.stringify({
      plantDetected: true,
      speciesCandidates: [
        {
          name: "Μονστέρα",
          scientificName: "Monstera deliciosa",
          subtitle: "Τροπικό φυτό με χαρακτηριστικά σχισμένα φύλλα",
          careProfile: {
            speciesProfile: "tropical",
            baseFrequencyDays: 7,
            checkDepthMinCm: 3,
            checkDepthMaxCm: 4,
            checkDepthLabel: "Όταν στεγνώσουν τα πρώτα 3–4 εκ. χώματος",
            waterFactor: 1.0,
            noDrainageSensitivity: "medium",
            careTip: "Αγαπά φωτεινό έμμεσο φως.",
          },
        },
        {
          name: "Φιλόδενδρο",
          subtitle: "Αναρριχώμενο φυτό εσωτερικού χώρου",
          careProfile: {
            speciesProfile: "tropical",
            baseFrequencyDays: 8,
            checkDepthMinCm: 3,
            checkDepthMaxCm: 5,
            checkDepthLabel: "Όταν στεγνώσουν τα πρώτα 3–5 εκ. χώματος",
            waterFactor: 0.95,
            noDrainageSensitivity: "medium",
          },
        },
        {
          name: "Πόθος",
          subtitle: "Ανθεκτικό φυτό φυλλώματος",
          careProfile: {
            speciesProfile: "tropical",
            baseFrequencyDays: 7,
            checkDepthMinCm: 3,
            checkDepthMaxCm: 4,
            checkDepthLabel: "Όταν στεγνώσουν τα πρώτα 3–4 εκ. χώματος",
            waterFactor: 0.9,
            noDrainageSensitivity: "low",
          },
        },
      ],
      potSizeRanking: ["lg", "md", "xl", "sm"],
      potSizeReason: "Η γλάστρα φαίνεται ευρύχωρη, περίπου 25 εκ.",
      potMaterialRanking: ["terracotta", "ceramic", "plastic"],
      potMaterialReason: "Έχει ματ πήλινη υφή.",
      hasDrainage: true,
      drainageReason: "Φαίνεται πιατάκι στη βάση.",
      location: "indoor",
      locationReason: "Βρίσκεται σε σαλόνι κοντά σε παράθυρο.",
    });

    const result = parseAndNormalizeGeminiAnalysis(rawJson, {
      model: "gemini-3.5-flash-lite",
    });

    expect(result.source).toBe("gemini");
    expect(result.model).toBe("gemini-3.5-flash-lite");
    expect(result.plantDetected).toBe(true);
    expect(result.notice).toBeNull();
    expect(result.speciesCandidates).toHaveLength(3);
    expect(result.speciesCandidates[0].name).toBe("Μονστέρα");
    expect(result.speciesCandidates[0].scientificName).toBe("Monstera deliciosa");
    expect(result.speciesCandidates[0].careProfile.scientificName).toBe(
      "Monstera deliciosa"
    );
    expect(result.speciesCandidates[0].careProfile.careTip).toBe(
      "Αγαπά φωτεινό έμμεσο φως."
    );
    expect(result.potSizeRanking).toEqual(["lg", "md", "xl", "sm"]);
    expect(result.potMaterialRanking).toEqual(["terracotta", "ceramic", "plastic"]);
    expect(result.hasDrainage).toBe(true);
    expect(result.location).toBe("indoor");
  });

  it("handles fenced JSON, deduplicates rankings, and clamps care profile bounds", () => {
    const fenced = [
      "```json",
      JSON.stringify({
        plantDetected: false,
        speciesCandidates: [
          {
            name: "Κάκτος",
            subtitle: "Παχύφυτο",
            careProfile: {
              speciesProfile: "succulent",
              baseFrequencyDays: 99,
              checkDepthMinCm: 0,
              checkDepthMaxCm: 45,
              waterFactor: 0.1,
              noDrainageSensitivity: "high",
            },
          },
          {
            name: "κάκτος",
            subtitle: "Διπλότυπο",
            careProfile: { speciesProfile: "succulent" },
          },
        ],
        potSizeRanking: ["xs", "xs", "invalid"],
        potMaterialRanking: ["ceramic", "ceramic"],
        hasDrainage: false,
        location: "balcony",
      }),
      "```",
    ].join("\n");

    const result = parseAndNormalizeGeminiAnalysis(fenced);
    expect(result.source).toBe("gemini");
    expect(result.plantDetected).toBe(false);
    expect(result.notice).toBeTruthy();
    expect(result.speciesCandidates.length).toBeGreaterThanOrEqual(3);
    expect(result.speciesCandidates[0].careProfile.baseFrequencyDays).toBe(28);
    expect(result.speciesCandidates[0].careProfile.checkDepthMinCm).toBe(1);
    expect(result.speciesCandidates[0].careProfile.checkDepthMaxCm).toBe(35);
    expect(result.speciesCandidates[0].careProfile.waterFactor).toBe(0.55);
    expect(new Set(result.potSizeRanking).size).toBe(4);
    expect(new Set(result.potMaterialRanking).size).toBe(3);
    expect(result.hasDrainage).toBe(false);
    expect(result.location).toBe("balcony");
  });

  it("returns safe fallback when payload is completely invalid", () => {
    const result = parseAndNormalizeGeminiAnalysis("not json at all");
    expect(result.source).toBe("fallback");
    expect(result.speciesCandidates.length).toBeGreaterThanOrEqual(3);
    expect(result.potSizeRanking).toHaveLength(4);
    expect(result.potMaterialRanking).toHaveLength(3);
  });

  it("builds default fallback analysis with valid rankings", () => {
    const fallback = buildFallbackAnalysis("Δοκιμαστικό μήνυμα");
    expect(fallback.source).toBe("fallback");
    expect(fallback.notice).toBe("Δοκιμαστικό μήνυμα");
    expect(fallback.speciesCandidates).toHaveLength(4);
    expect(fallback.potSizeRanking).toEqual(["md", "sm", "lg", "xs"]);
    expect(fallback.potMaterialRanking).toEqual(["plastic", "terracotta", "ceramic"]);
  });

  it("parses seasonal care evaluation above 10 cm and clamps to pot max depth", () => {
    const rawCareJson = JSON.stringify({
      recognizedSpecies: "Στρελίτσια",
      scientificName: "Strelitzia reginae",
      speciesProfile: "tropical",
      baseFrequencyDays: 8,
      waterFactor: 1.05,
      noDrainageSensitivity: "medium",
      seasonalDepthCm: {
        winter: { minCm: 12, maxCm: 15 },
        spring: { minCm: 8, maxCm: 11 },
        summer: { minCm: 6, maxCm: 9 },
        autumn: { minCm: 9, maxCm: 12 },
      },
      careTip: "Αγαπά φωτεινό σημείο και καλό στράγγισμα.",
    });

    const lgResult = parseAndNormalizeCareEvaluation(
      rawCareJson,
      {
        name: "Στρελίτσια",
        scientificName: "Strelitzia reginae",
        potSize: "lg",
        potMaterial: "terracotta",
        hasDrainage: true,
        location: "indoor",
      },
      { model: "gemini-3.8-flash" }
    );

    expect(lgResult.source).toBe("gemini");
    expect(lgResult.model).toBe("gemini-3.8-flash");
    expect(lgResult.careProfile.scientificName).toBe("Strelitzia reginae");
    expect(lgResult.careProfile.evaluatedForPotSize).toBe("lg");
    expect(lgResult.careProfile.seasonalDepthCm?.winter).toEqual({ minCm: 12, maxCm: 15 });
    expect(lgResult.careProfile.seasonalDepthCm?.summer).toEqual({ minCm: 6, maxCm: 9 });

    // Even if AI returns 15 cm for an XS pot, clamping keeps it realistic <= 7 cm
    const xsClamped = parseAndNormalizeCareEvaluation(rawCareJson, {
      name: "Στρελίτσια",
      potSize: "xs",
      potMaterial: "plastic",
      hasDrainage: true,
      location: "indoor",
    });
    expect(xsClamped.careProfile.seasonalDepthCm?.winter).toEqual({ minCm: 7, maxCm: 7 });

    // Invalid JSON falls back cleanly
    const fallbackCare = parseAndNormalizeCareEvaluation("invalid-json", {
      name: "Κάκτος",
      potSize: "xs",
      potMaterial: "terracotta",
      hasDrainage: true,
      location: "indoor",
    });
    expect(fallbackCare.source).toBe("fallback");
    expect(fallbackCare.careProfile.speciesProfile).toBe("succulent");
    expect(fallbackCare.careProfile.seasonalDepthCm?.spring.maxCm).toBeLessThanOrEqual(7);
  });
});
