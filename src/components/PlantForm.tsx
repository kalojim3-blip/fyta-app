"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  Check,
  Droplets,
  ImagePlus,
  Loader2,
  Plus,
  Ruler,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { GhibliHeaderBackdrop } from "@/components/GhibliScene";
import { InAppCamera, isInAppCameraSupported } from "@/components/InAppCamera";
import {
  computeBalancedCompanionCareProfile,
  formatCompanionPotName,
} from "@/lib/companion";
import { compressImageFile, GALLERY_IMAGE_ACCEPT } from "@/lib/image-compress";
import { MAX_ROOM_LENGTH, ROOM_SUGGESTIONS } from "@/lib/rooms";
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
import {
  buildDefaultCareProfileForPlant,
  calculateWateringPlan,
} from "@/lib/watering";

interface PlantFormProps {
  mode: "create" | "edit";
  initialPlant?: PlantWithMeta;
}

export function PlantForm({ mode, initialPlant }: PlantFormProps) {
  const router = useRouter();
  const { theme, upsertPlant } = useAppContext();
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const localPreviewUrlRef = useRef<string | null>(null);

  const revokeLocalPreview = () => {
    if (localPreviewUrlRef.current) {
      URL.revokeObjectURL(localPreviewUrlRef.current);
      localPreviewUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      revokeLocalPreview();
    };
  }, []);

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
  const [room, setRoom] = useState(initialPlant?.room ?? "");
  const [notes, setNotes] = useState(initialPlant?.notes ?? "");
  const [checkToday, setCheckToday] = useState<boolean>(mode === "create");
  const [careProfile, setCareProfile] = useState<PlantCareProfile | null>(
    initialPlant?.care_profile ?? null
  );
  const [hasCompanion, setHasCompanion] = useState<boolean>(
    Boolean(initialPlant?.care_profile?.companionPlant?.name)
  );
  const [companionName, setCompanionName] = useState<string>(
    initialPlant?.care_profile?.companionPlant?.name ?? ""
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

  const stripCompanionFromProfile = (
    profile: PlantCareProfile | null
  ): PlantCareProfile | null => {
    if (!profile) return null;
    const next = { ...profile };
    delete next.companionPlant;
    delete next.companionCompatibility;
    delete next.companionAdvice;
    return next;
  };

  const extractPrimaryBaseName = (fullName: string, compName: string): string => {
    const trimmed = fullName.trim();
    const compTrimmed = compName.trim();
    if (compTrimmed) {
      const suffix = `& ${compTrimmed}`;
      const idx = trimmed.toLocaleLowerCase("el-GR").lastIndexOf(suffix.toLocaleLowerCase("el-GR"));
      if (idx > 0) {
        return trimmed.slice(0, idx).trim();
      }
    }
    const ampIdx = trimmed.indexOf("&");
    if (ampIdx > 0) {
      return trimmed.slice(0, ampIdx).trim();
    }
    return trimmed;
  };

  const initialCompanionName =
    initialPlant?.care_profile?.companionPlant?.name ?? "";
  const initialPrimarySeed: PlantCareProfile | null = initialPlant?.care_profile
    ? initialCompanionName
      ? (() => {
          const baseName =
            initialPlant.care_profile.recognizedSpecies &&
            !initialPlant.care_profile.recognizedSpecies.includes("&")
              ? initialPlant.care_profile.recognizedSpecies
              : extractPrimaryBaseName(initialPlant.name, initialCompanionName);
          const cleanBase = buildDefaultCareProfileForPlant(baseName || initialPlant.name);
          if (initialPlant.care_profile.scientificName) {
            cleanBase.scientificName = initialPlant.care_profile.scientificName;
          }
          if (initialPlant.care_profile.lastDiagnosis) {
            cleanBase.lastDiagnosis = initialPlant.care_profile.lastDiagnosis;
          }
          return cleanBase;
        })()
      : initialPlant.care_profile
    : null;

  const primaryCareProfileRef = useRef<PlantCareProfile | null>(initialPrimarySeed);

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
    setCompressing(true);
    setError(null);
    try {
      const compressed = await compressImageFile(file);
      revokeLocalPreview();
      const previewUrl = URL.createObjectURL(compressed);
      localPreviewUrlRef.current = previewUrl;
      setPhotoFile(compressed);
      setRemovePhoto(false);
      setPhotoPreview(previewUrl);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Δεν ήταν δυνατή η ανάγνωση της φωτογραφίας."
      );
    } finally {
      setCompressing(false);
    }
  };

  const handleRemovePhoto = () => {
    revokeLocalPreview();
    setPhotoFile(null);
    setPhotoPreview(null);
    setRemovePhoto(true);
    setAnalysisMessage(null);
    if (cameraInputRef.current) {
      cameraInputRef.current.value = "";
    }
    if (galleryInputRef.current) {
      galleryInputRef.current.value = "";
    }
  };

  const updateCompanionCare = (
    nextPrimaryName: string,
    nextHasCompanion: boolean,
    nextCompanionName: string,
    currentProfile: PlantCareProfile | null = careProfile
  ) => {
    const trimmedComp = nextCompanionName.trim();
    const baseProfile = primaryCareProfileRef.current
      ? stripCompanionFromProfile(primaryCareProfileRef.current)
      : currentProfile && !currentProfile.companionPlant
        ? stripCompanionFromProfile(currentProfile)
        : null;

    if (!nextHasCompanion || !trimmedComp) {
      const cleanName = extractPrimaryBaseName(
        baseProfile?.recognizedSpecies || nextPrimaryName,
        companionName
      );
      if (baseProfile) {
        const restored: PlantCareProfile = { ...baseProfile };
        if (currentProfile?.lastDiagnosis) {
          restored.lastDiagnosis = currentProfile.lastDiagnosis;
        }
        setCareProfile(restored);
      } else if (currentProfile?.lastDiagnosis) {
        const fallback = buildDefaultCareProfileForPlant(cleanName || "Φυτό");
        fallback.lastDiagnosis = currentProfile.lastDiagnosis;
        setCareProfile(fallback);
      } else {
        setCareProfile(null);
      }
      return;
    }

    const primaryLabel = extractPrimaryBaseName(
      baseProfile?.recognizedSpecies || nextPrimaryName,
      trimmedComp
    ) || "Φυτό";

    const balanced = computeBalancedCompanionCareProfile({
      primaryName: primaryLabel,
      primaryScientificName: baseProfile?.scientificName ?? currentProfile?.scientificName,
      primaryCareProfile: baseProfile,
      companionName: trimmedComp,
      potSize,
    });
    const diag = currentProfile?.lastDiagnosis ?? baseProfile?.lastDiagnosis;
    if (diag) {
      balanced.lastDiagnosis = diag;
    }
    setCareProfile(balanced);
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
      const first = a.speciesCandidates[0];
      const second = a.twoPlantsDetected ? a.secondarySpeciesCandidates?.[0] : undefined;
      if (first && second) {
        primaryCareProfileRef.current = first.careProfile;
        setName(formatCompanionPotName(first.name, second.name));
        setHasCompanion(true);
        setCompanionName(second.name);
        const balanced = computeBalancedCompanionCareProfile({
          primaryName: first.name,
          primaryScientificName: first.scientificName,
          primaryCareProfile: first.careProfile,
          companionName: second.name,
          companionScientificName: second.scientificName,
          companionCareProfile: second.careProfile,
          potSize: a.potSizeRanking[0] ?? potSize,
        });
        if (careProfile?.lastDiagnosis) {
          balanced.lastDiagnosis = careProfile.lastDiagnosis;
        }
        setCareProfile(balanced);
      } else if (first) {
        primaryCareProfileRef.current = first.careProfile;
        setName(first.name);
        setHasCompanion(false);
        setCompanionName("");
        setCareProfile(
          careProfile?.lastDiagnosis
            ? { ...first.careProfile, lastDiagnosis: careProfile.lastDiagnosis }
            : first.careProfile
        );
      }
      if (a.potSizeRanking[0]) setPotSize(a.potSizeRanking[0]);
      if (a.potMaterialRanking[0]) setPotMaterial(a.potMaterialRanking[0]);
      setHasDrainage(a.hasDrainage);
      setLocation(a.location);
      setAnalysisMessage(
        a.source === "gemini"
          ? a.twoPlantsDetected
            ? "Εντοπίστηκαν 2 φυτά και ενημερώθηκαν τα στοιχεία!"
            : "Τα στοιχεία ενημερώθηκαν από τη νέα φωτογραφία."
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

    const trimmedCompanion = hasCompanion ? companionName.trim() : "";
    let finalCareProfile = careProfile;
    if (trimmedCompanion) {
      if (
        !finalCareProfile?.companionPlant?.name ||
        finalCareProfile.companionPlant.name !== trimmedCompanion
      ) {
        const baseProfile = primaryCareProfileRef.current
          ? stripCompanionFromProfile(primaryCareProfileRef.current)
          : finalCareProfile && !finalCareProfile.companionPlant
            ? stripCompanionFromProfile(finalCareProfile)
            : null;
        const primaryLabel =
          extractPrimaryBaseName(
            baseProfile?.recognizedSpecies || trimmedName,
            trimmedCompanion
          ) || trimmedName;
        const balanced = computeBalancedCompanionCareProfile({
          primaryName: primaryLabel,
          primaryScientificName: baseProfile?.scientificName ?? finalCareProfile?.scientificName,
          primaryCareProfile: baseProfile,
          companionName: trimmedCompanion,
          potSize,
        });
        const diag = finalCareProfile?.lastDiagnosis ?? baseProfile?.lastDiagnosis;
        if (diag) {
          balanced.lastDiagnosis = diag;
        }
        finalCareProfile = balanced;
      }
    } else if (finalCareProfile?.companionPlant) {
      const cleanName = extractPrimaryBaseName(
        primaryCareProfileRef.current?.recognizedSpecies || trimmedName,
        initialCompanionName
      );
      const restored = primaryCareProfileRef.current
        ? { ...stripCompanionFromProfile(primaryCareProfileRef.current)! }
        : buildDefaultCareProfileForPlant(cleanName || trimmedName);
      if (finalCareProfile.lastDiagnosis) {
        restored.lastDiagnosis = finalCareProfile.lastDiagnosis;
      }
      finalCareProfile = restored;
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
      formData.append("room", room.trim());
      formData.append("notes", notes.trim());
      formData.append("check_today", String(checkToday));
      formData.append("remove_photo", String(removePhoto));
      formData.append(
        "care_profile",
        finalCareProfile ? JSON.stringify(finalCareProfile) : "null"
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

      upsertPlant(data.plant);
      router.push(`/plants/${data.plant.id}`);
    } catch {
      setError("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά.");
      setSubmitting(false);
    }
  };

  const activeChoiceClass =
    "border-2 border-[var(--btn-primary-border)] bg-[var(--surface-tinted)] text-[var(--ink-primary)] shadow-[0_3px_0_var(--shadow-hard)]";
  const idleChoiceClass =
    "border-2 border-[var(--border-soft)] bg-[var(--surface-soft)] text-[var(--ink-primary)]";

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pb-6">
      {/* Φωτογραφία φυτού */}
      <section className="ghibli-card p-4">
        <label className="font-display block text-sm font-extrabold text-[var(--ink-primary)]">
          Φωτογραφία φυτού & γλάστρας
        </label>
        <p className="mt-0.5 text-xs font-medium text-[var(--ink-secondary)]">
          Βγάλτε μια φωτογραφία ώστε να φαίνεται το φυτό μαζί με τη γλάστρα του.
        </p>

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept={GALLERY_IMAGE_ACCEPT}
          onChange={handleFileChange}
          className="hidden"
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
          <div className="relative mt-3 overflow-hidden rounded-2xl border-2 border-[var(--border-soft)] bg-[var(--surface-soft)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photoPreview}
              alt="Προεπισκόπηση φυτού"
              className="h-56 w-full object-cover"
            />
            <div className="grid grid-cols-3 gap-2 border-t-2 border-[var(--border-soft)] bg-[var(--surface-card)] p-2.5">
              <button
                type="button"
                disabled={compressing}
                onClick={openCamera}
                className="ghibli-btn-secondary flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold disabled:opacity-60"
              >
                <Camera className="h-4 w-4 shrink-0" />
                <span>{compressing ? "..." : "Κάμερα"}</span>
              </button>
              <button
                type="button"
                disabled={compressing}
                onClick={() => galleryInputRef.current?.click()}
                className="ghibli-btn-surface flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold disabled:opacity-60"
              >
                <ImagePlus className="h-4 w-4 shrink-0 text-[var(--btn-primary-bg)]" />
                <span>{compressing ? "..." : "Συλλογή"}</span>
              </button>
              <button
                type="button"
                onClick={handleRemovePhoto}
                className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl border-2 border-[var(--accent-warm)]/40 bg-[var(--accent-warm-soft)] px-2 text-xs font-bold text-[var(--accent-warm-text)]"
              >
                <Trash2 className="h-4 w-4 shrink-0" />
                <span>Αφαίρεση</span>
              </button>
            </div>
            {photoFile && (
              <div className="border-t-2 border-[var(--border-soft)] bg-[var(--surface-soft)] px-2.5 py-2.5">
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => void handleAnalyzeNewPhoto()}
                  className="ghibli-btn-primary flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-extrabold disabled:opacity-60"
                >
                  {analyzing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  {analyzing ? "Αναγνώριση φωτογραφίας..." : "Αναγνώριση από φωτογραφία"}
                </button>
                {analysisMessage && (
                  <p className="mt-1.5 text-center text-[11px] font-bold text-[var(--ink-primary)]">
                    {analysisMessage}
                  </p>
                )}
              </div>
            )}
          </div>
        ) : compressing ? (
          <div className="mt-3 flex min-h-[110px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--btn-primary-border)]/50 bg-[var(--surface-soft)] px-4 py-5 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-[var(--btn-primary-bg)]" />
            <span className="text-sm font-bold text-[var(--btn-primary-bg)]">
              Προετοιμασία φωτογραφίας...
            </span>
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={compressing}
                onClick={openCamera}
                className="ghibli-btn-primary flex min-h-[56px] items-center justify-center gap-2 rounded-2xl px-3 text-sm font-extrabold disabled:opacity-60"
              >
                <Camera className="h-4 w-4 shrink-0" />
                <span>Κάμερα</span>
              </button>
              <button
                type="button"
                disabled={compressing}
                onClick={() => galleryInputRef.current?.click()}
                className="ghibli-btn-surface flex min-h-[56px] items-center justify-center gap-2 rounded-2xl px-3 text-sm font-extrabold disabled:opacity-60"
              >
                <ImagePlus className="h-4 w-4 shrink-0 text-[var(--btn-primary-bg)]" />
                <span>Από συλλογή</span>
              </button>
            </div>
            <p className="text-center text-xs font-medium text-[var(--ink-secondary)]">
              Προαιρετική φωτογραφία φυτού & γλάστρας
            </p>
          </div>
        )}
      </section>

      {/* Όνομα / είδος φυτού */}
      <section className="ghibli-card p-4">
        <label
          htmlFor="plant-name"
          className="font-display block text-sm font-extrabold text-[var(--ink-primary)]"
        >
          Όνομα ή είδος φυτού
        </label>
        <input
          id="plant-name"
          type="text"
          required
          maxLength={80}
          value={name}
          onChange={(e) => {
            const nextVal = e.target.value;
            setName(nextVal);
            if (hasCompanion && companionName.trim()) {
              updateCompanionCare(nextVal, true, companionName, careProfile);
            }
          }}
          placeholder="π.χ. Μονστέρα, Βασιλικός, Κάκτος..."
          className="ghibli-input mt-2 min-h-[48px] w-full px-4 text-base font-medium"
        />
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {QUICK_PLANT_SUGGESTIONS.map((suggestion) => {
            const active = name.trim().toLowerCase() === suggestion.toLowerCase();
            return (
              <button
                key={suggestion}
                type="button"
                onClick={() => {
                  setName(suggestion);
                  if (hasCompanion && companionName.trim()) {
                    updateCompanionCare(suggestion, true, companionName, careProfile);
                  }
                }}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  active
                    ? "ghibli-btn-primary"
                    : "border border-[var(--border-soft)] bg-[var(--surface-soft)] text-[var(--ink-secondary)]"
                }`}
              >
                {suggestion}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2ο φυτό στην ίδια γλάστρα (προαιρετικό) */}
      <section className="ghibli-card p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="font-display block text-sm font-extrabold text-[var(--ink-primary)]">
              2ο φυτό στην ίδια γλάστρα (προαιρετικό)
            </span>
            <p className="mt-0.5 text-xs font-medium text-[var(--ink-secondary)]">
              Αν συγκατοικούν 2 φυτά μαζί, υπολογίζουμε βέλτιστη κοινή φροντίδα.
            </p>
          </div>
          {hasCompanion && (
            <button
              type="button"
              onClick={() => {
                const prevComp = companionName;
                const cleanPrimary = extractPrimaryBaseName(name, prevComp);
                if (cleanPrimary && cleanPrimary !== name.trim()) {
                  setName(cleanPrimary);
                }
                setHasCompanion(false);
                setCompanionName("");
                updateCompanionCare(cleanPrimary || name, false, "");
              }}
              aria-label="Αφαίρεση 2ου φυτού"
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[var(--accent-warm)]/40 bg-[var(--accent-warm-soft)] px-2.5 text-xs font-bold text-[var(--accent-warm-text)]"
            >
              <X className="h-3.5 w-3.5" />
              Αφαίρεση
            </button>
          )}
        </div>

        {!hasCompanion ? (
          <button
            type="button"
            onClick={() => setHasCompanion(true)}
            className="ghibli-btn-surface mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-2xl px-4 text-xs font-extrabold"
          >
            <Plus className="h-4 w-4 text-[var(--btn-primary-bg)]" />
            Προσθήκη 2ου φυτού στην ίδια γλάστρα
          </button>
        ) : (
          <div className="mt-3 space-y-2.5">
            <input
              type="text"
              maxLength={80}
              value={companionName}
              onChange={(e) => {
                const nextComp = e.target.value;
                setCompanionName(nextComp);
                updateCompanionCare(name, true, nextComp);
              }}
              placeholder="π.χ. Πόθος, Σπαθίφυλλο, Κάκτος..."
              className="ghibli-input min-h-[46px] w-full px-3.5 text-sm font-medium"
            />
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PLANT_SUGGESTIONS.slice(0, 6).map((suggestion) => {
                const active =
                  companionName.trim().toLowerCase() === suggestion.toLowerCase();
                return (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => {
                      setCompanionName(suggestion);
                      updateCompanionCare(name, true, suggestion);
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                      active
                        ? "ghibli-btn-primary"
                        : "border border-[var(--border-soft)] bg-[var(--surface-soft)] text-[var(--ink-secondary)]"
                    }`}
                  >
                    {suggestion}
                  </button>
                );
              })}
            </div>
            {companionName.trim() && name.trim() && !name.includes("&") && (
              <button
                type="button"
                onClick={() =>
                  setName(
                    formatCompanionPotName(
                      careProfile?.recognizedSpecies || name,
                      companionName
                    )
                  )
                }
                className="text-xs font-extrabold text-[var(--btn-primary-bg)] underline underline-offset-2"
              >
                Ενημέρωση τίτλου σε «
                {formatCompanionPotName(
                  careProfile?.recognizedSpecies || name,
                  companionName
                )}
                »
              </button>
            )}
          </div>
        )}
      </section>

      {/* Μέγεθος γλάστρας */}
      <section className="ghibli-card p-4">
        <span className="font-display block text-sm font-extrabold text-[var(--ink-primary)]">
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
                className={`flex min-h-[48px] w-full items-center justify-between rounded-2xl px-4 py-2.5 text-left transition ${
                  active ? activeChoiceClass : idleChoiceClass
                }`}
              >
                <div>
                  <span className="text-sm font-bold">{opt.label}</span>
                  <span className="ml-2 text-xs font-medium text-[var(--ink-secondary)]">
                    ({opt.diameter})
                  </span>
                </div>
                {active && <Check className="h-5 w-5 shrink-0 text-[var(--btn-primary-bg)]" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* Τρύπες αποστράγγισης */}
      <section className="ghibli-card p-4">
        <span className="font-display block text-sm font-extrabold text-[var(--ink-primary)]">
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
                className={`min-h-[48px] rounded-2xl px-3 text-sm font-bold transition ${
                  active ? activeChoiceClass : idleChoiceClass
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        {!hasDrainage && (
          <p className="mt-2 text-xs font-semibold text-[var(--accent-warm-text)]">
            Θα προτείνεται πιο συντηρητική δόση νερού ώστε να μη λιμνάζει στον πάτο.
          </p>
        )}
      </section>

      {/* Υλικό γλάστρας */}
      <section className="ghibli-card p-4">
        <span className="font-display block text-sm font-extrabold text-[var(--ink-primary)]">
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
                className={`min-h-[48px] rounded-2xl px-2 py-2 text-sm font-bold transition ${
                  active ? activeChoiceClass : idleChoiceClass
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Θέση φυτού */}
      <section className="ghibli-card p-4">
        <span className="font-display block text-sm font-extrabold text-[var(--ink-primary)]">
          Θέση φυτού
        </span>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          {LOCATION_OPTIONS.map((opt) => {
            const active = location === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setLocation(opt.value)}
                className={`min-h-[54px] rounded-2xl px-3 py-2 text-left transition ${
                  active ? activeChoiceClass : idleChoiceClass
                }`}
              >
                <div className="text-sm font-bold">{opt.label}</div>
                <div className="text-[11px] font-medium text-[var(--ink-secondary)]">
                  {opt.hint}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Δωμάτιο / Σημείο (προαιρετικό) */}
      <section className="ghibli-card p-4">
        <label
          htmlFor="plant-room"
          className="font-display block text-sm font-extrabold text-[var(--ink-primary)]"
        >
          Δωμάτιο / Σημείο (προαιρετικό)
        </label>
        <p className="mt-0.5 text-xs font-medium text-[var(--ink-secondary)]">
          Για να φιλτράρετε εύκολα τα φυτά ανά χώρο του σπιτιού.
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {ROOM_SUGGESTIONS.map((suggestion) => {
            const active =
              room.trim().toLocaleLowerCase("el-GR") ===
              suggestion.toLocaleLowerCase("el-GR");
            return (
              <button
                key={suggestion}
                type="button"
                onClick={() => setRoom(active ? "" : suggestion)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? "ghibli-btn-primary"
                    : "border border-[var(--border-soft)] bg-[var(--surface-soft)] text-[var(--ink-secondary)]"
                }`}
              >
                {suggestion}
              </button>
            );
          })}
        </div>
        <input
          id="plant-room"
          type="text"
          maxLength={MAX_ROOM_LENGTH}
          value={room}
          onChange={(e) => setRoom(e.target.value)}
          placeholder="Ή γράψτε δικό σας σημείο (π.χ. Παράθυρο)..."
          className="ghibli-input mt-2.5 min-h-[44px] w-full px-3.5 text-sm font-medium"
        />
      </section>

      {/* Σημειώσεις & Έλεγχος σήμερα */}
      <section className="ghibli-card space-y-3 p-4">
        <div>
          <label
            htmlFor="plant-notes"
            className="font-display block text-sm font-extrabold text-[var(--ink-primary)]"
          >
            Σημειώσεις (προαιρετικό)
          </label>
          <textarea
            id="plant-notes"
            rows={2}
            maxLength={400}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="π.χ. Δίπλα στο παράθυρο του σαλονιού..."
            className="ghibli-input mt-1.5 w-full px-3.5 py-2.5 text-sm"
          />
        </div>

        <label className="ghibli-soft-box flex min-h-[44px] cursor-pointer items-center gap-3 px-3.5 py-2.5">
          <input
            type="checkbox"
            checked={checkToday}
            onChange={(e) => setCheckToday(e.target.checked)}
            className="h-5 w-5 rounded accent-[var(--btn-primary-bg)]"
          />
          <span className="text-sm font-bold text-[var(--ink-primary)]">
            Να μπει στη λίστα ελέγχου από σήμερα
          </span>
        </label>
      </section>

      {/* Ζωντανή προεπισκόπηση έξυπνου υπολογισμού */}
      <section className="ghibli-hero relative overflow-hidden p-4">
        <GhibliHeaderBackdrop theme={theme} />
        <div className="relative z-10">
          <div className="flex items-center justify-between gap-2 text-sm font-extrabold">
            <span className="font-display inline-flex items-center gap-2">
              <Sparkles className="h-4 w-4" />
              Έξυπνη πρόταση ποτίσματος ({livePlan.seasonLabel})
            </span>
            <span className="rounded-full border border-white/40 bg-white/25 px-2.5 py-0.5 text-xs font-extrabold">
              Κάθε {livePlan.frequencyDays}{" "}
              {livePlan.frequencyDays === 1 ? "ημέρα" : "ημέρες"}
            </span>
          </div>
          <div className="mt-3 space-y-2 text-sm text-white">
            <div className="flex items-start gap-2">
              <Droplets className="mt-0.5 h-4 w-4 shrink-0 text-[#B8EBFF]" />
              <span>
                <strong>Ποσότητα:</strong> {livePlan.waterDisplay}
              </span>
            </div>
            <div className="flex items-start gap-2">
              <Ruler className="mt-0.5 h-4 w-4 shrink-0 text-[#FFF2A6]" />
              <span>
                <strong>
                  Έλεγχος κάθε {livePlan.frequencyDays}{" "}
                  {livePlan.frequencyDays === 1 ? "ημέρα" : "ημέρες"}:
                </strong>{" "}
                {livePlan.checkDepthLabel}
              </span>
            </div>
            {livePlan.drainageTip && (
              <p className="rounded-2xl border border-white/30 bg-black/25 px-3 py-2 text-xs font-semibold text-[#FFEAB0]">
                {livePlan.drainageTip}
              </p>
            )}
            {livePlan.isCompanionPot && livePlan.companionAdvice && (
              <div className="flex items-start gap-2 rounded-2xl border border-white/35 bg-black/25 px-3 py-2 text-xs font-semibold text-[#FFF2A6]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{livePlan.companionAdvice}</span>
              </div>
            )}
            {livePlan.careTip && (
              <p className="rounded-2xl border border-white/35 bg-white/20 px-3 py-2 text-xs font-semibold text-white">
                {livePlan.careTip}
              </p>
            )}
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border-2 border-[var(--accent-warm)] bg-[var(--accent-warm-soft)] px-4 py-3 text-sm font-bold text-[var(--accent-warm-text)]">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting || compressing || analyzing}
        className="ghibli-btn-primary flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl px-6 text-base font-extrabold disabled:opacity-60"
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
