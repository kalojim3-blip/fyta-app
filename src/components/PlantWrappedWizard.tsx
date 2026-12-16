"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronRight,
  Droplets,
  Home,
  Loader2,
  Pencil,
  Ruler,
  Sparkles,
  Sprout,
  Sun,
  X,
} from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { buildFallbackAnalysis } from "@/lib/analysis-defaults";
import { compressImageFile } from "@/lib/image-compress";
import {
  LOCATION_LABELS,
  LOCATION_OPTIONS,
  PlantAnalysisResult,
  PlantCareProfile,
  PlantLocation,
  PlantWithMeta,
  POT_MATERIAL_LABELS,
  POT_MATERIAL_OPTIONS,
  POT_SIZE_LABELS,
  POT_SIZE_OPTIONS,
  PotMaterial,
  PotSize,
  SpeciesCandidate,
} from "@/lib/types";
import { calculateWateringPlan } from "@/lib/watering";

const TOTAL_STEPS = 7;

const STEP_GRADIENTS = [
  "from-[#065F46] via-[#047857] to-[#0D9488]", // 0: Φωτογραφία
  "from-[#047857] via-[#059669] to-[#0891B2]", // 1: Είδος
  "from-[#C2410C] via-[#EA580C] to-[#D97706]", // 2: Μέγεθος
  "from-[#4C1D95] via-[#6D28D9] to-[#4F46E5]", // 3: Υλικό
  "from-[#1D4ED8] via-[#2563EB] to-[#0284C7]", // 4: Αποστράγγιση
  "from-[#9D174D] via-[#BE185D] to-[#E11D48]", // 5: Θέση
  "from-[#064E3B] via-[#0F766E] to-[#0369A1]", // 6: Σύνοψη
] as const;

export function PlantWrappedWizard() {
  const router = useRouter();
  const { refreshDueCount } = useAppContext();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const [returnToSummary, setReturnToSummary] = useState(false);

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const [analysis, setAnalysis] = useState<PlantAnalysisResult>(() =>
    buildFallbackAnalysis()
  );

  const [name, setName] = useState("Μονστέρα");
  const [speciesName, setSpeciesName] = useState("Μονστέρα");
  const [scientificName, setScientificName] = useState<string | undefined>("Monstera deliciosa");
  const [selectedCareProfile, setSelectedCareProfile] =
    useState<PlantCareProfile | null>(null);
  const [customSpeciesOpen, setCustomSpeciesOpen] = useState(false);
  const [customSpeciesInput, setCustomSpeciesInput] = useState("");
  const [failedPreviewUrls, setFailedPreviewUrls] = useState<Record<string, true>>({});
  const [careEvalState, setCareEvalState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const evaluatedKeyRef = useRef<string | null>(null);
  const skipPhotoModeRef = useRef(false);

  const [potSize, setPotSize] = useState<PotSize>("md");
  const [potMaterial, setPotMaterial] = useState<PotMaterial>("plastic");
  const [hasDrainage, setHasDrainage] = useState<boolean>(true);
  const [location, setLocation] = useState<PlantLocation>("indoor");

  const [editingTitle, setEditingTitle] = useState(false);
  const [notes, setNotes] = useState("");
  const [checkToday, setCheckToday] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const goToStep = (target: number, dir: "next" | "prev" = "next") => {
    setDirection(dir);
    setStep(Math.max(0, Math.min(TOTAL_STEPS - 1, target)));
  };

  const advanceAfterSelection = (nextStep: number) => {
    if (returnToSummary) {
      setReturnToSummary(false);
      goToStep(6, "next");
    } else {
      goToStep(nextStep, "next");
    }
  };

  const handleBack = () => {
    if (returnToSummary && step !== 6) {
      setReturnToSummary(false);
      goToStep(6, "prev");
      return;
    }
    if (step > 0) {
      goToStep(step - 1, "prev");
    } else {
      router.push("/");
    }
  };

  const applyAnalysisDefaults = (result: PlantAnalysisResult) => {
    setAnalysis(result);
    setFailedPreviewUrls({});
    evaluatedKeyRef.current = null;
    setCareEvalState("idle");
    const primarySpecies = result.speciesCandidates[0];
    if (primarySpecies) {
      setName(primarySpecies.name);
      setSpeciesName(primarySpecies.name);
      setScientificName(
        primarySpecies.scientificName ?? primarySpecies.careProfile.scientificName
      );
      setSelectedCareProfile(primarySpecies.careProfile);
    }
    if (result.potSizeRanking[0]) {
      setPotSize(result.potSizeRanking[0]);
    }
    if (result.potMaterialRanking[0]) {
      setPotMaterial(result.potMaterialRanking[0]);
    }
    setHasDrainage(result.hasDrainage);
    setLocation(result.location);
    setCustomSpeciesOpen(false);
    setCustomSpeciesInput("");
  };

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    skipPhotoModeRef.current = false;
    setError(null);
    setAnalyzing(true);
    try {
      const compressed = await compressImageFile(file);
      setPhotoFile(compressed);
      setPhotoPreview(URL.createObjectURL(compressed));

      const formData = new FormData();
      formData.append("photo", compressed);

      const res = await fetch("/api/plants/analyze", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        const data = (await res.json()) as { analysis?: PlantAnalysisResult };
        if (data.analysis) {
          applyAnalysisDefaults(data.analysis);
        } else {
          applyAnalysisDefaults(
            buildFallbackAnalysis(
              "Η αυτόματη αναγνώριση δεν απάντησε — επιλέξτε εύκολα στις κάρτες."
            )
          );
        }
      } else {
        applyAnalysisDefaults(
          buildFallbackAnalysis(
            "Η αυτόματη αναγνώριση δεν απάντησε προσωρινά — συνεχίστε κανονικά χειροκίνητα."
          )
        );
      }
      goToStep(1, "next");
    } catch {
      applyAnalysisDefaults(
        buildFallbackAnalysis(
          "Πρόβλημα σύνδεσης στην αναγνώριση — συνεχίστε κανονικά χειροκίνητα."
        )
      );
      goToStep(1, "next");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSkipPhoto = () => {
    skipPhotoModeRef.current = true;
    setPhotoFile(null);
    setPhotoPreview(null);
    applyAnalysisDefaults(buildFallbackAnalysis(null));
    goToStep(1, "next");

    fetch("/api/plants/analyze", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { speciesCandidates?: SpeciesCandidate[] } | null) => {
        if (!skipPhotoModeRef.current || !data?.speciesCandidates?.length) return;
        setAnalysis((prev) =>
          prev.source === "fallback"
            ? { ...prev, speciesCandidates: data.speciesCandidates! }
            : prev
        );
      })
      .catch(() => undefined);
  };

  useEffect(() => {
    if (step !== 6) return;
    const cleanSpecies = (speciesName || name).trim();
    if (!cleanSpecies) return;

    const evalKey = [
      cleanSpecies,
      scientificName ?? "",
      potSize,
      potMaterial,
      String(hasDrainage),
      location,
    ].join("|");

    if (evaluatedKeyRef.current === evalKey) return;

    const controller = new AbortController();
    setCareEvalState("loading");

    fetch("/api/plants/evaluate-care", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        name: cleanSpecies,
        scientificName,
        potSize,
        potMaterial,
        hasDrainage,
        location,
      }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as {
          source?: "gemini" | "fallback";
          careProfile?: PlantCareProfile;
        };
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        evaluatedKeyRef.current = evalKey;
        if (data?.source === "gemini" && data.careProfile) {
          setSelectedCareProfile(data.careProfile);
          setCareEvalState("done");
        } else {
          if (data?.careProfile && !selectedCareProfile) {
            setSelectedCareProfile(data.careProfile);
          }
          setCareEvalState("error");
        }
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        evaluatedKeyRef.current = evalKey;
        setCareEvalState("error");
      });

    return () => {
      controller.abort();
    };
  }, [step, speciesName, name, scientificName, potSize, potMaterial, hasDrainage, location, selectedCareProfile]);

  const livePlan = useMemo(
    () =>
      calculateWateringPlan({
        name: name || "Φυτό",
        potSize,
        hasDrainage,
        potMaterial,
        location,
        careProfile: selectedCareProfile,
      }),
    [name, potSize, hasDrainage, potMaterial, location, selectedCareProfile]
  );

  const handleSavePlant = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Γράψτε ένα όνομα για το φυτό.");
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
      const profileToSave = selectedCareProfile
        ? {
            ...selectedCareProfile,
            recognizedSpecies:
              selectedCareProfile.recognizedSpecies || speciesName.trim() || trimmedName,
          }
        : null;
      formData.append(
        "care_profile",
        profileToSave ? JSON.stringify(profileToSave) : "null"
      );
      if (photoFile) {
        formData.append("photo", photoFile);
      }

      const res = await fetch("/api/plants", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        plant?: PlantWithMeta;
        error?: string;
      };
      if (!res.ok || !data.plant) {
        setError(data.error || "Δεν ήταν δυνατή η αποθήκευση του φυτού.");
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

  const primarySpecies = analysis.speciesCandidates[0];
  const secondarySpecies = analysis.speciesCandidates.slice(1, 4);

  const primaryPotSize = analysis.potSizeRanking[0] ?? "md";
  const secondaryPotSizes = analysis.potSizeRanking.slice(1, 4);
  const fifthPotSizeOpt = POT_SIZE_OPTIONS.find(
    (opt) => !analysis.potSizeRanking.slice(0, 4).includes(opt.value)
  );
  const potSizeOptionMap = Object.fromEntries(
    POT_SIZE_OPTIONS.map((o) => [o.value, o])
  ) as Record<PotSize, (typeof POT_SIZE_OPTIONS)[number]>;

  const primaryMaterial = analysis.potMaterialRanking[0] ?? "plastic";
  const secondaryMaterials = analysis.potMaterialRanking.slice(1, 3);
  const materialOptionMap = Object.fromEntries(
    POT_MATERIAL_OPTIONS.map((o) => [o.value, o])
  ) as Record<PotMaterial, (typeof POT_MATERIAL_OPTIONS)[number]>;

  const primaryLocationOpt =
    LOCATION_OPTIONS.find((o) => o.value === analysis.location) ?? LOCATION_OPTIONS[0];
  const secondaryLocationOpt =
    LOCATION_OPTIONS.find((o) => o.value !== analysis.location) ?? LOCATION_OPTIONS[1];

  const renderSpeciesThumb = (
    candidate: SpeciesCandidate,
    sizeClass: string,
    variant: "primary" | "secondary"
  ) => {
    const url = candidate.previewImageUrl;
    if (url && !failedPreviewUrls[url]) {
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={candidate.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() =>
            setFailedPreviewUrls((prev) => ({ ...prev, [url]: true }))
          }
          className={`${sizeClass} shrink-0 object-cover ${
            variant === "primary"
              ? "rounded-2xl border border-[#DCE5E0] bg-[#E9F3EC]"
              : "rounded-xl border border-white/25 bg-white/15"
          }`}
        />
      );
    }

    return (
      <div
        className={`${sizeClass} flex shrink-0 items-center justify-center ${
          variant === "primary"
            ? "rounded-2xl border border-[#DCE5E0] bg-[#E9F3EC] text-[#059669]"
            : "rounded-xl border border-white/25 bg-white/15 text-white/85"
        }`}
      >
        <Sprout className={variant === "primary" ? "h-8 w-8" : "h-6 w-6"} />
      </div>
    );
  };

  const animationClass =
    direction === "next" ? "animate-wrapped-next" : "animate-wrapped-prev";

  return (
    <div
      className={`relative flex min-h-dvh flex-col bg-gradient-to-br ${STEP_GRADIENTS[step]} px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-white transition-all duration-500`}
    >
      {/* Μπάρα προόδου τύπου stories / Spotify Wrapped */}
      <div className="grid grid-cols-7 gap-1.5" aria-label="Πρόοδος προσθήκης φυτού">
        {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
          <div
            key={idx}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              idx <= step ? "bg-white shadow-xs" : "bg-white/30"
            }`}
          />
        ))}
      </div>

      {/* Επάνω γραμμή πλοήγησης */}
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {step > 0 ? (
            <button
              type="button"
              onClick={handleBack}
              aria-label="Πίσω στο προηγούμενο βήμα"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition active:scale-95"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          ) : (
            <div className="flex h-10 items-center gap-1.5 rounded-full bg-white/15 px-3 text-xs font-semibold backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Νέο φυτό</span>
            </div>
          )}

          {step > 0 && (
            <div className="flex items-center gap-2 rounded-full bg-white/15 py-1 pl-1.5 pr-3 backdrop-blur-md">
              {photoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photoPreview}
                  alt="Προεπισκόπηση"
                  className="h-7 w-7 rounded-full object-cover ring-2 ring-white/50"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20">
                  <Sprout className="h-4 w-4" />
                </div>
              )}
              <span className="text-xs font-semibold text-white/95">
                Βήμα {step} από 6
              </span>
            </div>
          )}
        </div>

        <Link
          href="/"
          aria-label="Κλείσιμο"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition active:scale-95"
        >
          <X className="h-5 w-5" />
        </Link>
      </div>

      {/* Κύριο περιεχόμενο κάρτας */}
      <div key={step} className={`mt-5 flex flex-1 flex-col justify-between ${animationClass}`}>
        {step === 0 && (
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white/80">
                Έξυπνη αναγνώριση
              </p>
              <h1 className="mt-1.5 text-3xl font-extrabold leading-tight tracking-tight">
                Φωτογράφισε το φυτό μαζί με τη γλάστρα του
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-white/90">
                Θα αναγνωρίσουμε αυτόματα το είδος, το μέγεθος, το υλικό και τις ανάγκες
                ποτίσματος, σε μία κάρτα τη φορά.
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoSelected}
              className="hidden"
            />

            <div className="my-6">
              {analyzing && photoPreview ? (
                <div className="relative overflow-hidden rounded-3xl border-2 border-white/40 bg-black/20 shadow-2xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photoPreview}
                    alt="Ανάλυση φυτού"
                    className="h-72 w-full object-cover opacity-85"
                  />
                  <div className="animate-scan-beam pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-transparent via-emerald-300/45 to-transparent" />
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 px-6 text-center backdrop-blur-[2px]">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-md">
                      <Loader2 className="h-8 w-8 animate-spin text-white" />
                    </div>
                    <p className="mt-3 text-lg font-bold">
                      Αναγνωρίζουμε το φυτό και τη γλάστρα του...
                    </p>
                    <p className="mt-1 text-xs text-white/85">
                      Ετοιμάζουμε τις εξατομικευμένες κάρτες φροντίδας
                    </p>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[240px] w-full flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-white/50 bg-white/15 px-6 py-8 text-center shadow-xl backdrop-blur-md transition active:scale-[0.98]"
                >
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-[#065F46] shadow-lg">
                    <Camera className="h-8 w-8" />
                  </div>
                  <span className="text-xl font-extrabold">
                    Λήψη ή επιλογή φωτογραφίας
                  </span>
                  <span className="max-w-[260px] text-xs leading-relaxed text-white/90">
                    Συμπεριλάβετε και τη γλάστρα στο κάδρο για καλύτερη εκτίμηση
                  </span>
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={analyzing}
              onClick={handleSkipPhoto}
              className="flex min-h-[48px] w-full items-center justify-center rounded-2xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white/95 backdrop-blur-md transition active:scale-[0.98] disabled:opacity-50"
            >
              Συνέχεια χωρίς φωτογραφία
            </button>
          </div>
        )}

        {step === 1 && primarySpecies && (
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white/80">
                Είδος φυτού
              </p>
              <h1 className="mt-1 text-3xl font-extrabold leading-tight">
                Τι φυτό είναι;
              </h1>

              {analysis.notice && (
                <div className="mt-3 rounded-2xl border border-white/25 bg-white/15 px-3.5 py-2.5 text-xs font-medium text-white backdrop-blur-md">
                  {analysis.notice}
                </div>
              )}

              {/* Κύρια πρόταση */}
              <button
                type="button"
                onClick={() => {
                  setName(primarySpecies.name);
                  setSpeciesName(primarySpecies.name);
                  setScientificName(
                    primarySpecies.scientificName ?? primarySpecies.careProfile.scientificName
                  );
                  setSelectedCareProfile(primarySpecies.careProfile);
                  evaluatedKeyRef.current = null;
                  advanceAfterSelection(2);
                }}
                className="mt-4 flex w-full items-center gap-3.5 rounded-3xl bg-white p-4 text-left text-[#13221B] shadow-2xl transition active:scale-[0.98]"
              >
                {renderSpeciesThumb(primarySpecies, "h-20 w-20", "primary")}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#059669] to-[#0D9488] px-3 py-1 text-[11px] font-bold text-white">
                      <Sparkles className="h-3 w-3" />
                      Κύρια πρόταση
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-[#059669]" />
                  </div>
                  <p className="mt-2 truncate text-xl font-extrabold">{primarySpecies.name}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-[#52635A]">
                    {primarySpecies.subtitle}
                  </p>
                </div>
              </button>

              {/* 2–3 εναλλακτικές προτάσεις */}
              <div className="mt-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-white/85">
                  Ή μήπως είναι ένα από τα παρακάτω;
                </p>
                {secondarySpecies.map((candidate) => (
                  <button
                    key={candidate.name}
                    type="button"
                    onClick={() => {
                      setName(candidate.name);
                      setSpeciesName(candidate.name);
                      setScientificName(
                        candidate.scientificName ?? candidate.careProfile.scientificName
                      );
                      setSelectedCareProfile(candidate.careProfile);
                      evaluatedKeyRef.current = null;
                      advanceAfterSelection(2);
                    }}
                    className="flex min-h-[68px] w-full items-center gap-3 rounded-2xl border border-white/25 bg-white/15 px-3 py-2.5 text-left backdrop-blur-md transition active:scale-[0.98]"
                  >
                    {renderSpeciesThumb(candidate, "h-14 w-14", "secondary")}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-bold text-white">
                        {candidate.name}
                      </p>
                      <p className="truncate text-xs text-white/80">
                        {candidate.subtitle}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-white/80" />
                  </button>
                ))}
              </div>
            </div>

            {/* Διακριτική επιλογή Άλλο */}
            <div className="mt-4">
              {!customSpeciesOpen ? (
                <button
                  type="button"
                  onClick={() => {
                    setCustomSpeciesInput(name);
                    setCustomSpeciesOpen(true);
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-2xl border border-white/20 bg-white/10 px-4 text-xs font-semibold text-white/95 backdrop-blur-md"
                >
                  Άλλο — γράψτε το είδος χειροκίνητα
                </button>
              ) : (
                <div className="rounded-2xl border border-white/30 bg-white/15 p-3 backdrop-blur-md space-y-2.5">
                  <input
                    type="text"
                    maxLength={80}
                    value={customSpeciesInput}
                    onChange={(e) => setCustomSpeciesInput(e.target.value)}
                    placeholder="π.χ. Φίκος Λυράτα, Γαρδένια..."
                    className="min-h-[46px] w-full rounded-xl bg-white px-3.5 text-sm font-medium text-[#13221B] placeholder:text-[#6B7D74] focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCustomSpeciesOpen(false)}
                      className="min-h-[42px] rounded-xl bg-white/15 px-3 text-xs font-semibold text-white"
                    >
                      Ακύρωση
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = customSpeciesInput.trim();
                        if (!trimmed) return;
                        setName(trimmed);
                        setSpeciesName(trimmed);
                        setScientificName(undefined);
                        setSelectedCareProfile(null);
                        evaluatedKeyRef.current = null;
                        advanceAfterSelection(2);
                      }}
                      className="min-h-[42px] flex-1 rounded-xl bg-white px-4 text-sm font-bold text-[#065F46]"
                    >
                      Συνέχεια
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white/80">
                Μέγεθος γλάστρας
              </p>
              <h1 className="mt-1 text-3xl font-extrabold leading-tight">
                Πόσο μεγάλη είναι η γλάστρα;
              </h1>
              {analysis.potSizeReason && (
                <p className="mt-1.5 text-xs text-white/90">{analysis.potSizeReason}</p>
              )}

              {/* Κύρια πρόταση */}
              <button
                type="button"
                onClick={() => {
                  setPotSize(primaryPotSize);
                  advanceAfterSelection(3);
                }}
                className="mt-4 w-full rounded-3xl bg-white p-5 text-left text-[#13221B] shadow-2xl transition active:scale-[0.98]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#EA580C] to-[#D97706] px-3 py-1 text-[11px] font-bold text-white">
                    <Sparkles className="h-3 w-3" />
                    Πρόταση εφαρμογής
                  </span>
                  <ChevronRight className="h-5 w-5 text-[#C2410C]" />
                </div>
                <p className="mt-3 text-2xl font-extrabold">
                  {potSizeOptionMap[primaryPotSize].label}
                </p>
                <p className="mt-0.5 text-sm font-medium text-[#52635A]">
                  Διάμετρος: {potSizeOptionMap[primaryPotSize].diameter}
                </p>
              </button>

              {/* 3 αμέσως επόμενες επιλογές */}
              <div className="mt-3.5 space-y-2.5">
                {secondaryPotSizes.map((sizeKey) => {
                  const opt = potSizeOptionMap[sizeKey];
                  return (
                    <button
                      key={sizeKey}
                      type="button"
                      onClick={() => {
                        setPotSize(sizeKey);
                        advanceAfterSelection(3);
                      }}
                      className="flex min-h-[58px] w-full items-center justify-between rounded-2xl border border-white/25 bg-white/15 px-4 py-3 text-left backdrop-blur-md transition active:scale-[0.98]"
                    >
                      <div>
                        <span className="text-base font-bold">{opt.label}</span>
                        <span className="ml-2 text-xs text-white/85">
                          ({opt.diameter})
                        </span>
                      </div>
                      <ChevronRight className="h-4 w-4 text-white/80" />
                    </button>
                  );
                })}
              </div>
            </div>

            {fifthPotSizeOpt && (
              <button
                type="button"
                onClick={() => {
                  setPotSize(fifthPotSizeOpt.value);
                  advanceAfterSelection(3);
                }}
                className="mt-4 flex min-h-[42px] w-full items-center justify-center rounded-2xl border border-white/20 bg-white/10 px-4 text-xs font-semibold text-white/95 backdrop-blur-md"
              >
                Ή επιλέξτε: {fifthPotSizeOpt.fullLabel}
              </button>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white/80">
                Υλικό γλάστρας
              </p>
              <h1 className="mt-1 text-3xl font-extrabold leading-tight">
                Από τι υλικό είναι;
              </h1>
              {analysis.potMaterialReason && (
                <p className="mt-1.5 text-xs text-white/90">
                  {analysis.potMaterialReason}
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  setPotMaterial(primaryMaterial);
                  advanceAfterSelection(4);
                }}
                className="mt-5 w-full rounded-3xl bg-white p-5 text-left text-[#13221B] shadow-2xl transition active:scale-[0.98]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#6D28D9] to-[#4F46E5] px-3 py-1 text-[11px] font-bold text-white">
                    <Sparkles className="h-3 w-3" />
                    Κύρια πρόταση
                  </span>
                  <ChevronRight className="h-5 w-5 text-[#6D28D9]" />
                </div>
                <p className="mt-3 text-2xl font-extrabold">
                  {materialOptionMap[primaryMaterial].label}
                </p>
                <p className="mt-1 text-sm text-[#52635A]">
                  {materialOptionMap[primaryMaterial].hint}
                </p>
              </button>

              <div className="mt-4 space-y-2.5">
                {secondaryMaterials.map((matKey) => {
                  const opt = materialOptionMap[matKey];
                  return (
                    <button
                      key={matKey}
                      type="button"
                      onClick={() => {
                        setPotMaterial(matKey);
                        advanceAfterSelection(4);
                      }}
                      className="flex min-h-[64px] w-full items-center justify-between gap-3 rounded-2xl border border-white/25 bg-white/15 px-4 py-3 text-left backdrop-blur-md transition active:scale-[0.98]"
                    >
                      <div>
                        <p className="text-base font-bold">{opt.label}</p>
                        <p className="text-xs text-white/80">{opt.hint}</p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-white/80" />
                    </button>
                  );
                })}
              </div>
            </div>
            <div />
          </div>
        )}

        {step === 4 && (
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white/80">
                Αποστράγγιση
              </p>
              <h1 className="mt-1 text-3xl font-extrabold leading-tight">
                Έχει τρύπες στον πάτο;
              </h1>
              {analysis.drainageReason && (
                <p className="mt-1.5 text-xs text-white/90">{analysis.drainageReason}</p>
              )}

              {[analysis.hasDrainage, !analysis.hasDrainage].map((val, idx) => {
                const isPrimary = idx === 0;
                const title = val ? "Ναι, έχει τρύπες" : "Όχι, κλειστή γλάστρα";
                const desc = val
                  ? "Το περίσσιο νερό φεύγει ελεύθερα στο πιατάκι"
                  : "Θα δίνουμε πιο συντηρητική δόση για προστασία των ριζών";

                return (
                  <button
                    key={String(val)}
                    type="button"
                    onClick={() => {
                      setHasDrainage(val);
                      advanceAfterSelection(5);
                    }}
                    className={
                      isPrimary
                        ? "mt-5 w-full rounded-3xl bg-white p-5 text-left text-[#13221B] shadow-2xl transition active:scale-[0.98]"
                        : "mt-3.5 flex min-h-[76px] w-full items-center justify-between gap-3 rounded-2xl border border-white/25 bg-white/15 px-4 py-4 text-left backdrop-blur-md transition active:scale-[0.98]"
                    }
                  >
                    <div>
                      {isPrimary && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-3 py-1 text-[11px] font-bold text-white">
                          <Sparkles className="h-3 w-3" />
                          Πρόταση εφαρμογής
                        </span>
                      )}
                      <p
                        className={
                          isPrimary
                            ? "mt-3 text-2xl font-extrabold"
                            : "text-lg font-bold text-white"
                        }
                      >
                        {title}
                      </p>
                      <p
                        className={
                          isPrimary
                            ? "mt-1 text-sm text-[#52635A]"
                            : "mt-0.5 text-xs text-white/85"
                        }
                      >
                        {desc}
                      </p>
                    </div>
                    <ChevronRight
                      className={
                        isPrimary ? "hidden" : "h-5 w-5 shrink-0 text-white/80"
                      }
                    />
                  </button>
                );
              })}
            </div>
            <div />
          </div>
        )}

        {step === 5 && (
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white/80">
                Θέση φυτού
              </p>
              <h1 className="mt-1 text-3xl font-extrabold leading-tight">
                Πού βρίσκεται το φυτό;
              </h1>
              {analysis.locationReason && (
                <p className="mt-1.5 text-xs text-white/90">{analysis.locationReason}</p>
              )}

              {[primaryLocationOpt, secondaryLocationOpt].map((opt, idx) => {
                const isPrimary = idx === 0;
                const Icon = opt.value === "indoor" ? Home : Sun;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setLocation(opt.value);
                      advanceAfterSelection(6);
                    }}
                    className={
                      isPrimary
                        ? "mt-5 w-full rounded-3xl bg-white p-5 text-left text-[#13221B] shadow-2xl transition active:scale-[0.98]"
                        : "mt-3.5 flex min-h-[76px] w-full items-center justify-between gap-3 rounded-2xl border border-white/25 bg-white/15 px-4 py-4 text-left backdrop-blur-md transition active:scale-[0.98]"
                    }
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                          isPrimary
                            ? "bg-gradient-to-br from-[#BE185D] to-[#E11D48] text-white"
                            : "bg-white/20 text-white"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        {isPrimary && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-pink-50 px-2.5 py-0.5 text-[11px] font-bold text-[#BE185D]">
                            <Sparkles className="h-3 w-3" />
                            Πρόταση εφαρμογής
                          </span>
                        )}
                        <p
                          className={
                            isPrimary
                              ? "mt-1.5 text-2xl font-extrabold"
                              : "text-lg font-bold text-white"
                          }
                        >
                          {opt.label}
                        </p>
                        <p
                          className={
                            isPrimary
                              ? "mt-0.5 text-sm text-[#52635A]"
                              : "mt-0.5 text-xs text-white/85"
                          }
                        >
                          {opt.hint}
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      className={
                        isPrimary ? "hidden" : "h-5 w-5 shrink-0 text-white/80"
                      }
                    />
                  </button>
                );
              })}
            </div>
            <div />
          </div>
        )}

        {step === 6 && (
          <div className="flex flex-1 flex-col justify-between space-y-4">
            <div className="space-y-3.5">
              {/* Κεφαλίδα σύνοψης με φωτογραφία & προαιρετική μετονομασία */}
              <div className="flex items-center gap-3.5 rounded-3xl border border-white/25 bg-white/15 p-3.5 backdrop-blur-md">
                {photoPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photoPreview}
                    alt={name}
                    className="h-18 w-18 shrink-0 rounded-2xl object-cover ring-2 ring-white/40"
                  />
                ) : (
                  <div className="flex h-18 w-18 shrink-0 items-center justify-center rounded-2xl bg-white/20">
                    <Sprout className="h-8 w-8 text-white" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                    Έτοιμο για αποθήκευση
                  </p>
                  {editingTitle ? (
                    <div className="mt-1 flex items-center gap-1.5">
                      <input
                        type="text"
                        maxLength={80}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="min-h-[38px] w-full rounded-xl bg-white px-3 text-sm font-bold text-[#13221B] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setEditingTitle(false)}
                        aria-label="Ολοκλήρωση ονόματος"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#065F46]"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="mt-0.5 flex items-center gap-2">
                      <h1 className="truncate text-2xl font-extrabold">{name}</h1>
                      <button
                        type="button"
                        onClick={() => setEditingTitle(true)}
                        aria-label="Προαιρετική μετονομασία"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/20 text-white"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                  <p className="text-[11px] text-white/80">
                    Προαιρετική μετονομασία με το μολύβι
                  </p>
                </div>
              </div>

              {/* Ζωντανό πρόγραμμα ποτίσματος */}
              <div className="rounded-3xl bg-white p-4 text-[#13221B] shadow-2xl space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#065F46]">
                    <Sparkles className="h-4 w-4 text-[#059669]" />
                    Πρόγραμμα ποτίσματος ({livePlan.seasonLabel})
                  </span>
                  <span className="rounded-full bg-gradient-to-r from-[#059669] to-[#0D9488] px-2.5 py-0.5 text-xs font-bold text-white">
                    Κάθε {livePlan.frequencyDays} ημέρες
                  </span>
                </div>

                {careEvalState === "loading" && (
                  <div className="flex items-center gap-2 rounded-2xl bg-[#E6F7F1] px-3 py-2 text-xs font-semibold text-[#065F46]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#059669]" />
                    <span>Εξατομικευμένος υπολογισμός φροντίδας...</span>
                  </div>
                )}

                {careEvalState === "done" && (
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F7F1] px-2.5 py-1 text-[11px] font-bold text-[#065F46]">
                    <Sparkles className="h-3 w-3 text-[#059669]" />
                    <span>Εξατομικευμένη αξιολόγηση</span>
                  </div>
                )}

                <div
                  className={`space-y-2 text-sm transition-opacity ${
                    careEvalState === "loading" ? "opacity-60" : "opacity-100"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <Ruler className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
                    <span>
                      <strong>Βάθος ελέγχου:</strong> {livePlan.checkDepthLabel}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Droplets className="mt-0.5 h-4 w-4 shrink-0 text-[#0284C7]" />
                    <span>
                      <strong>Ποσότητα:</strong> {livePlan.waterDisplay}
                    </span>
                  </div>
                </div>

                {livePlan.drainageTip && (
                  <p className="rounded-2xl bg-amber-50 px-3 py-2 text-xs font-medium text-[#B45309]">
                    {livePlan.drainageTip}
                  </p>
                )}

                {livePlan.careTip && (
                  <p className="rounded-2xl bg-[#E6F7F1] px-3 py-2 text-xs font-medium text-[#065F46]">
                    {livePlan.careTip}
                  </p>
                )}
              </div>

              {/* Γρήγορη διόρθωση επιλογών με 1 πάτημα */}
              <div>
                <p className="mb-1.5 text-[11px] font-semibold text-white/80">
                  Πατήστε οποιοδήποτε στοιχείο για αλλαγή:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReturnToSummary(true);
                      goToStep(2, "prev");
                    }}
                    className="rounded-2xl border border-white/25 bg-white/15 px-3 py-2 text-left backdrop-blur-md"
                  >
                    <span className="block text-[10px] text-white/75">Μέγεθος</span>
                    <span className="block truncate text-xs font-bold">
                      {POT_SIZE_LABELS[potSize]}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReturnToSummary(true);
                      goToStep(3, "prev");
                    }}
                    className="rounded-2xl border border-white/25 bg-white/15 px-3 py-2 text-left backdrop-blur-md"
                  >
                    <span className="block text-[10px] text-white/75">Υλικό</span>
                    <span className="block truncate text-xs font-bold">
                      {POT_MATERIAL_LABELS[potMaterial]}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReturnToSummary(true);
                      goToStep(4, "prev");
                    }}
                    className="rounded-2xl border border-white/25 bg-white/15 px-3 py-2 text-left backdrop-blur-md"
                  >
                    <span className="block text-[10px] text-white/75">Τρύπες</span>
                    <span className="block truncate text-xs font-bold">
                      {hasDrainage ? "Ναι, έχει τρύπες" : "Όχι, κλειστή"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReturnToSummary(true);
                      goToStep(5, "prev");
                    }}
                    className="rounded-2xl border border-white/25 bg-white/15 px-3 py-2 text-left backdrop-blur-md"
                  >
                    <span className="block text-[10px] text-white/75">Θέση</span>
                    <span className="block truncate text-xs font-bold">
                      {LOCATION_LABELS[location]}
                    </span>
                  </button>
                </div>
              </div>

              {/* Έλεγχος από σήμερα & σημειώσεις */}
              <div className="space-y-2 rounded-2xl border border-white/20 bg-white/10 p-3 backdrop-blur-md">
                <label className="flex min-h-[38px] cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checkToday}
                    onChange={(e) => setCheckToday(e.target.checked)}
                    className="h-5 w-5 rounded accent-white"
                  />
                  <span className="text-xs font-semibold text-white">
                    Να μπει στη λίστα ελέγχου από σήμερα
                  </span>
                </label>

                <textarea
                  rows={2}
                  maxLength={400}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Προαιρετικές σημειώσεις (π.χ. δίπλα στο παράθυρο)..."
                  className="w-full rounded-xl bg-white/90 px-3 py-2 text-xs text-[#13221B] placeholder:text-[#6B7D74] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              {error && (
                <div className="rounded-2xl bg-red-950/60 px-4 py-2.5 text-xs font-semibold text-white">
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={submitting || careEvalState === "loading"}
                onClick={() => void handleSavePlant()}
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-white px-6 text-base font-extrabold text-[#065F46] shadow-2xl transition active:scale-[0.98] disabled:opacity-60"
              >
                {careEvalState === "loading" ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Υπολογισμός φροντίδας...
                  </>
                ) : submitting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Αποθήκευση...
                  </>
                ) : (
                  "Αποθήκευση φυτού"
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
