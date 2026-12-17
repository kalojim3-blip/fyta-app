import { describe, expect, it } from "vitest";
import {
  assessSpeciesCompatibility,
  computeBalancedCompanionCareProfile,
  formatCompanionPotName,
  getEnlargedPreviewUrl,
} from "@/lib/companion";
import {
  parseAndNormalizeCareEvaluation,
  parseAndNormalizeGeminiAnalysis,
} from "@/lib/gemini";
import { calculateWateringPlan, sanitizeCareProfile } from "@/lib/watering";

describe("Phase 18 — Companion plants (2 in 1 pot) & enlarged preview URLs", () => {
  it("formats companion pot names cleanly and respects 80-char limit", () => {
    expect(formatCompanionPotName("Πόθος", "Σπαθίφυλλο")).toBe(
      "Πόθος & Σπαθίφυλλο"
    );
    expect(formatCompanionPotName("Πόθος", "πόθος")).toBe("Πόθος");
    expect(formatCompanionPotName("  Μονστέρα  ", "")).toBe("Μονστέρα");

    const veryLong = formatCompanionPotName(
      "Πολύ Μεγάλο Όνομα Φυτού Πρώτο Είδος Εσωτερικού Χώρου",
      "Πολύ Μεγάλο Όνομα Φυτού Δεύτερο Είδος Εσωτερικού Χώρου"
    );
    expect(veryLong.length).toBeLessThanOrEqual(80);
    expect(veryLong).toContain("&");
  });

  it("assesses compatibility accurately across all species profile pairs", () => {
    expect(assessSpeciesCompatibility("tropical", "tropical").compatibility).toBe(
      "compatible"
    );
    expect(assessSpeciesCompatibility("thirsty", "tropical").compatibility).toBe(
      "compatible"
    );
    expect(
      assessSpeciesCompatibility("mediterranean", "tropical").compatibility
    ).toBe("compatible");

    expect(
      assessSpeciesCompatibility("succulent", "mediterranean").compatibility
    ).toBe("caution");
    expect(
      assessSpeciesCompatibility("thirsty", "mediterranean").compatibility
    ).toBe("caution");

    const succThirsty = assessSpeciesCompatibility("succulent", "thirsty");
    expect(succThirsty.compatibility).toBe("incompatible");
    expect(succThirsty.defaultAdvice).toContain("χωρίσετε");

    const succTropical = assessSpeciesCompatibility("succulent", "tropical");
    expect(succTropical.compatibility).toBe("incompatible");
    expect(succTropical.defaultAdvice).toContain("χωριστά");
  });

  it("computes balanced companion care profile respecting both plants", () => {
    const compatible = computeBalancedCompanionCareProfile({
      primaryName: "Πόθος",
      companionName: "Σπαθίφυλλο",
      potSize: "md",
    });
    expect(compatible.companionPlant?.name).toBe("Σπαθίφυλλο");
    expect(compatible.companionCompatibility).toBe("compatible");
    expect(compatible.baseFrequencyDays).toBeGreaterThanOrEqual(4);
    expect(compatible.baseFrequencyDays).toBeLessThanOrEqual(7);

    const incompatible = computeBalancedCompanionCareProfile({
      primaryName: "Κάκτος",
      companionName: "Βασιλικός",
      potSize: "sm",
    });
    expect(incompatible.companionPlant?.name).toBe("Βασιλικός");
    expect(incompatible.companionCompatibility).toBe("incompatible");
    expect(incompatible.noDrainageSensitivity).toBe("high");
    expect(incompatible.baseFrequencyDays).toBeGreaterThan(4);
    expect(incompatible.baseFrequencyDays).toBeLessThan(14);
    expect(incompatible.companionAdvice).toBeTruthy();
  });

  it("upgrades Wikimedia thumbnail URLs to 640px for enlarged modal preview", () => {
    const smallThumb =
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Monstera.jpg/320px-Monstera.jpg";
    expect(getEnlargedPreviewUrl(smallThumb)).toBe(
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Monstera.jpg/640px-Monstera.jpg"
    );

    const largeThumb =
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Monstera.jpg/800px-Monstera.jpg";
    expect(getEnlargedPreviewUrl(largeThumb)).toBe(largeThumb);

    const nonWikimedia = "https://example.com/images/320px-plant.jpg";
    expect(getEnlargedPreviewUrl(nonWikimedia)).toBe(nonWikimedia);
  });

  it("preserves companion fields in sanitizeCareProfile and keeps single-plant backwards compatibility", () => {
    const single = sanitizeCareProfile({
      speciesProfile: "tropical",
      recognizedSpecies: "Μονστέρα",
      baseFrequencyDays: 7,
      checkDepthMinCm: 3,
      checkDepthMaxCm: 4,
      waterFactor: 1.0,
      noDrainageSensitivity: "medium",
    });
    expect(single).not.toBeNull();
    expect(single?.companionPlant).toBeUndefined();
    expect(single?.companionCompatibility).toBeUndefined();

    const companion = sanitizeCareProfile({
      speciesProfile: "mediterranean",
      recognizedSpecies: "Κάκτος",
      baseFrequencyDays: 9,
      checkDepthMinCm: 4,
      checkDepthMaxCm: 5,
      waterFactor: 0.85,
      noDrainageSensitivity: "high",
      companionPlant: {
        name: "Βασιλικός",
        scientificName: "Ocimum basilicum",
        speciesProfile: "thirsty",
      },
      companionCompatibility: "incompatible",
      companionAdvice: "Συμφέρει να χωριστούν σε 2 γλάστρες.",
    });
    expect(companion?.companionPlant?.name).toBe("Βασιλικός");
    expect(companion?.companionPlant?.speciesProfile).toBe("thirsty");
    expect(companion?.companionCompatibility).toBe("incompatible");
    expect(companion?.companionAdvice).toBe("Συμφέρει να χωριστούν σε 2 γλάστρες.");
  });

  it("exposes companion metadata on calculateWateringPlan for single and double pots", () => {
    const singlePlan = calculateWateringPlan({
      name: "Μονστέρα",
      potSize: "md",
      hasDrainage: true,
      potMaterial: "ceramic",
      location: "indoor",
    });
    expect(singlePlan.isCompanionPot).toBe(false);
    expect(singlePlan.companionPlantName).toBeNull();
    expect(singlePlan.companionCompatibility).toBeNull();

    const doubleProfile = computeBalancedCompanionCareProfile({
      primaryName: "Αλόη",
      companionName: "Φτέρη",
      potSize: "md",
    });
    const doublePlan = calculateWateringPlan({
      name: "Αλόη & Φτέρη",
      potSize: "md",
      hasDrainage: true,
      potMaterial: "ceramic",
      location: "indoor",
      careProfile: doubleProfile,
    });
    expect(doublePlan.isCompanionPot).toBe(true);
    expect(doublePlan.companionPlantName).toBe("Φτέρη");
    expect(doublePlan.companionCompatibility).toBe("incompatible");
    expect(doublePlan.companionAdvice).toBeTruthy();
  });

  it("parses Gemini photo analysis with and without twoPlantsDetected", () => {
    const withTwo = parseAndNormalizeGeminiAnalysis(
      JSON.stringify({
        plantDetected: true,
        twoPlantsDetected: true,
        twoPlantsReason: "Φαίνονται δύο διαφορετικά φυτά στην ίδια γλάστρα.",
        speciesCandidates: [
          {
            name: "Πόθος",
            scientificName: "Epipremnum aureum",
            subtitle: "Αναρριχώμενο φυτό",
            careProfile: {
              speciesProfile: "tropical",
              baseFrequencyDays: 7,
              checkDepthMinCm: 3,
              checkDepthMaxCm: 4,
              checkDepthLabel: "3–4 εκ.",
              waterFactor: 1.0,
              noDrainageSensitivity: "medium",
            },
          },
        ],
        secondarySpeciesCandidates: [
          {
            name: "Σπαθίφυλλο",
            scientificName: "Spathiphyllum",
            subtitle: "Λευκά άνθη",
            careProfile: {
              speciesProfile: "thirsty",
              baseFrequencyDays: 4,
              checkDepthMinCm: 2,
              checkDepthMaxCm: 3,
              checkDepthLabel: "2–3 εκ.",
              waterFactor: 1.15,
              noDrainageSensitivity: "medium",
            },
          },
        ],
        potSizeRanking: ["md", "lg", "sm", "xs"],
        potMaterialRanking: ["ceramic", "plastic", "terracotta"],
        hasDrainage: true,
        location: "indoor",
      })
    );

    expect(withTwo.twoPlantsDetected).toBe(true);
    expect(withTwo.twoPlantsReason).toContain("δύο διαφορετικά φυτά");
    expect(withTwo.secondarySpeciesCandidates?.[0]?.name).toBe("Σπαθίφυλλο");

    const single = parseAndNormalizeGeminiAnalysis(
      JSON.stringify({
        plantDetected: true,
        twoPlantsDetected: false,
        speciesCandidates: [
          {
            name: "Μονστέρα",
            scientificName: "Monstera deliciosa",
            subtitle: "Τροπικό φυτό",
            careProfile: {
              speciesProfile: "tropical",
              baseFrequencyDays: 7,
              checkDepthMinCm: 3,
              checkDepthMaxCm: 4,
              checkDepthLabel: "3–4 εκ.",
              waterFactor: 1.0,
              noDrainageSensitivity: "medium",
            },
          },
        ],
        potSizeRanking: ["lg", "md", "xl", "sm"],
        potMaterialRanking: ["plastic", "ceramic", "terracotta"],
        hasDrainage: true,
        location: "indoor",
      })
    );

    expect(single.twoPlantsDetected).toBe(false);
    expect(single.secondarySpeciesCandidates).toEqual([]);
  });

  it("parses care evaluation with companionName both on Gemini JSON and fallback", () => {
    const geminiCompanion = parseAndNormalizeCareEvaluation(
      JSON.stringify({
        recognizedSpecies: "Πόθος",
        scientificName: "Epipremnum aureum",
        speciesProfile: "tropical",
        baseFrequencyDays: 6,
        waterFactor: 1.05,
        noDrainageSensitivity: "medium",
        seasonalDepthCm: {
          winter: { minCm: 4, maxCm: 6 },
          spring: { minCm: 2, maxCm: 4 },
          summer: { minCm: 2, maxCm: 3 },
          autumn: { minCm: 3, maxCm: 5 },
        },
        careTip: "Ελέγχετε το χώμα στα 3 εκ. πριν από κάθε πότισμα.",
        companionCompatibility: "compatible",
        companionAdvice: "Ο Πόθος και το Σπαθίφυλλο συνεργάζονται πολύ καλά μαζί.",
      }),
      {
        name: "Πόθος",
        companionName: "Σπαθίφυλλο",
        potSize: "md",
        potMaterial: "ceramic",
        hasDrainage: true,
        location: "indoor",
      },
      { model: "gemini-3.8-flash" }
    );

    expect(geminiCompanion.source).toBe("gemini");
    expect(geminiCompanion.careProfile.companionPlant?.name).toBe("Σπαθίφυλλο");
    expect(geminiCompanion.careProfile.companionCompatibility).toBe("compatible");
    expect(geminiCompanion.careProfile.companionAdvice).toContain("συνεργάζονται");

    const fallbackIncompatible = parseAndNormalizeCareEvaluation("invalid-json", {
      name: "Κάκτος",
      companionName: "Βασιλικός",
      potSize: "sm",
      potMaterial: "terracotta",
      hasDrainage: true,
      location: "balcony",
    });

    expect(fallbackIncompatible.source).toBe("fallback");
    expect(fallbackIncompatible.careProfile.companionPlant?.name).toBe("Βασιλικός");
    expect(fallbackIncompatible.careProfile.companionCompatibility).toBe("incompatible");
  });
});
