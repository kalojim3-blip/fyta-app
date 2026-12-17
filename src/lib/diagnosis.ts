import { DiagnosisSeverity, PlantDiagnosis } from "./types";

export const MAX_SYMPTOM_TEXT_LENGTH = 220;

export const DIAGNOSIS_SYMPTOM_CHIPS: readonly string[] = [
  "Κιτρινίζουν τα φύλλα",
  "Καφέ ή ξερές άκρες",
  "Μαραμένο / γέρνει",
  "Πέφτουν φύλλα",
  "Κηλίδες στα φύλλα",
  "Μικρά έντομα ή ιστός",
  "Μούχλα στο χώμα",
  "Δεν μεγαλώνει",
];

export const DIAGNOSIS_SEVERITY_META: Record<
  DiagnosisSeverity,
  { label: string; badgeClass: string; boxClass: string }
> = {
  healthy: {
    label: "Φαίνεται υγιές",
    badgeClass:
      "border-[var(--accent-leaf)]/45 bg-[var(--surface-tinted)] text-[var(--ink-primary)]",
    boxClass:
      "border-[var(--accent-leaf)]/40 bg-[var(--surface-tinted)] text-[var(--ink-primary)]",
  },
  mild: {
    label: "Ήπιο θέμα",
    badgeClass:
      "border-[var(--btn-secondary-border)]/65 bg-[var(--btn-secondary-bg)] text-[var(--btn-secondary-text)]",
    boxClass:
      "border-[var(--btn-secondary-border)]/50 bg-[var(--surface-soft)] text-[var(--ink-primary)]",
  },
  moderate: {
    label: "Χρειάζεται φροντίδα",
    badgeClass:
      "border-[var(--accent-warm)]/50 bg-[var(--accent-warm-soft)] text-[var(--accent-warm-text)]",
    boxClass:
      "border-[var(--accent-warm)]/40 bg-[var(--surface-soft)] text-[var(--ink-primary)]",
  },
  urgent: {
    label: "Άμεση προσοχή",
    badgeClass:
      "border-[var(--accent-warm)] bg-[var(--accent-warm)] text-white",
    boxClass:
      "border-[var(--accent-warm)]/60 bg-[var(--accent-warm-soft)] text-[var(--accent-warm-text)]",
  },
};

const VALID_SEVERITIES = new Set<DiagnosisSeverity>([
  "healthy",
  "mild",
  "moderate",
  "urgent",
]);

function cleanDiagnosisText(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const cleaned = value.replace(/\s+/g, " ").trim().slice(0, maxLen).trim();
  return cleaned.length > 0 ? cleaned : undefined;
}

function sanitizeDiagnosisStringList(
  raw: unknown,
  maxItems: number,
  maxItemLen: number
): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of raw) {
    const text = cleanDiagnosisText(item, maxItemLen);
    if (!text) continue;
    const key = text.toLocaleLowerCase("el-GR");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(text);
    if (result.length >= maxItems) break;
  }

  return result;
}

function resolveIsoDate(raw: unknown): string {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed) {
      const parsed = new Date(trimmed);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed.toISOString();
      }
    }
  }
  return new Date().toISOString();
}

/**
 * Επικυρώνει και περιορίζει σε ασφαλή όρια τη διάγνωση του Γιατρού Φυτών.
 */
export function sanitizePlantDiagnosis(raw: unknown): PlantDiagnosis | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }

  const obj = raw as Record<string, unknown>;
  const title = cleanDiagnosisText(obj.title, 100);
  const summary = cleanDiagnosisText(obj.summary, 340);

  if (!title || !summary) {
    return null;
  }

  const rawSeverity =
    typeof obj.severity === "string" ? obj.severity.trim().toLowerCase() : "";
  const severity: DiagnosisSeverity = VALID_SEVERITIES.has(
    rawSeverity as DiagnosisSeverity
  )
    ? (rawSeverity as DiagnosisSeverity)
    : "moderate";

  const likelyCauses = sanitizeDiagnosisStringList(obj.likelyCauses, 4, 160);
  const rescueSteps = sanitizeDiagnosisStringList(obj.rescueSteps, 6, 220);
  const whatToAvoid = sanitizeDiagnosisStringList(obj.whatToAvoid, 4, 180);
  const followUpTip = cleanDiagnosisText(obj.followUpTip, 200);
  const userSymptom = cleanDiagnosisText(obj.userSymptom, MAX_SYMPTOM_TEXT_LENGTH);
  const model = cleanDiagnosisText(obj.model, 80);
  const plantVisible =
    typeof obj.plantVisible === "boolean" ? obj.plantVisible : true;
  const diagnosedAt = resolveIsoDate(obj.diagnosedAt);

  return {
    title,
    severity,
    summary,
    likelyCauses,
    rescueSteps,
    whatToAvoid,
    ...(followUpTip ? { followUpTip } : {}),
    plantVisible,
    ...(userSymptom ? { userSymptom } : {}),
    diagnosedAt,
    ...(model ? { model } : {}),
  };
}

/**
 * Ενώνει τα επιλεγμένα συμπτώματα και το ελεύθερο κείμενο του χρήστη σε ένα καθαρό μήνυμα.
 */
export function buildSymptomSummary(
  selectedChips: readonly string[],
  customNote: string
): string | undefined {
  const seen = new Set<string>();
  const parts: string[] = [];

  for (const chip of selectedChips) {
    const cleaned = cleanDiagnosisText(chip, 80);
    if (!cleaned) continue;
    const key = cleaned.toLocaleLowerCase("el-GR");
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(cleaned);
  }

  const trimmedNote = cleanDiagnosisText(customNote, MAX_SYMPTOM_TEXT_LENGTH);
  if (trimmedNote) {
    const key = trimmedNote.toLocaleLowerCase("el-GR");
    if (!seen.has(key)) {
      parts.push(trimmedNote);
    }
  }

  if (parts.length === 0) return undefined;

  const joined = parts.join(" · ");
  if (joined.length <= MAX_SYMPTOM_TEXT_LENGTH) {
    return joined;
  }
  return joined.slice(0, MAX_SYMPTOM_TEXT_LENGTH).trim();
}
