"use client";

import React, { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Check,
  Droplets,
  ImagePlus,
  Loader2,
  Ruler,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { compressImageFile } from "@/lib/image-compress";
import {
  LOCATION_OPTIONS,
  PlantAnalysisResult,
  PlantCareProfile,
  PlantLocation,
  PlantWithMeta,
  POT_MATERIAL_OPTIONS,
  POT_SIZE_OPTIONS,
  PotMaterial,
  PotSize,
  QUICK_PLANT_SUGGESTIONS,
} from "@/lib/types";
import { calculateWateringPlan } from "@/lib/watering";

interface PlantFormProps {
  mode: "create" | "edit";
  initialPlant?: PlantWithMeta;
}

export function PlantForm({ mode, initialPlant }: PlantFormProps) {
  const router = useRouter();
  const { refreshDueCount } = useAppContext();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(initialPlant?.name ?? "");
  const [potSize, setPotSize] = useState<PotSize>(initialPlant?.pot_size ?? "md");
  const [hasDrainage, setHasDrainage] = useState<boolean>(
    initialPlant?.has_drainage ?? true
  );
  const [potMaterial, setPotMaterial] = useState<PotMaterial>(
    initialPlant?.pot_material ?? "plastic"
  );
  const [location, setLocation] = useState<PlantLocation>(
    initialPlant?.location ?? "indoor"
  );
  const [notes, setNotes] = useState(initialPlant?.notes ?? "");
  const [checkToday, setCheckToday] = useState<boolean>(mode === "create");
  const [careProfile, setCareProfile] = useState<PlantCareProfile | null>(
    initialPlant?.care_profile ?? null
  );

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(
    initialPlant?.photo_url ?? null
  );
  const [removePhoto, setRemovePhoto] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisMessage, setAnalysisMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const livePlan = useMemo(
    () =>
      calculateWateringPlan({
        name: name || "Φυτό",
        potSize,
        hasDrainage,
        potMaterial,
        location,
        careProfile,
        intervalAdjustmentDays: initialPlant?.interval_adjustment_days ?? 0,
      }),
    [name, potSize, hasDrainage, potMaterial, location, careProfile, initialPlant?.interval_adjustment_days]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCompressing(true);
    setError(null);
    try {
      const compressed = await compressImageFile(file);
      setPhotoFile(compressed);
      setRemovePhoto(false);
      const previewUrl = URL.createObjectURL(compressed);
      setPhotoPreview(previewUrl);
    } catch {
      setError("Δεν ήταν δυνατή η ανάγνωση της φωτογραφίας.");
    } finally {
      setCompressing(false);
    }
  };

  const handleRemovePhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
    setRemovePhoto(true);
    setAnalysisMessage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleAnalyzeNewPhoto = async () => {
    if (!photoFile) return;
    setAnalyzing(true);
    setError(null);
    setAnalysisMessage(null);
    try {
      const fd = new FormData();
      fd.append("photo", photoFile);
      const res = await fetch("/api/plants/analyze", { method: "POST", body: fd });
      const data = (await res.json()) as { analysis?: PlantAnalysisResult };
      if (!res.ok || !data.analysis) {
        setAnalysisMessage("Δεν ήταν δυνατή η αυτόματη αναγνώριση αυτή τη στιγμή.");
        return;
      }
      const a = data.analysis;
      if (a.speciesCandidates[0]) {
        setName(a.speciesCandidates[0].name);
        setCareProfile(a.speciesCandidates[0].careProfile);
      }
      if (a.potSizeRanking[0]) setPotSize(a.potSizeRanking[0]);
      if (a.potMaterialRanking[0]) setPotMaterial(a.potMaterialRanking[0]);
      setHasDrainage(a.hasDrainage);
      setLocation(a.location);
      setAnalysisMessage(
        a.source === "gemini"
          ? "Τα στοιχεία ενημερώθηκαν από τη νέα φωτογραφία."
          : a.notice || "Εφαρμόστηκαν προτεινόμενες τιμές."
      );
    } catch {
      setAnalysisMessage("Πρόβλημα σύνδεσης κατά την αναγνώριση.");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Γράψτε το όνομα ή το είδος του φυτού.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("name", trimmedName);
      formData.append("pot_size", potSize);
      formData.append("has_drainage", String(hasDrainage));
      formData.append("pot_material", potMaterial);
      formData.append("location", location);
      formData.append("notes", notes.trim());
      formData.append("check_today", String(checkToday));
      formData.append("remove_photo", String(removePhoto));
      formData.append(
        "care_profile",
        careProfile ? JSON.stringify(careProfile) : "null"
      );
      if (photoFile) {
        formData.append("photo", photoFile);
      }

      const url =
        mode === "create" ? "/api/plants" : `/api/plants/${initialPlant!.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const res = await fetch(url, { method, body: formData });
      const data = (await res.json()) as {
        plant?: PlantWithMeta;
        error?: string;
      };

      if (!res.ok || !data.plant) {
        setError(data.error || "Δεν ήταν δυνατή η αποθήκευση.");
        setSubmitting(false);
        return;
      }

      await refreshDueCount();
      router.push(`/plants/${data.plant.id}`);
      router.refresh();
    } catch {
      setError("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά.");
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 pb-6">
      {/* Φωτογραφία φυτού */}
      <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 shadow-xs">
        <label className="block text-sm font-semibold text-[#1F2923]">
          Φωτογραφία φυτού & γλάστρας
        </label>
        <p className="mt-0.5 text-xs text-[#5F6F65]">
          Βγάλτε μια φωτογραφία ώστε να φαίνεται το φυτό μαζί με τη γλάστρα του.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {photoPreview ? (
          <div className="relative mt-3 overflow-hidden rounded-2xl border border-[#E4E0D6] bg-[#F4F1EA]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photoPreview}
              alt="Προεπισκόπηση φυτού"
              className="h-56 w-full object-cover"
            />
            <div className="flex gap-2 p-2.5 bg-white/95 border-t border-[#E4E0D6]">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#E9F3EC] px-3 text-sm font-medium text-[#1B4332]"
              >
                <Camera className="h-4 w-4" />
                Αλλαγή φωτογραφίας
              </button>
              <button
                type="button"
                onClick={handleRemovePhoto}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-red-50 px-3 text-sm font-medium text-[#C2410C]"
              >
                <Trash2 className="h-4 w-4" />
                Αφαίρεση
              </button>
            </div>
            {photoFile && (
              <div className="border-t border-[#E4E0D6] bg-[#F4F6F5] px-2.5 py-2">
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => void handleAnalyzeNewPhoto()}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#059669] to-[#0D9488] px-3 text-xs font-bold text-white shadow-xs transition active:scale-[0.99] disabled:opacity-60"
                >
                  {analyzing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  {analyzing ? "Αναγνώριση φωτογραφίας..." : "Αναγνώριση από φωτογραφία"}
                </button>
                {analysisMessage && (
                  <p className="mt-1.5 text-center text-[11px] font-medium text-[#065F46]">
                    {analysisMessage}
                  </p>
                )}
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            disabled={compressing}
            onClick={() => fileInputRef.current?.click()}
            className="mt-3 flex min-h-[124px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#C7D3CA] bg-[#FAF9F5] px-4 py-5 text-center transition active:bg-[#E9F3EC]"
          >
            {compressing ? (
              <>
                <Loader2 className="h-7 w-7 animate-spin text-[#2D6A4F]" />
                <span className="text-sm font-medium text-[#2D6A4F]">
                  Προετοιμασία φωτογραφίας...
                </span>
              </>
            ) : (
              <>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E9F3EC] text-[#2D6A4F]">
                  <ImagePlus className="h-6 w-6" />
                </div>
                <span className="text-sm font-semibold text-[#1F2923]">
                  Επιλογή ή λήψη φωτογραφίας
                </span>
                <span className="text-xs text-[#5F6F65]">
                  Προαιρετική φωτογραφία φυτού & γλάστρας
                </span>
              </>
            )}
          </button>
        )}
      </section>

      {/* Όνομα / είδος φυτού */}
      <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 shadow-xs">
        <label htmlFor="plant-name" className="block text-sm font-semibold text-[#1F2923]">
          Όνομα ή είδος φυτού
        </label>
        <input
          id="plant-name"
          type="text"
          required
          maxLength={80}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setCareProfile(null);
          }}
          placeholder="π.χ. Μονστέρα, Βασιλικός, Κάκτος..."
          className="mt-2 min-h-[48px] w-full rounded-2xl border border-[#D7D2C5] bg-[#FAF9F5] px-4 text-base text-[#1F2923] placeholder:text-[#8E9B92] focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
        />
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {QUICK_PLANT_SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => {
                setName(suggestion);
                setCareProfile(null);
              }}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                name.trim().toLowerCase() === suggestion.toLowerCase()
                  ? "bg-[#2D6A4F] text-white"
                  : "bg-[#F2EFE8] text-[#4C5C52] active:bg-[#E9F3EC]"
              }`}
            >
              {suggestion}
            </button>
          ))}
        </div>
      </section>

      {/* Μέγεθος γλάστρας */}
      <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 shadow-xs">
        <span className="block text-sm font-semibold text-[#1F2923]">
          Μέγεθος γλάστρας
        </span>
        <div className="mt-2.5 space-y-2">
          {POT_SIZE_OPTIONS.map((opt) => {
            const active = potSize === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPotSize(opt.value)}
                className={`flex min-h-[48px] w-full items-center justify-between rounded-2xl border px-4 py-2.5 text-left transition ${
                  active
                    ? "border-[#2D6A4F] bg-[#E9F3EC] text-[#1B4332]"
                    : "border-[#E4E0D6] bg-[#FAF9F5] text-[#1F2923]"
                }`}
              >
                <div>
                  <span className="text-sm font-semibold">{opt.label}</span>
                  <span className="ml-2 text-xs text-[#5F6F65]">({opt.diameter})</span>
                </div>
                {active && <Check className="h-5 w-5 shrink-0 text-[#2D6A4F]" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* Τρύπες αποστράγγισης */}
      <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 shadow-xs">
        <span className="block text-sm font-semibold text-[#1F2923]">
          Έχει τρύπες αποστράγγισης στον πάτο;
        </span>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          {[
            { value: true, label: "Ναι, έχει τρύπες" },
            { value: false, label: "Όχι, κλειστή" },
          ].map((opt) => {
            const active = hasDrainage === opt.value;
            return (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => setHasDrainage(opt.value)}
                className={`min-h-[48px] rounded-2xl border px-3 text-sm font-semibold transition ${
                  active
                    ? "border-[#2D6A4F] bg-[#E9F3EC] text-[#1B4332]"
                    : "border-[#E4E0D6] bg-[#FAF9F5] text-[#1F2923]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        {!hasDrainage && (
          <p className="mt-2 text-xs text-[#B45309]">
            Θα προτείνεται πιο συντηρητική δόση νερού ώστε να μη λιμνάζει στον πάτο.
          </p>
        )}
      </section>

      {/* Υλικό γλάστρας */}
      <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 shadow-xs">
        <span className="block text-sm font-semibold text-[#1F2923]">
          Υλικό γλάστρας
        </span>
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {POT_MATERIAL_OPTIONS.map((opt) => {
            const active = potMaterial === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPotMaterial(opt.value)}
                className={`min-h-[48px] rounded-2xl border px-2 py-2 text-sm font-semibold transition ${
                  active
                    ? "border-[#2D6A4F] bg-[#E9F3EC] text-[#1B4332]"
                    : "border-[#E4E0D6] bg-[#FAF9F5] text-[#1F2923]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Θέση φυτού */}
      <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 shadow-xs">
        <span className="block text-sm font-semibold text-[#1F2923]">Θέση φυτού</span>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          {LOCATION_OPTIONS.map((opt) => {
            const active = location === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setLocation(opt.value)}
                className={`min-h-[54px] rounded-2xl border px-3 py-2 text-left transition ${
                  active
                    ? "border-[#2D6A4F] bg-[#E9F3EC] text-[#1B4332]"
                    : "border-[#E4E0D6] bg-[#FAF9F5] text-[#1F2923]"
                }`}
              >
                <div className="text-sm font-semibold">{opt.label}</div>
                <div className="text-[11px] text-[#5F6F65]">{opt.hint}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Σημειώσεις & Έλεγχος σήμερα */}
      <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 shadow-xs space-y-3">
        <div>
          <label htmlFor="plant-notes" className="block text-sm font-semibold text-[#1F2923]">
            Σημειώσεις (προαιρετικό)
          </label>
          <textarea
            id="plant-notes"
            rows={2}
            maxLength={400}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="π.χ. Δίπλα στο παράθυρο του σαλονιού..."
            className="mt-1.5 w-full rounded-2xl border border-[#D7D2C5] bg-[#FAF9F5] px-3.5 py-2.5 text-sm text-[#1F2923] placeholder:text-[#8E9B92] focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
          />
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-2xl bg-[#FAF9F5] px-3.5 py-2.5">
          <input
            type="checkbox"
            checked={checkToday}
            onChange={(e) => setCheckToday(e.target.checked)}
            className="h-5 w-5 rounded accent-[#2D6A4F]"
          />
          <span className="text-sm font-medium text-[#1F2923]">
            Να μπει στη λίστα ελέγχου από σήμερα
          </span>
        </label>
      </section>

      {/* Ζωντανή προεπισκόπηση έξυπνου υπολογισμού */}
      <section className="rounded-3xl bg-gradient-to-br from-[#065F46] via-[#047857] to-[#0891B2] p-4 text-white shadow-lg">
        <div className="flex items-center justify-between gap-2 text-sm font-bold">
          <span className="inline-flex items-center gap-2">
            <Sparkles className="h-4 w-4" />
            Έξυπνη πρόταση ποτίσματος ({livePlan.seasonLabel})
          </span>
          <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold backdrop-blur-md">
            Κάθε {livePlan.frequencyDays} ημέρες
          </span>
        </div>
        <div className="mt-3 space-y-2 text-sm text-white/95">
          <div className="flex items-start gap-2">
            <Droplets className="mt-0.5 h-4 w-4 shrink-0 text-cyan-200" />
            <span>
              <strong>Ποσότητα:</strong> {livePlan.waterDisplay}
            </span>
          </div>
          <div className="flex items-start gap-2">
            <Ruler className="mt-0.5 h-4 w-4 shrink-0 text-emerald-200" />
            <span>
              <strong>Έλεγχος κάθε {livePlan.frequencyDays} ημέρες:</strong>{" "}
              {livePlan.checkDepthLabel}
            </span>
          </div>
          {livePlan.drainageTip && (
            <p className="rounded-2xl bg-amber-950/35 px-3 py-2 text-xs font-medium text-amber-100">
              {livePlan.drainageTip}
            </p>
          )}
          {livePlan.careTip && (
            <p className="rounded-2xl bg-white/15 px-3 py-2 text-xs font-medium text-white">
              {livePlan.careTip}
            </p>
          )}
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-[#C2410C]">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting || compressing || analyzing}
        className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#059669] to-[#0D9488] px-6 text-base font-bold text-white shadow-lg shadow-emerald-700/25 transition active:scale-[0.99] disabled:opacity-60"
      >
        {submitting ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" />
            Αποθήκευση...
          </>
        ) : mode === "create" ? (
          "Αποθήκευση φυτού"
        ) : (
          "Αποθήκευση αλλαγών"
        )}
      </button>
    </form>
  );
}
