"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  Check,
  ChevronRight,
  Droplets,
  Home,
  ImagePlus,
  Loader2,
  Pencil,
  Ruler,
  Sparkles,
  Sun,
  X,
  ZoomIn,
} from "lucide-react";
import { useAppContext, useLuffyScreen } from "@/components/AppContext";
import { CartoonPlantIcon, GhibliHeaderBackdrop } from "@/components/GhibliScene";
import { InAppCamera, isInAppCameraSupported } from "@/components/InAppCamera";
import { SpeciesPreviewModal } from "@/components/SpeciesPreviewModal";
import { buildFallbackAnalysis } from "@/lib/analysis-defaults";
import {
  computeBalancedCompanionCareProfile,
  formatCompanionPotName,
} from "@/lib/companion";
import { LuffyScreen } from "@/lib/luffy";
import { compressImageFile, GALLERY_IMAGE_ACCEPT } from "@/lib/image-compress";
import { MAX_ROOM_LENGTH, ROOM_SUGGESTIONS } from "@/lib/rooms";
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
  "from-[var(--hero-from)] via-[var(--hero-via)] to-[var(--hero-to)]", // 0: Φωτογραφία (ενεργό θέμα)
  "from-[#2D8A56] via-[#3FA367] to-[#5EBC7B]", // 1: Είδος (Λιβάδι)
  "from-[#D45534] via-[#E67242] to-[#F39A4A]", // 2: Μέγεθος (Πήλινη Τερακότα)
  "from-[#6D4C9E] via-[#8360B8] to-[#9B72CF]", // 3: Υλικό (Παραμυθένια Λεβάντα)
  "from-[#2680C2] via-[#3E9EDB] to-[#64BCEC]", // 4: Αποστράγγιση (Καλοκαιρινός Ουρανός)
  "from-[#D96248] via-[#E97D4F] to-[#F59F5B]", // 5: Θέση (Ζεστό Ηλιοβασίλεμα-Κοραλλί)
  "from-[var(--hero-from)] via-[var(--hero-via)] to-[var(--hero-to)]", // 6: Σύνοψη (ενεργό θέμα)
] as const;

export function PlantWrappedWizard() {
  const router = useRouter();
  const { theme, upsertPlant } = useAppContext();
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const photoPreviewRef = useRef<string | null>(null);

  const revokePhotoPreview = () => {
    if (photoPreviewRef.current) {
      URL.revokeObjectURL(photoPreviewRef.current);
      photoPreviewRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      revokePhotoPreview();
    };
  }, []);

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const [returnToSummary, setReturnToSummary] = useState(false);

  useLuffyScreen(`wizard_${step}` as LuffyScreen);

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const [analysis, setAnalysis] = useState<PlantAnalysisResult>(() =>
    buildFallbackAnalysis()
  );

  const [name, setName] = useState("Μονστέρα");
  const [speciesName, setSpeciesName] = useState("Μονστέρα");
  const [scientificName, setScientificName] = useState<string | undefined>("Monstera deliciosa");
  const [primarySpeciesCareProfile, setPrimarySpeciesCareProfile] =
    useState<PlantCareProfile | null>(null);
  const [selectedCareProfile, setSelectedCareProfile] =
    useState<PlantCareProfile | null>(null);

  const [isTwoPlants, setIsTwoPlants] = useState(false);
  const [speciesSubStep, setSpeciesSubStep] = useState<
    "confirm_two" | "plant1" | "plant2"
  >("plant1");
  const [companionSpeciesName, setCompanionSpeciesName] = useState("");
  const [companionScientificName, setCompanionScientificName] = useState<string | undefined>(
    undefined
  );
  const [companionCareProfile, setCompanionCareProfile] =
    useState<PlantCareProfile | null>(null);
  const [previewModalState, setPreviewModalState] = useState<{
    candidate: SpeciesCandidate;
    onSelect?: (candidate: SpeciesCandidate) => void;
  } | null>(null);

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
  const [room, setRoom] = useState("");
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
    if (step === 1) {
      setCustomSpeciesOpen(false);
      if (speciesSubStep === "plant2") {
        setSpeciesSubStep("plant1");
        return;
      }
      if (speciesSubStep === "plant1" && analysis.twoPlantsDetected) {
        setSpeciesSubStep("confirm_two");
        return;
      }
    }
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
    setCompanionSpeciesName("");
    setCompanionScientificName(undefined);
    setCompanionCareProfile(null);

    const detectedTwo = Boolean(result.twoPlantsDetected);
    setIsTwoPlants(detectedTwo);
    setSpeciesSubStep(detectedTwo ? "confirm_two" : "plant1");

    const primarySpecies = result.speciesCandidates[0];
    if (primarySpecies) {
      setName(primarySpecies.name);
      setSpeciesName(primarySpecies.name);
      setScientificName(
        primarySpecies.scientificName ?? primarySpecies.careProfile.scientificName
      );
      setPrimarySpeciesCareProfile(primarySpecies.careProfile);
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

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await processPhotoFile(file);
  };

  const processPhotoFile = async (file: File) => {
    skipPhotoModeRef.current = false;
    setError(null);
    setAnalyzing(true);
    try {
      let compressed: File;
      try {
        compressed = await compressImageFile(file);
      } catch (compressErr) {
        revokePhotoPreview();
        setPhotoFile(null);
        setPhotoPreview(null);
        setError(
          compressErr instanceof Error
            ? compressErr.message
            : "Η φωτογραφία δεν υποστηρίζεται. Δοκιμάστε εικόνα JPG, PNG ή WebP."
        );
        return;
      }
      revokePhotoPreview();
      const nextPreviewUrl = URL.createObjectURL(compressed);
      photoPreviewRef.current = nextPreviewUrl;
      setPhotoFile(compressed);
      setPhotoPreview(nextPreviewUrl);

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
    revokePhotoPreview();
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

  const fallbackNameRef = useRef(name);
  fallbackNameRef.current = name;

  useEffect(() => {
    if (step !== 6) return;
    const cleanSpecies = (speciesName || fallbackNameRef.current).trim();
    if (!cleanSpecies) return;
    const activeCompanion = isTwoPlants ? companionSpeciesName.trim() : "";
    const activeCompanionSci = isTwoPlants ? (companionScientificName ?? "") : "";

    const evalKey = [
      cleanSpecies,
      scientificName ?? "",
      activeCompanion,
      activeCompanionSci,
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
        ...(activeCompanion
          ? {
              companionName: activeCompanion,
              ...(activeCompanionSci ? { companionScientificName: activeCompanionSci } : {}),
            }
          : {}),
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
          if (data?.careProfile) {
            setSelectedCareProfile((prev) => prev ?? data.careProfile!);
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
  }, [
    step,
    speciesName,
    scientificName,
    isTwoPlants,
    companionSpeciesName,
    companionScientificName,
    potSize,
    potMaterial,
    hasDrainage,
    location,
  ]);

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
      formData.append("room", room.trim());
      formData.append("notes", notes.trim());
      formData.append("check_today", String(checkToday));
      const baseProfile =
        isTwoPlants && companionSpeciesName.trim()
          ? selectedCareProfile?.companionPlant?.name
            ? selectedCareProfile
            : computeBalancedCompanionCareProfile({
                primaryName: speciesName.trim() || trimmedName,
                primaryScientificName: scientificName,
                primaryCareProfile: primarySpeciesCareProfile,
                companionName: companionSpeciesName.trim(),
                companionScientificName,
                companionCareProfile,
                potSize,
              })
          : selectedCareProfile;

      const profileToSave = baseProfile
        ? {
            ...baseProfile,
            recognizedSpecies:
              baseProfile.recognizedSpecies || speciesName.trim() || trimmedName,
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

      upsertPlant(data.plant);
      router.push(`/plants/${data.plant.id}`);
    } catch {
      setError("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά.");
      setSubmitting(false);
    }
  };

  const primarySpecies = analysis.speciesCandidates[0];
  const secondarySpecies = analysis.speciesCandidates.slice(1, 4);

  const rawPlant2Pool =
    analysis.secondarySpeciesCandidates && analysis.secondarySpeciesCandidates.length > 0
      ? analysis.secondarySpeciesCandidates
      : analysis.speciesCandidates.filter(
          (c) =>
            c.name.toLocaleLowerCase("el-GR") !==
            speciesName.trim().toLocaleLowerCase("el-GR")
        );
  const plant2Pool =
    rawPlant2Pool.length > 0 ? rawPlant2Pool : analysis.speciesCandidates;
  const primaryPlant2 = plant2Pool[0];
  const secondaryPlant2 = plant2Pool.slice(1, 4);

  const selectFirstPlant = (
    chosenName: string,
    chosenSci: string | undefined,
    chosenProfile: PlantCareProfile | null
  ) => {
    setSpeciesName(chosenName);
    setScientificName(chosenSci);
    setPrimarySpeciesCareProfile(chosenProfile);
    setCustomSpeciesOpen(false);
    setCustomSpeciesInput("");

    if (isTwoPlants) {
      if (companionSpeciesName.trim()) {
        setName(formatCompanionPotName(chosenName, companionSpeciesName));
      } else {
        setName(chosenName);
      }
      setSpeciesSubStep("plant2");
      return;
    }

    setCompanionSpeciesName("");
    setCompanionScientificName(undefined);
    setCompanionCareProfile(null);
    setName(chosenName);
    setSelectedCareProfile(chosenProfile);
    evaluatedKeyRef.current = null;
    advanceAfterSelection(2);
  };

  const selectSecondPlant = (
    compName: string,
    compSci: string | undefined,
    compProfile: PlantCareProfile | null
  ) => {
    setCompanionSpeciesName(compName);
    setCompanionScientificName(compSci);
    setCompanionCareProfile(compProfile);
    setCustomSpeciesOpen(false);
    setCustomSpeciesInput("");

    const firstLabel = speciesName.trim() || name.trim() || "Φυτό 1";
    setName(formatCompanionPotName(firstLabel, compName));

    const balanced = computeBalancedCompanionCareProfile({
      primaryName: firstLabel,
      primaryScientificName: scientificName,
      primaryCareProfile: primarySpeciesCareProfile,
      companionName: compName,
      companionScientificName: compSci,
      companionCareProfile: compProfile,
      potSize,
    });
    setSelectedCareProfile(balanced);
    evaluatedKeyRef.current = null;
    advanceAfterSelection(2);
  };

  const switchToSinglePlant = () => {
    setIsTwoPlants(false);
    setCompanionSpeciesName("");
    setCompanionScientificName(undefined);
    setCompanionCareProfile(null);
    setCustomSpeciesOpen(false);
    if (speciesSubStep === "plant2") {
      const fallbackFirst = speciesName.trim() || name.trim() || "Μονστέρα";
      setName(fallbackFirst);
      setSelectedCareProfile(primarySpeciesCareProfile);
      evaluatedKeyRef.current = null;
      advanceAfterSelection(2);
    } else {
      setSpeciesSubStep("plant1");
    }
  };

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
        <div className="relative shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt={candidate.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() =>
              setFailedPreviewUrls((prev) => ({ ...prev, [url]: true }))
            }
            className={`${sizeClass} object-cover ${
              variant === "primary"
                ? "rounded-2xl border-2 border-[#D7C69C] bg-[#E2F5E4]"
                : "rounded-xl border-2 border-white/40 bg-white/20"
            }`}
          />
          <span
            aria-hidden="true"
            className="absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-full border border-white/80 bg-black/65 text-white shadow-xs"
          >
            <ZoomIn className="h-3 w-3" />
          </span>
        </div>
      );
    }

    return (
      <div
        className={`${sizeClass} flex shrink-0 items-center justify-center ${
          variant === "primary"
            ? "rounded-2xl border-2 border-[#D7C69C] bg-[#E2F5E4]"
            : "rounded-xl border-2 border-white/40 bg-white/20"
        }`}
      >
        <CartoonPlantIcon className={variant === "primary" ? "h-12 w-12" : "h-8 w-8"} />
      </div>
    );
  };

  const animationClass =
    direction === "next" ? "animate-wrapped-next" : "animate-wrapped-prev";

  const primaryHeroCardClass =
    "w-full rounded-3xl border-2 border-black/25 bg-[#FFFDF6] p-5 text-left text-[#1F3322] shadow-[0_6px_0_rgba(0,0,0,0.22)] transition active:translate-y-0.5";
  const secondaryGlassCardClass =
    "flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-white/40 bg-white/20 px-4 py-3 text-left transition active:scale-[0.98]";

  return (
    <div
      className={`relative flex min-h-dvh flex-col overflow-hidden bg-gradient-to-br ${STEP_GRADIENTS[step]} px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-white transition-all duration-500`}
    >
      {(step === 0 || step === 6) && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-56 opacity-75">
          <GhibliHeaderBackdrop theme={theme} />
        </div>
      )}

      {/* Μπάρα προόδου τύπου stories / Studio Ghibli */}
      <div className="relative z-10 grid grid-cols-7 gap-1.5" aria-label="Πρόοδος προσθήκης φυτού">
        {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
          <div
            key={idx}
            className={`h-2 rounded-full border transition-all duration-300 ${
              idx <= step
                ? "border-black/20 bg-white shadow-xs"
                : "border-white/25 bg-white/30"
            }`}
          />
        ))}
      </div>

      {/* Επάνω γραμμή πλοήγησης */}
      <div className="relative z-10 mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {step > 0 ? (
            <button
              type="button"
              onClick={handleBack}
              aria-label="Πίσω στο προηγούμενο βήμα"
              className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/40 bg-white/25 text-white transition active:scale-95"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          ) : (
            <div className="flex h-10 items-center gap-1.5 rounded-full border-2 border-white/40 bg-white/25 px-3 text-xs font-extrabold">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Νέο φυτό</span>
            </div>
          )}

          {step > 0 && (
            <div className="flex items-center gap-2 rounded-full border-2 border-white/40 bg-white/25 py-1 pl-1.5 pr-3">
              {photoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={photoPreview}
                  alt="Προεπισκόπηση"
                  className="h-7 w-7 rounded-full object-cover ring-2 ring-white/70"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white/25">
                  <CartoonPlantIcon className="h-5 w-5" />
                </div>
              )}
              <span className="text-xs font-extrabold text-white">
                Βήμα {step} από 6
              </span>
            </div>
          )}
        </div>

        <Link
          href="/"
          aria-label="Κλείσιμο"
          className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/40 bg-white/25 text-white transition active:scale-95"
        >
          <X className="h-5 w-5" />
        </Link>
      </div>

      {/* Κύριο περιεχόμενο κάρτας */}
      <div key={step} className={`relative z-10 mt-5 flex flex-1 flex-col justify-between ${animationClass}`}>
        {step === 0 && (
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/90">
                Έξυπνη αναγνώριση
              </p>
              <h1 className="font-display mt-1.5 text-3xl font-extrabold leading-tight tracking-tight">
                Φωτογράφισε το φυτό μαζί με τη γλάστρα του
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-white/95">
                Θα αναγνωρίσουμε αυτόματα το είδος, το μέγεθος, το υλικό και τις ανάγκες
                ποτίσματος, σε μία κάρτα τη φορά.
              </p>
            </div>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoSelected}
              className="hidden"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept={GALLERY_IMAGE_ACCEPT}
              onChange={handlePhotoSelected}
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

            <div className="my-6">
              {analyzing && photoPreview ? (
                <div className="relative overflow-hidden rounded-3xl border-2 border-white/60 bg-black/25 shadow-2xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photoPreview}
                    alt="Ανάλυση φυτού"
                    className="h-72 w-full object-cover opacity-85"
                  />
                  <div className="animate-scan-beam pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-transparent via-[#FFF2A6]/55 to-transparent" />
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 px-6 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-white/50 bg-white/25">
                      <Loader2 className="h-8 w-8 animate-spin text-white" />
                    </div>
                    <p className="font-display mt-3 text-lg font-extrabold">
                      Αναγνωρίζουμε το φυτό και τη γλάστρα του...
                    </p>
                    <p className="mt-1 text-xs font-medium text-white/90">
                      Ετοιμάζουμε τις εξατομικευμένες κάρτες φροντίδας
                    </p>
                  </div>
                </div>
              ) : analyzing ? (
                <div className="flex min-h-[240px] w-full flex-col items-center justify-center gap-3 rounded-3xl border-2 border-white/55 bg-black/25 px-6 py-8 text-center shadow-[0_6px_0_rgba(0,0,0,0.18)]">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-white/50 bg-white/25">
                    <Loader2 className="h-8 w-8 animate-spin text-white" />
                  </div>
                  <p className="font-display text-lg font-extrabold">
                    Προετοιμασία φωτογραφίας...
                  </p>
                  <p className="max-w-[260px] text-xs font-medium leading-relaxed text-white/90">
                    Προσαρμόζουμε τη φωτογραφία για γρήγορη αναγνώριση
                  </p>
                </div>
              ) : (
                <div className="rounded-3xl border-2 border-dashed border-white/75 bg-white/20 p-4 shadow-[0_6px_0_rgba(0,0,0,0.18)]">
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={analyzing}
                      onClick={openCamera}
                      className="flex min-h-[168px] flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-black/25 bg-[#FFFDF6] px-3 py-5 text-center text-[#1F3322] shadow-[0_5px_0_rgba(0,0,0,0.2)] transition active:translate-y-0.5"
                    >
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-black/15 bg-[#E2F5E4] text-[#1F5E38]">
                        <Camera className="h-7 w-7" />
                      </div>
                      <span className="font-display text-lg font-extrabold">
                        Κάμερα
                      </span>
                      <span className="text-[11px] font-semibold text-[#48614B]">
                        Νέα λήψη
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={analyzing}
                      onClick={() => galleryInputRef.current?.click()}
                      className="flex min-h-[168px] flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-white/55 bg-white/20 px-3 py-5 text-center text-white shadow-[0_5px_0_rgba(0,0,0,0.14)] transition active:translate-y-0.5"
                    >
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-white/45 bg-white/25 text-white">
                        <ImagePlus className="h-7 w-7" />
                      </div>
                      <span className="font-display text-lg font-extrabold">
                        Από συλλογή
                      </span>
                      <span className="text-[11px] font-semibold text-white/90">
                        Έτοιμη εικόνα
                      </span>
                    </button>
                  </div>
                  <p className="mt-3.5 text-center text-xs font-medium leading-relaxed text-white/95">
                    Συμπεριλάβετε και τη γλάστρα στο κάδρο για καλύτερη εκτίμηση
                  </p>
                </div>
              )}
            </div>

            {error && (
              <p className="mb-3 rounded-2xl border border-red-200/70 bg-red-950/60 px-3.5 py-2.5 text-center text-xs font-bold text-[#FFD9D4]">
                {error}
              </p>
            )}

            <button
              type="button"
              disabled={analyzing}
              onClick={handleSkipPhoto}
              className="flex min-h-[48px] w-full items-center justify-center rounded-2xl border-2 border-white/40 bg-white/20 px-4 text-sm font-bold text-white transition active:scale-[0.98] disabled:opacity-50"
            >
              Συνέχεια χωρίς φωτογραφία
            </button>
          </div>
        )}

        {step === 1 && primarySpecies && speciesSubStep === "confirm_two" && (
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/90">
                Συγκατοίκηση στη γλάστρα
              </p>
              <h1 className="font-display mt-1 text-3xl font-extrabold leading-tight">
                Εντοπίσαμε 2 φυτά στην ίδια γλάστρα — ισχύει;
              </h1>
              {analysis.twoPlantsReason && (
                <p className="mt-2 text-sm font-medium leading-relaxed text-white/95">
                  {analysis.twoPlantsReason}
                </p>
              )}

              {/* Γρήγορη προεπισκόπηση των 2 εντοπισμένων ειδών με δυνατότητα μεγέθυνσης */}
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {[
                  { label: "1ο φυτό", candidate: primarySpecies },
                  {
                    label: "2ο φυτό",
                    candidate: analysis.secondarySpeciesCandidates?.[0] ?? secondarySpecies[0],
                  },
                ]
                  .filter((item): item is { label: string; candidate: SpeciesCandidate } =>
                    Boolean(item.candidate)
                  )
                  .map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() =>
                        setPreviewModalState({ candidate: item.candidate })
                      }
                      className="flex flex-col items-center gap-2 rounded-2xl border-2 border-white/45 bg-white/20 p-3 text-center transition active:scale-[0.98]"
                    >
                      {renderSpeciesThumb(item.candidate, "h-16 w-16", "secondary")}
                      <div className="min-w-0 w-full">
                        <span className="block text-[10px] font-extrabold uppercase tracking-wider text-white/85">
                          {item.label}
                        </span>
                        <span className="font-display block truncate text-sm font-extrabold text-white">
                          {item.candidate.name}
                        </span>
                      </div>
                    </button>
                  ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsTwoPlants(true);
                  setSpeciesSubStep("plant1");
                }}
                className={`mt-5 ${primaryHeroCardClass}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#1C5A37] bg-[#349B5F] px-3 py-1 text-[11px] font-extrabold text-white">
                    <Sparkles className="h-3 w-3" />
                    Βέλτιστη κοινή φροντίδα
                  </span>
                  <ChevronRight className="h-5 w-5 text-[#2D8A56]" />
                </div>
                <p className="font-display mt-3 text-xl font-extrabold">
                  Ναι, είναι 2 φυτά μαζί
                </p>
                <p className="mt-1 text-xs font-medium text-[#48614B]">
                  Θα επιβεβαιώσουμε και τα 2 είδη και θα υπολογίσουμε ισορροπημένο πότισμα
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsTwoPlants(false);
                  setCompanionSpeciesName("");
                  setCompanionScientificName(undefined);
                  setCompanionCareProfile(null);
                  setSpeciesSubStep("plant1");
                }}
                className={`mt-3.5 min-h-[68px] py-3.5 ${secondaryGlassCardClass}`}
              >
                <div>
                  <p className="font-display text-base font-extrabold text-white">
                    Όχι, είναι 1 φυτό
                  </p>
                  <p className="text-xs font-medium text-white/90">
                    Συνέχεια με κανονική επιλογή ενός είδους
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-white" />
              </button>
            </div>
            <div />
          </div>
        )}

        {step === 1 && primarySpecies && speciesSubStep === "plant1" && (
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/90">
                {isTwoPlants ? "1ο φυτό στη γλάστρα" : "Είδος φυτού"}
              </p>
              <h1 className="font-display mt-1 text-3xl font-extrabold leading-tight">
                {isTwoPlants ? "Ποιο είναι το 1ο φυτό;" : "Τι φυτό είναι;"}
              </h1>

              {analysis.notice && (
                <div className="mt-3 rounded-2xl border-2 border-white/35 bg-white/20 px-3.5 py-2.5 text-xs font-semibold text-white">
                  {analysis.notice}
                </div>
              )}

              {/* Κύρια πρόταση (πατώντας τη φωτογραφία ανοίγει μεγέθυνση) */}
              <div className={`mt-4 flex items-center gap-3.5 p-4 ${primaryHeroCardClass}`}>
                <button
                  type="button"
                  aria-label={`Μεγέθυνση εικόνας: ${primarySpecies.name}`}
                  onClick={() =>
                    setPreviewModalState({
                      candidate: primarySpecies,
                      onSelect: (c) =>
                        selectFirstPlant(
                          c.name,
                          c.scientificName ?? c.careProfile.scientificName,
                          c.careProfile
                        ),
                    })
                  }
                  className="shrink-0 rounded-2xl transition active:scale-95"
                >
                  {renderSpeciesThumb(primarySpecies, "h-20 w-20", "primary")}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    selectFirstPlant(
                      primarySpecies.name,
                      primarySpecies.scientificName ??
                        primarySpecies.careProfile.scientificName,
                      primarySpecies.careProfile
                    )
                  }
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#1C5A37] bg-[#349B5F] px-3 py-1 text-[11px] font-extrabold text-white">
                      <Sparkles className="h-3 w-3" />
                      Κύρια πρόταση
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-[#2D8A56]" />
                  </div>
                  <p className="font-display mt-2 truncate text-xl font-extrabold">
                    {primarySpecies.name}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs font-medium text-[#48614B]">
                    {primarySpecies.subtitle}
                  </p>
                </button>
              </div>

              {/* 2–3 εναλλακτικές προτάσεις */}
              <div className="mt-3.5 space-y-2.5">
                <p className="text-xs font-bold text-white/90">
                  Ή μήπως είναι ένα από τα παρακάτω; (πατήστε τη φωτογραφία για μεγέθυνση)
                </p>
                {secondarySpecies.map((candidate) => (
                  <div
                    key={candidate.name}
                    className={`min-h-[68px] ${secondaryGlassCardClass}`}
                  >
                    <button
                      type="button"
                      aria-label={`Μεγέθυνση εικόνας: ${candidate.name}`}
                      onClick={() =>
                        setPreviewModalState({
                          candidate,
                          onSelect: (c) =>
                            selectFirstPlant(
                              c.name,
                              c.scientificName ?? c.careProfile.scientificName,
                              c.careProfile
                            ),
                        })
                      }
                      className="shrink-0 rounded-xl transition active:scale-95"
                    >
                      {renderSpeciesThumb(candidate, "h-14 w-14", "secondary")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        selectFirstPlant(
                          candidate.name,
                          candidate.scientificName ?? candidate.careProfile.scientificName,
                          candidate.careProfile
                        )
                      }
                      className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-display truncate text-base font-extrabold text-white">
                          {candidate.name}
                        </p>
                        <p className="truncate text-xs font-medium text-white/90">
                          {candidate.subtitle}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-white" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Διακριτική επιλογή Άλλο + δήλωση 2ου φυτού */}
            <div className="mt-4 space-y-2">
              {!customSpeciesOpen ? (
                <button
                  type="button"
                  onClick={() => {
                    setCustomSpeciesInput(speciesName || name);
                    setCustomSpeciesOpen(true);
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-2xl border-2 border-white/35 bg-white/20 px-4 text-xs font-bold text-white"
                >
                  Άλλο — γράψτε το είδος χειροκίνητα
                </button>
              ) : (
                <div className="space-y-2.5 rounded-2xl border-2 border-white/40 bg-white/25 p-3">
                  <input
                    type="text"
                    maxLength={80}
                    value={customSpeciesInput}
                    onChange={(e) => setCustomSpeciesInput(e.target.value)}
                    placeholder="π.χ. Φίκος Λυράτα, Γαρδένια..."
                    className="min-h-[46px] w-full rounded-xl border-2 border-black/20 bg-[#FFFDF6] px-3.5 text-sm font-bold text-[#1F3322] placeholder:text-[#48614B]/70 focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCustomSpeciesOpen(false)}
                      className="min-h-[42px] rounded-xl border border-white/30 bg-white/20 px-3 text-xs font-bold text-white"
                    >
                      Ακύρωση
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = customSpeciesInput.trim();
                        if (!trimmed) return;
                        selectFirstPlant(trimmed, undefined, null);
                      }}
                      className="min-h-[42px] flex-1 rounded-xl border-2 border-black/20 bg-[#FFFDF6] px-4 text-sm font-extrabold text-[#1F3322]"
                    >
                      Συνέχεια
                    </button>
                  </div>
                </div>
              )}

              {!isTwoPlants ? (
                <button
                  type="button"
                  onClick={() => setIsTwoPlants(true)}
                  className="flex min-h-[42px] w-full items-center justify-center rounded-2xl border border-white/35 bg-black/15 px-4 text-xs font-bold text-white/95"
                >
                  Έχει και 2ο φυτό στην ίδια γλάστρα;
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIsTwoPlants(false);
                    setCompanionSpeciesName("");
                    setCompanionScientificName(undefined);
                    setCompanionCareProfile(null);
                    if (speciesName.trim()) {
                      setName(speciesName.trim());
                    }
                    if (primarySpeciesCareProfile) {
                      const cleanProfile = { ...primarySpeciesCareProfile };
                      delete cleanProfile.companionPlant;
                      delete cleanProfile.companionCompatibility;
                      delete cleanProfile.companionAdvice;
                      setSelectedCareProfile(cleanProfile);
                    } else if (selectedCareProfile) {
                      const cleanProfile = { ...selectedCareProfile };
                      delete cleanProfile.companionPlant;
                      delete cleanProfile.companionCompatibility;
                      delete cleanProfile.companionAdvice;
                      setSelectedCareProfile(cleanProfile);
                    }
                    evaluatedKeyRef.current = null;
                  }}
                  className="flex min-h-[40px] w-full items-center justify-center rounded-2xl border border-white/35 bg-black/20 px-4 text-xs font-bold text-white"
                >
                  Επιλογή 2 φυτών μαζί · Αλλαγή σε 1 φυτό
                </button>
              )}
            </div>
          </div>
        )}

        {step === 1 && primaryPlant2 && speciesSubStep === "plant2" && (
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/90">
                2ο φυτό στην ίδια γλάστρα
              </p>
              <h1 className="font-display mt-1 text-3xl font-extrabold leading-tight">
                Ποιο είναι το 2ο φυτό;
              </h1>
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/20 px-3 py-1 text-xs font-bold text-white">
                <Check className="h-3.5 w-3.5" />
                <span>1ο φυτό: {speciesName}</span>
              </div>

              {/* Κύρια πρόταση 2ου φυτού */}
              <div className={`mt-4 flex items-center gap-3.5 p-4 ${primaryHeroCardClass}`}>
                <button
                  type="button"
                  aria-label={`Μεγέθυνση εικόνας: ${primaryPlant2.name}`}
                  onClick={() =>
                    setPreviewModalState({
                      candidate: primaryPlant2,
                      onSelect: (c) =>
                        selectSecondPlant(
                          c.name,
                          c.scientificName ?? c.careProfile.scientificName,
                          c.careProfile
                        ),
                    })
                  }
                  className="shrink-0 rounded-2xl transition active:scale-95"
                >
                  {renderSpeciesThumb(primaryPlant2, "h-20 w-20", "primary")}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    selectSecondPlant(
                      primaryPlant2.name,
                      primaryPlant2.scientificName ??
                        primaryPlant2.careProfile.scientificName,
                      primaryPlant2.careProfile
                    )
                  }
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#1C5A37] bg-[#349B5F] px-3 py-1 text-[11px] font-extrabold text-white">
                      <Sparkles className="h-3 w-3" />
                      Κύρια πρόταση (2ο)
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-[#2D8A56]" />
                  </div>
                  <p className="font-display mt-2 truncate text-xl font-extrabold">
                    {primaryPlant2.name}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs font-medium text-[#48614B]">
                    {primaryPlant2.subtitle}
                  </p>
                </button>
              </div>

              {secondaryPlant2.length > 0 && (
                <div className="mt-3.5 space-y-2.5">
                  <p className="text-xs font-bold text-white/90">
                    Άλλες προτάσεις (πατήστε τη φωτογραφία για μεγέθυνση):
                  </p>
                  {secondaryPlant2.map((candidate) => (
                    <div
                      key={candidate.name}
                      className={`min-h-[68px] ${secondaryGlassCardClass}`}
                    >
                      <button
                        type="button"
                        aria-label={`Μεγέθυνση εικόνας: ${candidate.name}`}
                        onClick={() =>
                          setPreviewModalState({
                            candidate,
                            onSelect: (c) =>
                              selectSecondPlant(
                                c.name,
                                c.scientificName ?? c.careProfile.scientificName,
                                c.careProfile
                              ),
                          })
                        }
                        className="shrink-0 rounded-xl transition active:scale-95"
                      >
                        {renderSpeciesThumb(candidate, "h-14 w-14", "secondary")}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          selectSecondPlant(
                            candidate.name,
                            candidate.scientificName ?? candidate.careProfile.scientificName,
                            candidate.careProfile
                          )
                        }
                        className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-display truncate text-base font-extrabold text-white">
                            {candidate.name}
                          </p>
                          <p className="truncate text-xs font-medium text-white/90">
                            {candidate.subtitle}
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-white" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 space-y-2">
              {!customSpeciesOpen ? (
                <button
                  type="button"
                  onClick={() => {
                    setCustomSpeciesInput(companionSpeciesName);
                    setCustomSpeciesOpen(true);
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-2xl border-2 border-white/35 bg-white/20 px-4 text-xs font-bold text-white"
                >
                  Άλλο — γράψτε το 2ο είδος χειροκίνητα
                </button>
              ) : (
                <div className="space-y-2.5 rounded-2xl border-2 border-white/40 bg-white/25 p-3">
                  <input
                    type="text"
                    maxLength={80}
                    value={customSpeciesInput}
                    onChange={(e) => setCustomSpeciesInput(e.target.value)}
                    placeholder="π.χ. Σπαθίφυλλο, Πόθος, Κάκτος..."
                    className="min-h-[46px] w-full rounded-xl border-2 border-black/20 bg-[#FFFDF6] px-3.5 text-sm font-bold text-[#1F3322] placeholder:text-[#48614B]/70 focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCustomSpeciesOpen(false)}
                      className="min-h-[42px] rounded-xl border border-white/30 bg-white/20 px-3 text-xs font-bold text-white"
                    >
                      Ακύρωση
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = customSpeciesInput.trim();
                        if (!trimmed) return;
                        selectSecondPlant(trimmed, undefined, null);
                      }}
                      className="min-h-[42px] flex-1 rounded-xl border-2 border-black/20 bg-[#FFFDF6] px-4 text-sm font-extrabold text-[#1F3322]"
                    >
                      Συνέχεια
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={switchToSinglePlant}
                className="flex min-h-[40px] w-full items-center justify-center rounded-2xl border border-white/35 bg-black/20 px-4 text-xs font-bold text-white"
              >
                Τελικά είναι μόνο 1 φυτό
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/90">
                Μέγεθος γλάστρας
              </p>
              <h1 className="font-display mt-1 text-3xl font-extrabold leading-tight">
                Πόσο μεγάλη είναι η γλάστρα;
              </h1>
              {analysis.potSizeReason && (
                <p className="mt-1.5 text-xs font-medium text-white/95">
                  {analysis.potSizeReason}
                </p>
              )}

              {/* Κύρια πρόταση */}
              <button
                type="button"
                onClick={() => {
                  setPotSize(primaryPotSize);
                  advanceAfterSelection(3);
                }}
                className={`mt-4 ${primaryHeroCardClass}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#8C311A] bg-[#DF643B] px-3 py-1 text-[11px] font-extrabold text-white">
                    <Sparkles className="h-3 w-3" />
                    Πρόταση εφαρμογής
                  </span>
                  <ChevronRight className="h-5 w-5 text-[#D45534]" />
                </div>
                <p className="font-display mt-3 text-2xl font-extrabold">
                  {potSizeOptionMap[primaryPotSize].label}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#48614B]">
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
                      className={`min-h-[58px] ${secondaryGlassCardClass}`}
                    >
                      <div>
                        <span className="font-display text-base font-extrabold">
                          {opt.label}
                        </span>
                        <span className="ml-2 text-xs font-semibold text-white/90">
                          ({opt.diameter})
                        </span>
                      </div>
                      <ChevronRight className="h-4 w-4 text-white" />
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
                className="mt-4 flex min-h-[42px] w-full items-center justify-center rounded-2xl border-2 border-white/35 bg-white/20 px-4 text-xs font-bold text-white"
              >
                Ή επιλέξτε: {fifthPotSizeOpt.fullLabel}
              </button>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/90">
                Υλικό γλάστρας
              </p>
              <h1 className="font-display mt-1 text-3xl font-extrabold leading-tight">
                Από τι υλικό είναι;
              </h1>
              {analysis.potMaterialReason && (
                <p className="mt-1.5 text-xs font-medium text-white/95">
                  {analysis.potMaterialReason}
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  setPotMaterial(primaryMaterial);
                  advanceAfterSelection(4);
                }}
                className={`mt-5 ${primaryHeroCardClass}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#4E317A] bg-[#7A54B5] px-3 py-1 text-[11px] font-extrabold text-white">
                    <Sparkles className="h-3 w-3" />
                    Κύρια πρόταση
                  </span>
                  <ChevronRight className="h-5 w-5 text-[#6D4C9E]" />
                </div>
                <p className="font-display mt-3 text-2xl font-extrabold">
                  {materialOptionMap[primaryMaterial].label}
                </p>
                <p className="mt-1 text-sm font-medium text-[#48614B]">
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
                      className={`min-h-[64px] ${secondaryGlassCardClass}`}
                    >
                      <div>
                        <p className="font-display text-base font-extrabold">{opt.label}</p>
                        <p className="text-xs font-medium text-white/90">{opt.hint}</p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-white" />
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
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/90">
                Αποστράγγιση
              </p>
              <h1 className="font-display mt-1 text-3xl font-extrabold leading-tight">
                Έχει τρύπες στον πάτο;
              </h1>
              {analysis.drainageReason && (
                <p className="mt-1.5 text-xs font-medium text-white/95">
                  {analysis.drainageReason}
                </p>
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
                        ? `mt-5 ${primaryHeroCardClass}`
                        : `mt-3.5 min-h-[76px] py-4 ${secondaryGlassCardClass}`
                    }
                  >
                    <div>
                      {isPrimary && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#195887] bg-[#2D8ED0] px-3 py-1 text-[11px] font-extrabold text-white">
                          <Sparkles className="h-3 w-3" />
                          Πρόταση εφαρμογής
                        </span>
                      )}
                      <p
                        className={
                          isPrimary
                            ? "font-display mt-3 text-2xl font-extrabold"
                            : "font-display text-lg font-extrabold text-white"
                        }
                      >
                        {title}
                      </p>
                      <p
                        className={
                          isPrimary
                            ? "mt-1 text-sm font-medium text-[#48614B]"
                            : "mt-0.5 text-xs font-medium text-white/90"
                        }
                      >
                        {desc}
                      </p>
                    </div>
                    <ChevronRight
                      className={
                        isPrimary ? "hidden" : "h-5 w-5 shrink-0 text-white"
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
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/90">
                Θέση φυτού
              </p>
              <h1 className="font-display mt-1 text-3xl font-extrabold leading-tight">
                Πού βρίσκεται το φυτό;
              </h1>
              {analysis.locationReason && (
                <p className="mt-1.5 text-xs font-medium text-white/95">
                  {analysis.locationReason}
                </p>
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
                        ? `mt-5 ${primaryHeroCardClass}`
                        : `mt-3.5 min-h-[76px] py-4 ${secondaryGlassCardClass}`
                    }
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 ${
                          isPrimary
                            ? "border-[#8C311A] bg-[#DF643B] text-white"
                            : "border-white/40 bg-white/20 text-white"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        {isPrimary && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFE4D4] px-2.5 py-0.5 text-[11px] font-extrabold text-[#993014]">
                            <Sparkles className="h-3 w-3" />
                            Πρόταση εφαρμογής
                          </span>
                        )}
                        <p
                          className={
                            isPrimary
                              ? "font-display mt-1.5 text-2xl font-extrabold"
                              : "font-display text-lg font-extrabold text-white"
                          }
                        >
                          {opt.label}
                        </p>
                        <p
                          className={
                            isPrimary
                              ? "mt-0.5 text-sm font-medium text-[#48614B]"
                              : "mt-0.5 text-xs font-medium text-white/90"
                          }
                        >
                          {opt.hint}
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      className={
                        isPrimary ? "hidden" : "h-5 w-5 shrink-0 text-white"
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
              <div className="flex items-center gap-3.5 rounded-3xl border-2 border-white/40 bg-white/20 p-3.5">
                {photoPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photoPreview}
                    alt={name}
                    className="h-18 w-18 shrink-0 rounded-2xl border-2 border-white/60 object-cover"
                  />
                ) : (
                  <div className="flex h-18 w-18 shrink-0 items-center justify-center rounded-2xl border-2 border-white/50 bg-white/25">
                    <CartoonPlantIcon className="h-11 w-11" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-white/90">
                      Έτοιμο για αποθήκευση
                    </p>
                    {isTwoPlants && companionSpeciesName && (
                      <span className="rounded-full border border-white/45 bg-white/25 px-2 py-0.5 text-[10px] font-extrabold text-white">
                        2 φυτά μαζί
                      </span>
                    )}
                  </div>
                  {editingTitle ? (
                    <div className="mt-1 flex items-center gap-1.5">
                      <input
                        type="text"
                        maxLength={80}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="min-h-[38px] w-full rounded-xl border-2 border-black/20 bg-[#FFFDF6] px-3 text-sm font-bold text-[#1F3322] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setEditingTitle(false)}
                        aria-label="Ολοκλήρωση ονόματος"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-black/20 bg-[#FFFDF6] text-[#1F3322]"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="mt-0.5 flex items-center gap-2">
                      <h1 className="font-display truncate text-2xl font-extrabold">{name}</h1>
                      <button
                        type="button"
                        onClick={() => setEditingTitle(true)}
                        aria-label="Προαιρετική μετονομασία"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/40 bg-white/25 text-white"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                  <p className="text-[11px] font-medium text-white/90">
                    Προαιρετική μετονομασία με το μολύβι
                  </p>
                </div>
              </div>

              {/* Ζωντανό πρόγραμμα ποτίσματος */}
              <div className="space-y-2.5 rounded-3xl border-2 border-black/25 bg-[#FFFDF6] p-4 text-[#1F3322] shadow-[0_6px_0_rgba(0,0,0,0.22)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display inline-flex items-center gap-1.5 text-sm font-extrabold text-[var(--ink-primary)]">
                    <Sparkles className="h-4 w-4 text-[var(--btn-primary-bg)]" />
                    Πρόγραμμα ποτίσματος ({livePlan.seasonLabel})
                  </span>
                  <span className="rounded-full border border-[var(--btn-primary-border)] bg-[var(--btn-primary-bg)] px-2.5 py-0.5 text-xs font-extrabold text-white">
                    Κάθε {livePlan.frequencyDays}{" "}
                    {livePlan.frequencyDays === 1 ? "ημέρα" : "ημέρες"}
                  </span>
                </div>

                {careEvalState === "loading" && (
                  <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-tinted)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--btn-primary-bg)]" />
                    <span>Εξατομικευμένος υπολογισμός φροντίδας...</span>
                  </div>
                )}

                {careEvalState === "done" && (
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--btn-primary-border)]/35 bg-[var(--surface-tinted)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--ink-primary)]">
                    <Sparkles className="h-3 w-3 text-[var(--btn-primary-bg)]" />
                    <span>Εξατομικευμένη αξιολόγηση</span>
                  </div>
                )}

                <div
                  className={`space-y-2 text-sm transition-opacity ${
                    careEvalState === "loading" ? "opacity-60" : "opacity-100"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <Ruler className="mt-0.5 h-4 w-4 shrink-0 text-[var(--btn-primary-bg)]" />
                    <span>
                      <strong>Βάθος ελέγχου:</strong> {livePlan.checkDepthLabel}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Droplets className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-water)]" />
                    <span>
                      <strong>Ποσότητα:</strong> {livePlan.waterDisplay}
                    </span>
                  </div>
                </div>

                {livePlan.drainageTip && (
                  <p className="rounded-2xl border border-[var(--accent-warm)]/35 bg-[var(--accent-warm-soft)] px-3 py-2 text-xs font-bold text-[var(--accent-warm-text)]">
                    {livePlan.drainageTip}
                  </p>
                )}

                {livePlan.isCompanionPot && livePlan.companionAdvice && (
                  <div
                    className={`flex items-start gap-2 rounded-2xl border px-3 py-2 text-xs font-bold ${
                      livePlan.companionCompatibility === "incompatible"
                        ? "border-red-500/45 bg-red-50 text-red-900"
                        : livePlan.companionCompatibility === "caution"
                          ? "border-amber-500/45 bg-amber-50 text-amber-950"
                          : "border-[var(--btn-primary-border)]/35 bg-[var(--surface-tinted)] text-[var(--ink-primary)]"
                    }`}
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{livePlan.companionAdvice}</span>
                  </div>
                )}

                {livePlan.careTip && (
                  <p className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink-primary)]">
                    {livePlan.careTip}
                  </p>
                )}
              </div>

              {/* Γρήγορη διόρθωση επιλογών με 1 πάτημα */}
              <div>
                <p className="mb-1.5 text-[11px] font-bold text-white/90">
                  Πατήστε οποιοδήποτε στοιχείο για αλλαγή:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReturnToSummary(true);
                      setSpeciesSubStep("plant1");
                      goToStep(1, "prev");
                    }}
                    className="col-span-2 rounded-2xl border-2 border-white/35 bg-white/20 px-3 py-2 text-left"
                  >
                    <span className="block text-[10px] font-medium text-white/85">
                      {isTwoPlants && companionSpeciesName
                        ? "Σύνθεση (2 φυτά στην ίδια γλάστρα)"
                        : "Είδος φυτού"}
                    </span>
                    <span className="block truncate text-xs font-extrabold">
                      {isTwoPlants && companionSpeciesName
                        ? `${speciesName} & ${companionSpeciesName}`
                        : speciesName || name}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReturnToSummary(true);
                      goToStep(2, "prev");
                    }}
                    className="rounded-2xl border-2 border-white/35 bg-white/20 px-3 py-2 text-left"
                  >
                    <span className="block text-[10px] font-medium text-white/85">Μέγεθος</span>
                    <span className="block truncate text-xs font-extrabold">
                      {POT_SIZE_LABELS[potSize]}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReturnToSummary(true);
                      goToStep(3, "prev");
                    }}
                    className="rounded-2xl border-2 border-white/35 bg-white/20 px-3 py-2 text-left"
                  >
                    <span className="block text-[10px] font-medium text-white/85">Υλικό</span>
                    <span className="block truncate text-xs font-extrabold">
                      {POT_MATERIAL_LABELS[potMaterial]}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReturnToSummary(true);
                      goToStep(4, "prev");
                    }}
                    className="rounded-2xl border-2 border-white/35 bg-white/20 px-3 py-2 text-left"
                  >
                    <span className="block text-[10px] font-medium text-white/85">Τρύπες</span>
                    <span className="block truncate text-xs font-extrabold">
                      {hasDrainage ? "Ναι, έχει τρύπες" : "Όχι, κλειστή"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReturnToSummary(true);
                      goToStep(5, "prev");
                    }}
                    className="rounded-2xl border-2 border-white/35 bg-white/20 px-3 py-2 text-left"
                  >
                    <span className="block text-[10px] font-medium text-white/85">Θέση</span>
                    <span className="block truncate text-xs font-extrabold">
                      {LOCATION_LABELS[location]}
                    </span>
                  </button>
                </div>
              </div>

              {/* Έλεγχος από σήμερα, δωμάτιο & σημειώσεις */}
              <div className="space-y-2.5 rounded-2xl border-2 border-white/35 bg-white/20 p-3">
                <label className="flex min-h-[38px] cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checkToday}
                    onChange={(e) => setCheckToday(e.target.checked)}
                    className="h-5 w-5 rounded accent-white"
                  />
                  <span className="text-xs font-bold text-white">
                    Να μπει στη λίστα ελέγχου από σήμερα
                  </span>
                </label>

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-extrabold text-white/95">
                    Δωμάτιο / Σημείο (προαιρετικό):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {ROOM_SUGGESTIONS.slice(0, 6).map((suggestion) => {
                      const active =
                        room.trim().toLocaleLowerCase("el-GR") ===
                        suggestion.toLocaleLowerCase("el-GR");
                      return (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => setRoom(active ? "" : suggestion)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                            active
                              ? "border border-[#1F3322] bg-[#FFFDF6] text-[#1F3322]"
                              : "border border-white/40 bg-white/15 text-white"
                          }`}
                        >
                          {suggestion}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    maxLength={MAX_ROOM_LENGTH}
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    placeholder="Ή γράψτε δικό σας σημείο (π.χ. Παράθυρο)..."
                    className="w-full rounded-xl border border-black/15 bg-[#FFFDF6]/95 px-3 py-2 text-xs font-medium text-[#1F3322] placeholder:text-[#48614B]/70 focus:bg-white focus:outline-none"
                  />
                </div>

                <textarea
                  rows={2}
                  maxLength={400}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Προαιρετικές σημειώσεις (π.χ. δίπλα στο παράθυρο)..."
                  className="w-full rounded-xl border border-black/15 bg-[#FFFDF6]/95 px-3 py-2 text-xs font-medium text-[#1F3322] placeholder:text-[#48614B]/70 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              {error && (
                <div className="rounded-2xl border-2 border-white/40 bg-red-950/70 px-4 py-2.5 text-xs font-bold text-white">
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={submitting || careEvalState === "loading"}
                onClick={() => void handleSavePlant()}
                className="ghibli-btn-surface font-display flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl px-6 text-base font-extrabold disabled:opacity-60"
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

      <SpeciesPreviewModal
        candidate={previewModalState?.candidate ?? null}
        onClose={() => setPreviewModalState(null)}
        onSelect={previewModalState?.onSelect}
      />
    </div>
  );
}
