"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  X,
} from "lucide-react";
import { formatGreekDateTime } from "@/lib/dates";
import {
  buildSymptomSummary,
  DIAGNOSIS_SEVERITY_META,
  DIAGNOSIS_SYMPTOM_CHIPS,
} from "@/lib/diagnosis";
import { InAppCamera, isInAppCameraSupported } from "@/components/InAppCamera";
import { compressImageFile, GALLERY_IMAGE_ACCEPT } from "@/lib/image-compress";
import { PlantDiagnosis, PlantWithMeta } from "@/lib/types";

interface PlantDoctorSectionProps {
  plant: PlantWithMeta;
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
  onPlantUpdated: (updated: PlantWithMeta) => void;
  onNotify: (message: string) => void;
}

export function PlantDoctorSection({
  plant,
  disabled = false,
  onBusyChange,
  onPlantUpdated,
  onNotify,
}: PlantDoctorSectionProps) {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [selectedChips, setSelectedChips] = useState<string[]>([]);
  const [customNote, setCustomNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [unclearNotice, setUnclearNotice] = useState<PlantDiagnosis | null>(null);

  useEffect(() => {
    onBusyChange?.(submitting || clearing);
  }, [submitting, clearing, onBusyChange]);

  useEffect(() => {
    return () => {
      onBusyChange?.(false);
    };
  }, [onBusyChange]);

  const savedDiagnosis = plant.care_profile?.lastDiagnosis ?? null;

  const revokePreview = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      revokePreview();
    };
  }, []);

  const resetFormState = () => {
    revokePreview();
    setPhotoFile(null);
    setPhotoPreview(null);
    setSelectedChips([]);
    setCustomNote("");
    setInlineError(null);
    setUnclearNotice(null);
  };

  const handleOpenForm = () => {
    resetFormState();
    setFormOpen(true);
  };

  const handleCloseForm = () => {
    if (submitting) return;
    resetFormState();
    setFormOpen(false);
  };

  const [cameraOpen, setCameraOpen] = useState(false);

  const openCamera = () => {
    if (isInAppCameraSupported()) {
      setCameraOpen(true);
    } else {
      cameraInputRef.current?.click();
    }
  };

  const handleCameraUnavailable = () => {
    setCameraOpen(false);
    window.setTimeout(() => cameraInputRef.current?.click(), 0);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await processPhotoFile(file);
  };

  const processPhotoFile = async (file: File) => {
    setInlineError(null);
    setUnclearNotice(null);
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file);
      revokePreview();
      const nextUrl = URL.createObjectURL(compressed);
      previewUrlRef.current = nextUrl;
      setPhotoFile(compressed);
      setPhotoPreview(nextUrl);
    } catch (err) {
      setInlineError(
        err instanceof Error
          ? err.message
          : "Δεν ήταν δυνατή η προετοιμασία της φωτογραφίας."
      );
    } finally {
      setCompressing(false);
    }
  };

  const toggleChip = (chip: string) => {
    setSelectedChips((prev) =>
      prev.includes(chip) ? prev.filter((item) => item !== chip) : [...prev, chip]
    );
  };

  const handleDiagnoseSubmit = async () => {
    if (!photoFile || submitting || compressing) {
      setInlineError("Βγάλτε ή επιλέξτε πρώτα μια φωτογραφία του φυτού.");
      return;
    }

    setSubmitting(true);
    setInlineError(null);
    setUnclearNotice(null);

    try {
      const formData = new FormData();
      formData.append("photo", photoFile);
      const symptom = buildSymptomSummary(selectedChips, customNote);
      if (symptom) {
        formData.append("symptom", symptom);
      }

      const res = await fetch(`/api/plants/${plant.id}/diagnose`, {
        method: "POST",
        body: formData,
      });

      const data = (await res.json().catch(() => ({}))) as {
        diagnosis?: PlantDiagnosis;
        plant?: PlantWithMeta | null;
        saved?: boolean;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.diagnosis) {
        setInlineError(
          data.error ||
            "Ο Γιατρός Φυτών δεν απάντησε προσωρινά — δοκιμάστε ξανά σε λίγο."
        );
        return;
      }

      if (data.saved && data.plant) {
        onPlantUpdated(data.plant);
        resetFormState();
        setFormOpen(false);
        onNotify(data.message || "Η διάγνωση ολοκληρώθηκε!");
        return;
      }

      setUnclearNotice(data.diagnosis);
    } catch {
      setInlineError("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleClearDiagnosis = async () => {
    if (clearing || submitting || disabled) return;
    setClearing(true);
    try {
      const res = await fetch(`/api/plants/${plant.id}/diagnose`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as {
        plant?: PlantWithMeta;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.plant) {
        onNotify(data.error || "Δεν ήταν δυνατό το κλείσιμο της διάγνωσης.");
        return;
      }

      onPlantUpdated(data.plant);
      onNotify(
        data.message || "Η διάγνωση έκλεισε — χαιρόμαστε που το φυτό σας είναι καλύτερα!"
      );
    } catch {
      onNotify("Πρόβλημα σύνδεσης.");
    } finally {
      setClearing(false);
    }
  };

  const severityMeta = savedDiagnosis
    ? DIAGNOSIS_SEVERITY_META[savedDiagnosis.severity]
    : null;

  return (
    <section className="ghibli-card space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-[var(--btn-primary-border)]/35 bg-[var(--surface-tinted)] text-[var(--btn-primary-bg)]">
            <Stethoscope className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm font-extrabold text-[var(--ink-primary)]">
              Γιατρός Φυτών
            </h2>
            <p className="text-[11px] font-medium text-[var(--ink-secondary)]">
              Δωρεάν έλεγχος υγείας από φωτογραφία
            </p>
          </div>
        </div>

        {formOpen && (
          <button
            type="button"
            disabled={submitting}
            onClick={handleCloseForm}
            aria-label="Κλείσιμο ελέγχου"
            className="ghibli-btn-surface flex h-9 w-9 items-center justify-center rounded-xl disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Κατάσταση 1: Κλειστή φόρμα χωρίς αποθηκευμένη διάγνωση */}
      {!formOpen && !savedDiagnosis && (
        <div className="space-y-2.5">
          <p className="text-xs font-medium leading-relaxed text-[var(--ink-secondary)]">
            Παρατηρήσατε κίτρινα φύλλα, καφέ άκρες, μαρασμό ή έντομα; Βγάλτε μια
            κοντινή φωτογραφία για απλές οδηγίες διάσωσης.
          </p>
          <button
            type="button"
            disabled={disabled || clearing}
            onClick={handleOpenForm}
            className="ghibli-btn-secondary flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold disabled:opacity-60"
          >
            <Stethoscope className="h-4 w-4" />
            Τι έπαθε το φυτό μου;
          </button>
        </div>
      )}

      {/* Κατάσταση 2: Κλειστή φόρμα με αποθηκευμένη τελευταία διάγνωση (Επιλογή 1Α) */}
      {!formOpen && savedDiagnosis && severityMeta && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${severityMeta.badgeClass}`}
            >
              {savedDiagnosis.severity === "healthy" ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5" />
              )}
              {severityMeta.label}
            </span>
            <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
              {formatGreekDateTime(savedDiagnosis.diagnosedAt)}
            </span>
          </div>

          <div className={`rounded-2xl border p-3.5 space-y-2 ${severityMeta.boxClass}`}>
            <h3 className="font-display text-sm font-extrabold leading-snug text-[var(--ink-primary)]">
              {savedDiagnosis.title}
            </h3>
            <p className="text-xs font-medium leading-relaxed text-[var(--ink-primary)]">
              {savedDiagnosis.summary}
            </p>
            {savedDiagnosis.userSymptom && (
              <p className="inline-block rounded-xl border border-[var(--border-soft)] bg-[var(--surface-card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-secondary)]">
                Σύμπτωμα: {savedDiagnosis.userSymptom}
              </p>
            )}
          </div>

          {savedDiagnosis.likelyCauses.length > 0 && (
            <div className="ghibli-soft-box space-y-1.5 p-3">
              <p className="text-xs font-extrabold text-[var(--ink-primary)]">
                Πιθανές αιτίες
              </p>
              <ul className="space-y-1 text-xs font-medium text-[var(--ink-secondary)]">
                {savedDiagnosis.likelyCauses.map((cause, idx) => (
                  <li key={`${idx}-${cause}`} className="flex items-start gap-1.5">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--btn-primary-bg)]" />
                    <span>{cause}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {savedDiagnosis.rescueSteps.length > 0 && (
            <div className="ghibli-soft-box space-y-2 p-3">
              <p className="text-xs font-extrabold text-[var(--ink-primary)]">
                Βήματα διάσωσης
              </p>
              <ol className="space-y-1.5 text-xs font-medium text-[var(--ink-primary)]">
                {savedDiagnosis.rescueSteps.map((stepText, idx) => (
                  <li key={`${idx}-${stepText}`} className="flex items-start gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--btn-primary-bg)] text-[11px] font-extrabold text-[var(--btn-primary-text)]">
                      {idx + 1}
                    </span>
                    <span className="pt-0.5 leading-relaxed">{stepText}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {savedDiagnosis.whatToAvoid.length > 0 && (
            <div className="rounded-2xl border border-[var(--accent-warm)]/40 bg-[var(--accent-warm-soft)] p-3 space-y-1.5">
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--accent-warm-text)]">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                Τι να αποφύγετε
              </p>
              <ul className="space-y-1 text-xs font-medium text-[var(--accent-warm-text)]">
                {savedDiagnosis.whatToAvoid.map((avoid, idx) => (
                  <li key={`${idx}-${avoid}`} className="flex items-start gap-1.5">
                    <span>•</span>
                    <span>{avoid}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {savedDiagnosis.followUpTip && (
            <p className="flex items-start gap-1.5 rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-tinted)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)]">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--btn-primary-bg)]" />
              <span>{savedDiagnosis.followUpTip}</span>
            </p>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              disabled={disabled || clearing}
              onClick={() => void handleClearDiagnosis()}
              className="ghibli-btn-primary flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-2.5 text-xs font-extrabold disabled:opacity-60"
            >
              {clearing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              <span>Έγινε καλά / Κλείσιμο</span>
            </button>
            <button
              type="button"
              disabled={disabled || clearing}
              onClick={handleOpenForm}
              className="ghibli-btn-surface flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-2.5 text-xs font-extrabold disabled:opacity-60"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[var(--btn-primary-bg)]" />
              <span>Νέος έλεγχος</span>
            </button>
          </div>
        </div>
      )}

      {/* Κατάσταση 3: Ανοιχτή φόρμα νέου ελέγχου */}
      {formOpen && (
        <div className="space-y-3">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => void handleFileChange(e)}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept={GALLERY_IMAGE_ACCEPT}
            className="hidden"
            onChange={(e) => void handleFileChange(e)}
          />
          {cameraOpen && (
            <InAppCamera
              onClose={() => setCameraOpen(false)}
              onUnavailable={handleCameraUnavailable}
              onCapture={(file) => {
                setCameraOpen(false);
                void processPhotoFile(file);
              }}
            />
          )}

          {photoPreview ? (
            <div className="relative overflow-hidden rounded-2xl border-2 border-[var(--border-soft)] bg-[var(--surface-soft)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoPreview}
                alt="Προεπισκόπηση ελέγχου"
                className="h-44 w-full object-cover"
              />
              <div className="flex items-center justify-between gap-2 bg-[var(--surface-card)] px-3 py-2">
                <span className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                  Έτοιμη για έλεγχο
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={submitting || compressing}
                    onClick={openCamera}
                    className="ghibli-btn-surface rounded-xl px-2.5 py-1 text-[11px] font-extrabold"
                  >
                    Νέα λήψη
                  </button>
                  <button
                    type="button"
                    disabled={submitting || compressing}
                    onClick={() => galleryInputRef.current?.click()}
                    className="ghibli-btn-surface rounded-xl px-2.5 py-1 text-[11px] font-extrabold"
                  >
                    Άλλη εικόνα
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submitting || compressing}
                onClick={openCamera}
                className="ghibli-btn-primary flex min-h-[52px] items-center justify-center gap-2 rounded-2xl px-3 text-sm font-extrabold disabled:opacity-60"
              >
                <Camera className="h-4 w-4" />
                <span>Κάμερα</span>
              </button>
              <button
                type="button"
                disabled={submitting || compressing}
                onClick={() => galleryInputRef.current?.click()}
                className="ghibli-btn-surface flex min-h-[52px] items-center justify-center gap-2 rounded-2xl px-3 text-sm font-extrabold disabled:opacity-60"
              >
                <ImagePlus className="h-4 w-4 text-[var(--btn-primary-bg)]" />
                <span>Από συλλογή</span>
              </button>
            </div>
          )}

          {compressing && (
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-secondary)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--btn-primary-bg)]" />
              <span>Προετοιμασία φωτογραφίας...</span>
            </div>
          )}

          <p className="text-[11px] font-medium text-[var(--ink-secondary)]">
            Η φωτογραφία χρησιμοποιείται μόνο για τον έλεγχο και δεν αποθηκεύεται.
          </p>

          <div className="space-y-2">
            <p className="text-xs font-extrabold text-[var(--ink-primary)]">
              Τι παρατηρήσατε; <span className="font-medium text-[var(--ink-secondary)]">(προαιρετικό)</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {DIAGNOSIS_SYMPTOM_CHIPS.map((chip) => {
                const active = selectedChips.includes(chip);
                return (
                  <button
                    key={chip}
                    type="button"
                    disabled={submitting}
                    onClick={() => toggleChip(chip)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                      active
                        ? "border-[var(--btn-primary-border)] bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]"
                        : "border-[var(--border-soft)] bg-[var(--surface-soft)] text-[var(--ink-primary)]"
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              maxLength={160}
              disabled={submitting}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="Π.χ. Άρχισε αφού το άλλαξα θέση..."
              className="ghibli-input w-full px-3 py-2 text-xs font-medium"
            />
          </div>

          {unclearNotice && (
            <div className="rounded-2xl border border-[var(--btn-secondary-border)] bg-[var(--btn-secondary-bg)] p-3 space-y-1.5 text-xs text-[var(--btn-secondary-text)]">
              <p className="font-extrabold">{unclearNotice.title}</p>
              <p className="font-medium leading-relaxed">{unclearNotice.summary}</p>
              {unclearNotice.rescueSteps.length > 0 && (
                <ul className="space-y-1 pt-0.5 font-medium">
                  {unclearNotice.rescueSteps.map((tip, idx) => (
                    <li key={`${idx}-${tip}`}>• {tip}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {inlineError && (
            <p className="rounded-2xl border border-[var(--accent-warm)]/50 bg-[var(--accent-warm-soft)] px-3 py-2 text-xs font-bold text-[var(--accent-warm-text)]">
              {inlineError}
            </p>
          )}

          <button
            type="button"
            disabled={!photoFile || submitting || compressing || disabled}
            onClick={() => void handleDiagnoseSubmit()}
            className="ghibli-btn-primary flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold disabled:opacity-55"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Ο Γιατρός εξετάζει το φυτό σας...</span>
              </>
            ) : (
              <>
                <Stethoscope className="h-4 w-4" />
                <span>Διάγνωση τώρα</span>
              </>
            )}
          </button>
        </div>
      )}
    </section>
  );
}
