import { describe, expect, it } from "vitest";
import {
  buildSymptomSummary,
  DIAGNOSIS_SEVERITY_META,
  DIAGNOSIS_SYMPTOM_CHIPS,
  MAX_SYMPTOM_TEXT_LENGTH,
  sanitizePlantDiagnosis,
} from "@/lib/diagnosis";
import { parseAndNormalizePlantDiagnosis } from "@/lib/gemini";
import { PlantCareProfile, PlantDiagnosis } from "@/lib/types";
import {
  calculateWateringPlan,
  mergeDiagnosisIntoCareProfile,
  sanitizeCareProfile,
} from "@/lib/watering";

function makeSampleDiagnosis(
  overrides: Partial<PlantDiagnosis> = {}
): PlantDiagnosis {
  return {
    title: "Πιθανό υπερβολικό πότισμα",
    severity: "moderate",
    summary: "Το κιτρίνισμα στα κάτω φύλλα δείχνει παραπάνω υγρασία στο χώμα.",
    likelyCauses: ["Πότισμα πριν στεγνώσει το χώμα σε βάθος", "Κλειστή γλάστρα"],
    rescueSteps: [
      "Σταματήστε το πότισμα μέχρι να στεγνώσουν τα πρώτα 4 εκ. χώματος.",
      "Αδειάστε τυχόν στάσιμο νερό από το πιατάκι.",
    ],
    whatToAvoid: ["Μην ποτίσετε ξανά «λίγο-λίγο» κάθε μέρα."],
    followUpTip: "Θα δείτε σταθεροποίηση μέσα σε 7–10 ημέρες.",
    plantVisible: true,
    diagnosedAt: "2026-12-17T10:30:00.000Z",
    model: "gemini-3.8-flash",
    ...overrides,
  };
}

describe("Phase 13 — Plant Doctor sanitization & symptom helpers", () => {
  it("provides Greek symptom chips and all 4 Greek severity metadata labels", () => {
    expect(DIAGNOSIS_SYMPTOM_CHIPS.length).toBeGreaterThanOrEqual(6);
    for (const chip of DIAGNOSIS_SYMPTOM_CHIPS) {
      expect(chip).toMatch(/[\u0370-\u03FF]/);
    }

    expect(DIAGNOSIS_SEVERITY_META.healthy.label).toBe("Φαίνεται υγιές");
    expect(DIAGNOSIS_SEVERITY_META.mild.label).toBe("Ήπιο θέμα");
    expect(DIAGNOSIS_SEVERITY_META.moderate.label).toBe("Χρειάζεται φροντίδα");
    expect(DIAGNOSIS_SEVERITY_META.urgent.label).toBe("Άμεση προσοχή");
  });

  it("sanitizes diagnosis objects, deduplicates lists, and rejects missing title/summary", () => {
    expect(sanitizePlantDiagnosis(null)).toBeNull();
    expect(sanitizePlantDiagnosis({ title: "Τίτλος" })).toBeNull();
    expect(sanitizePlantDiagnosis({ summary: "Περίληψη" })).toBeNull();

    const cleaned = sanitizePlantDiagnosis({
      title: "   " + "Α".repeat(140),
      severity: "invalid-severity",
      summary: "   Περιγραφή   προβλήματος   ",
      likelyCauses: ["Αιτία 1", "αιτία 1", "  ", "Αιτία 2", "Αιτία 3", "Αιτία 4", "Αιτία 5"],
      rescueSteps: ["Βήμα 1", "Βήμα 2", "Βήμα 3", "Βήμα 4", "Βήμα 5", "Βήμα 6", "Βήμα 7"],
      whatToAvoid: ["Λάθος 1", "λάθος 1", "Λάθος 2"],
      plantVisible: false,
      diagnosedAt: "not-a-date",
    });

    expect(cleaned).not.toBeNull();
    expect(cleaned!.title).toHaveLength(100);
    expect(cleaned!.summary).toBe("Περιγραφή προβλήματος");
    expect(cleaned!.severity).toBe("moderate");
    expect(cleaned!.likelyCauses).toEqual(["Αιτία 1", "Αιτία 2", "Αιτία 3", "Αιτία 4"]);
    expect(cleaned!.rescueSteps).toHaveLength(6);
    expect(cleaned!.whatToAvoid).toEqual(["Λάθος 1", "Λάθος 2"]);
    expect(cleaned!.plantVisible).toBe(false);
    expect(Number.isNaN(new Date(cleaned!.diagnosedAt).getTime())).toBe(false);
  });

  it("builds deduplicated symptom summaries capped at MAX_SYMPTOM_TEXT_LENGTH", () => {
    expect(buildSymptomSummary([], "   ")).toBeUndefined();

    const combined = buildSymptomSummary(
      ["Κιτρινίζουν τα φύλλα", "κιτρινίζουν τα φύλλα", "Καφέ ή ξερές άκρες"],
      "Κιτρινίζουν τα φύλλα"
    );
    expect(combined).toBe("Κιτρινίζουν τα φύλλα · Καφέ ή ξερές άκρες");

    const withNote = buildSymptomSummary(
      ["Μαραμένο / γέρνει"],
      "Άρχισε χθες το βράδυ"
    );
    expect(withNote).toBe("Μαραμένο / γέρνει · Άρχισε χθες το βράδυ");

    const longSummary = buildSymptomSummary(
      ["Κιτρινίζουν τα φύλλα"],
      "ω".repeat(300)
    );
    expect(longSummary).toBeDefined();
    expect(longSummary!.length).toBeLessThanOrEqual(MAX_SYMPTOM_TEXT_LENGTH);
  });
});

describe("Phase 13 — Care profile preservation & merging", () => {
  it("preserves valid lastDiagnosis inside sanitizeCareProfile and drops invalid ones", () => {
    const diag = makeSampleDiagnosis();
    const withValid = sanitizeCareProfile({
      speciesProfile: "tropical",
      baseFrequencyDays: 7,
      checkDepthMinCm: 3,
      checkDepthMaxCm: 4,
      waterFactor: 1,
      noDrainageSensitivity: "medium",
      lastDiagnosis: diag,
    });
    expect(withValid?.lastDiagnosis?.title).toBe(diag.title);

    const withInvalid = sanitizeCareProfile({
      speciesProfile: "tropical",
      baseFrequencyDays: 7,
      checkDepthMinCm: 3,
      checkDepthMaxCm: 4,
      waterFactor: 1,
      noDrainageSensitivity: "medium",
      lastDiagnosis: { severity: "urgent" },
    });
    expect(withInvalid?.lastDiagnosis).toBeUndefined();
  });

  it("merges diagnosis into null or existing care_profile and clears cleanly without losing fields", () => {
    const diag = makeSampleDiagnosis();
    const fixedNow = new Date("2026-12-17T10:00:00Z");

    // 1. Attaching to null profile does not unexpectedly distort watering plan
    const beforePlan = calculateWateringPlan(
      {
        name: "Μονστέρα",
        potSize: "md",
        hasDrainage: true,
        potMaterial: "ceramic",
        location: "indoor",
        careProfile: null,
      },
      fixedNow
    );
    const mergedFromNull = mergeDiagnosisIntoCareProfile(null, "Μονστέρα", diag);
    expect(mergedFromNull?.lastDiagnosis?.title).toBe(diag.title);
    const afterPlan = calculateWateringPlan(
      {
        name: "Μονστέρα",
        potSize: "md",
        hasDrainage: true,
        potMaterial: "ceramic",
        location: "indoor",
        careProfile: mergedFromNull,
      },
      fixedNow
    );
    expect(afterPlan.frequencyDays).toBe(beforePlan.frequencyDays);
    expect(afterPlan.amountMl).toBe(beforePlan.amountMl);

    // 2. Attaching to existing profile preserves all fields
    const existing: PlantCareProfile = {
      speciesProfile: "tropical",
      recognizedSpecies: "Μονστέρα",
      scientificName: "Monstera deliciosa",
      baseFrequencyDays: 8,
      checkDepthMinCm: 4,
      checkDepthMaxCm: 6,
      waterFactor: 1.05,
      noDrainageSensitivity: "high",
      careTip: "Αποφύγετε άμεσο μεσημεριανό ήλιο.",
    };
    const mergedExisting = mergeDiagnosisIntoCareProfile(existing, "Μονστέρα", diag);
    expect(mergedExisting?.baseFrequencyDays).toBe(8);
    expect(mergedExisting?.scientificName).toBe("Monstera deliciosa");
    expect(mergedExisting?.careTip).toBe("Αποφύγετε άμεσο μεσημεριανό ήλιο.");
    expect(mergedExisting?.lastDiagnosis?.severity).toBe("moderate");

    // 3. Clearing with null keeps existing care fields intact
    const cleared = mergeDiagnosisIntoCareProfile(mergedExisting, "Μονστέρα", null);
    expect(cleared?.lastDiagnosis).toBeUndefined();
    expect(cleared?.baseFrequencyDays).toBe(8);
    expect(cleared?.scientificName).toBe("Monstera deliciosa");
    expect(mergeDiagnosisIntoCareProfile(null, "Μονστέρα", null)).toBeNull();
  });
});

describe("Phase 13 — Gemini Plant Doctor parser", () => {
  it("parses valid Greek JSON diagnosis and injects defaults if rescueSteps is empty", () => {
    const fixedNow = new Date("2026-12-17T12:00:00.000Z");
    const raw = JSON.stringify({
      plantVisible: true,
      severity: "urgent",
      title: "Ύποπτη σήψη ριζών από στάσιμο νερό",
      summary: "Η γλάστρα δεν έχει τρύπες και τα φύλλα γέρνουν μαλακά.",
      likelyCauses: ["Περισσότερο νερό από όσο χρειάζεται"],
      rescueSteps: [],
      whatToAvoid: ["Μην ποτίσετε ξανά πριν στεγνώσει καλά"],
      followUpTip: "Ελέγξτε ξανά σε 4–5 ημέρες.",
    });

    const res = parseAndNormalizePlantDiagnosis(raw, {
      model: "gemini-3.8-flash",
      userSymptom: "Μαραμένο / γέρνει",
      now: fixedNow,
    });

    expect(res.source).toBe("gemini");
    expect(res.notice).toBeNull();
    expect(res.diagnosis.severity).toBe("urgent");
    expect(res.diagnosis.plantVisible).toBe(true);
    expect(res.diagnosis.rescueSteps.length).toBeGreaterThanOrEqual(2);
    expect(res.diagnosis.userSymptom).toBe("Μαραμένο / γέρνει");
    expect(res.diagnosis.diagnosedAt).toBe("2026-12-17T12:00:00.000Z");
  });

  it("handles fenced JSON with plantVisible=false and healthy plants", () => {
    const unclear = parseAndNormalizePlantDiagnosis(
      "```json\n" +
        JSON.stringify({
          plantVisible: false,
          severity: "mild",
          title: "Δεν φάνηκε καθαρά το φυτό",
          summary: "Η εικόνα είναι πολύ σκοτεινή.",
          likelyCauses: [],
          rescueSteps: ["Βγάλτε φωτογραφία κοντά σε παράθυρο."],
          whatToAvoid: [],
        }) +
        "\n```"
    );
    expect(unclear.source).toBe("gemini");
    expect(unclear.diagnosis.plantVisible).toBe(false);
    expect(unclear.diagnosis.rescueSteps).toEqual([
      "Βγάλτε φωτογραφία κοντά σε παράθυρο.",
    ]);

    const healthy = parseAndNormalizePlantDiagnosis(
      JSON.stringify({
        plantVisible: true,
        severity: "healthy",
        title: "Το φυτό φαίνεται υγιές!",
        summary: "Ζωηρό πράσινο χρώμα χωρίς σημάδια στρες.",
        likelyCauses: [],
        rescueSteps: ["Συνεχίστε την ίδια φροντίδα."],
        whatToAvoid: ["Αποφύγετε ξαφνικές μετακινήσεις."],
      })
    );
    expect(healthy.source).toBe("gemini");
    expect(healthy.diagnosis.severity).toBe("healthy");
  });

  it("returns safe fallback for malformed payload", () => {
    const fallback = parseAndNormalizePlantDiagnosis("not-json-at-all");
    expect(fallback.source).toBe("fallback");
    expect(fallback.diagnosis.plantVisible).toBe(false);
    expect(fallback.diagnosis.rescueSteps.length).toBeGreaterThanOrEqual(2);
    expect(fallback.notice).toBeTruthy();
  });
});
