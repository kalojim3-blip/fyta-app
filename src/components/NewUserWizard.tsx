"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bell,
  BellOff,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Delete,
  Download,
  ExternalLink,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Palette,
  PlusSquare,
  Share,
  Smartphone,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { useAppContext, useLuffyScreen } from "@/components/AppContext";
import { GhibliHeaderBackdrop, ThemePreviewSwatch } from "@/components/GhibliScene";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import {
  resolveInstallCardMode,
  shouldShowPostRegisterInstallPrompt,
} from "@/lib/pwa-install";
import { playThemeSelectCue } from "@/lib/theme-music";
import {
  DEFAULT_PROFILE_AVATAR,
  DEFAULT_PROFILE_THEME,
  DEFAULT_REMINDER_HOUR,
  formatReminderHourLabel,
  getWeatherCityOption,
  PROFILE_AVATAR_ICON_OPTIONS,
  PROFILE_AVATAR_OPTIONS,
  ProfileAvatarColor,
  ProfileAvatarIcon,
  ProfileLoginOption,
  REMINDER_HOUR_OPTIONS,
  resolveWeatherCity,
  WEATHER_CITY_OPTIONS,
  WeatherCity,
} from "@/lib/types";

interface NewUserWizardProps {
  existingProfiles: ProfileLoginOption[];
  inviterName?: string;
  fromInvite?: boolean;
  onCancel: () => void;
  onSuccess: () => Promise<void> | void;
}

type NotificationChoice = "email" | "push" | "both" | "none";

const TOTAL_STEPS = 5;
const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function isEmailValidFormat(raw: string): boolean {
  const trimmed = raw.trim();
  return trimmed.length > 0 && trimmed.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function NewUserWizard({
  existingProfiles,
  inviterName,
  fromInvite = false,
  onCancel,
  onSuccess,
}: NewUserWizardProps) {
  const { auth, theme, setTheme, musicMuted, pwaInstall } = useAppContext();
  const initialThemeRef = useRef<ProfileAvatarColor>(theme);

  useLuffyScreen("register_wizard");

  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<"next" | "prev">("next");

  // Βήμα 0: Όνομα
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);

  // Βήμα 1: Avatar
  const [avatarIcon, setAvatarIcon] = useState<ProfileAvatarIcon>(DEFAULT_PROFILE_AVATAR);

  // Βήμα 2: PIN (enter -> confirm)
  const [pinSubStep, setPinSubStep] = useState<"enter" | "confirm">("enter");
  const [firstPin, setFirstPin] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [confirmedPin, setConfirmedPin] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinShake, setPinShake] = useState(false);

  // Βήμα 3: Ειδοποιήσεις & Πόλη καιρού
  const [notifChoice, setNotifChoice] = useState<NotificationChoice>("email");
  const [reminderHour, setReminderHour] = useState<number>(DEFAULT_REMINDER_HOUR);
  const [weatherCity, setWeatherCity] = useState<WeatherCity | "">("");
  const [email, setEmail] = useState("");
  const [notifError, setNotifError] = useState<string | null>(null);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushSubJson, setPushSubJson] = useState<Record<string, unknown> | null>(null);
  const [pushMessage, setPushMessage] = useState<string | null>(null);

  // Βήμα 4: Θέμα (πάντα προεπιλεγμένος ο Βοτανικός Κήπος)
  const [selectedTheme, setSelectedTheme] =
    useState<ProfileAvatarColor>(DEFAULT_PROFILE_THEME);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Βήμα μετά την εγγραφή: προσθήκη στην αρχική οθόνη (Φάση 19)
  const [postRegisterInstallStep, setPostRegisterInstallStep] = useState(false);
  const [installBusy, setInstallBusy] = useState(false);
  const [installDone, setInstallDone] = useState(false);
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);
  const [enteringApp, setEnteringApp] = useState(false);
  const [homeIntentUrl, setHomeIntentUrl] = useState<string | null>(null);
  const enterCalledRef = useRef(false);
  const submittingRef = useRef(false);
  const pinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pinTransitioning, setPinTransitioning] = useState(false);
  const autoEnterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      "serviceWorker" in navigator &&
      "PushManager" in window
    ) {
      setPushSupported(true);
    }
  }, []);

  useEffect(() => {
    if (!postRegisterInstallStep || typeof window === "undefined") return;
    setHomeIntentUrl(pwaInstall.getChromeIntentUrl(`${window.location.origin}/`));
  }, [postRegisterInstallStep, pwaInstall]);

  useEffect(() => {
    return () => {
      if (autoEnterTimerRef.current) {
        clearTimeout(autoEnterTimerRef.current);
      }
      if (pinTimerRef.current) {
        clearTimeout(pinTimerRef.current);
      }
    };
  }, []);

  const finishAndEnter = useCallback(async () => {
    if (enterCalledRef.current) return;
    enterCalledRef.current = true;
    if (autoEnterTimerRef.current) {
      clearTimeout(autoEnterTimerRef.current);
      autoEnterTimerRef.current = null;
    }
    setEnteringApp(true);
    try {
      await onSuccess();
    } catch {
      enterCalledRef.current = false;
      setEnteringApp(false);
    }
  }, [onSuccess]);

  const goToStep = (target: number, dir: "next" | "prev") => {
    setDirection(dir);
    setStep(Math.max(0, Math.min(TOTAL_STEPS - 1, target)));
  };

  const handleClose = () => {
    setTheme(initialThemeRef.current);
    onCancel();
  };

  const clearPinTransitionTimer = () => {
    if (pinTimerRef.current) {
      clearTimeout(pinTimerRef.current);
      pinTimerRef.current = null;
    }
    setPinTransitioning(false);
  };

  const handleBack = () => {
    clearPinTransitionTimer();
    if (step === 0) {
      handleClose();
      return;
    }
    if (step === 2 && pinSubStep === "confirm") {
      setPinSubStep("enter");
      setFirstPin("");
      setPinInput("");
      setPinError(null);
      return;
    }
    if (step === 4) {
      setTheme(initialThemeRef.current);
    }
    goToStep(step - 1, "prev");
  };

  // Βήμα 0: Επιβεβαίωση ονόματος
  const handleNextFromName = () => {
    const clean = name.trim();
    if (!clean) {
      setNameError("Γράψτε το όνομά σας για να συνεχίσετε.");
      return;
    }
    if (clean.length > 40) {
      setNameError("Το όνομα μπορεί να έχει έως 40 χαρακτήρες.");
      return;
    }
    const key = clean.toLocaleLowerCase("el-GR");
    if (existingProfiles.some((p) => p.name.trim().toLocaleLowerCase("el-GR") === key)) {
      setNameError("Υπάρχει ήδη προφίλ με αυτό το όνομα. Δοκιμάστε άλλο όνομα.");
      return;
    }
    setNameError(null);
    goToStep(1, "next");
  };

  // Βήμα 2: Πληκτρολόγιο PIN
  const triggerPinError = (message: string) => {
    setPinError(message);
    setPinInput("");
    setPinShake(true);
    setTimeout(() => setPinShake(false), 380);
  };

  const handlePinDigit = (digit: string) => {
    if (pinTransitioning || pinInput.length >= 4) return;
    setPinError(null);
    const next = pinInput + digit;
    setPinInput(next);

    if (next.length < 4) return;

    if (pinSubStep === "enter") {
      setPinTransitioning(true);
      clearPinTransitionTimer();
      setPinTransitioning(true);
      pinTimerRef.current = setTimeout(() => {
        pinTimerRef.current = null;
        setFirstPin(next);
        setPinInput("");
        setPinSubStep("confirm");
        setPinTransitioning(false);
      }, 120);
      return;
    }

    if (next !== firstPin) {
      setPinSubStep("enter");
      setFirstPin("");
      triggerPinError("Οι δύο κωδικοί δεν ταιριάζουν. Πληκτρολογήστε ξανά.");
      return;
    }

    setPinTransitioning(true);
    clearPinTransitionTimer();
    setPinTransitioning(true);
    pinTimerRef.current = setTimeout(() => {
      pinTimerRef.current = null;
      setConfirmedPin(next);
      setPinInput("");
      setFirstPin("");
      setPinSubStep("enter");
      setPinTransitioning(false);
      goToStep(3, "next");
    }, 140);
  };

  const handlePinBackspace = () => {
    if (pinTransitioning || pinInput.length === 0) return;
    setPinInput(pinInput.slice(0, -1));
  };

  // Βήμα 3: Ενεργοποίηση Push
  const handleEnablePushInWizard = async () => {
    setNotifError(null);
    setPushMessage(null);

    if (!pushSupported) {
      setNotifError(
        "Αυτό το πρόγραμμα περιήγησης δεν υποστηρίζει ειδοποιήσεις οθόνης. Ανοίξτε από τον Chrome στο Android."
      );
      return;
    }

    if (!auth.pushConfigured || !auth.vapidPublicKey) {
      setNotifError("Δεν έχουν ρυθμιστεί ακόμη οι ειδοποιήσεις οθόνης στον διακομιστή.");
      return;
    }

    setPushBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setNotifError(
          "Δεν δόθηκε άδεια ειδοποιήσεων. Μπορείτε να συνεχίσετε και να την ενεργοποιήσετε αργότερα από τις Ρυθμίσεις."
        );
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(auth.vapidPublicKey),
        });
      }

      setPushSubJson(subscription.toJSON() as Record<string, unknown>);
      setPushMessage("Οι ειδοποιήσεις στο κινητό είναι έτοιμες!");
    } catch {
      setNotifError("Δεν ήταν δυνατή η ενεργοποίηση σε αυτή τη συσκευή. Μπορείτε να συνεχίσετε κανονικά.");
    } finally {
      setPushBusy(false);
    }
  };

  const handleNextFromNotifications = () => {
    setNotifError(null);
    if (notifChoice === "email" || notifChoice === "both") {
      if (!isEmailValidFormat(email)) {
        setNotifError(
          "Γράψτε ένα έγκυρο email για τις ειδοποιήσεις ή επιλέξτε «Όχι τώρα»."
        );
        return;
      }
    }
    if (notifChoice === "push" && !pushSubJson) {
      setNotifError(
        "Πατήστε πρώτα «Ενεργοποίηση» για τις ειδοποιήσεις κινητού ή διαλέξτε Email / «Όχι τώρα»."
      );
      return;
    }
    if (!weatherCity) {
      setNotifError("Διάλεξε την πόλη σου για να συνεχίσεις.");
      return;
    }
    setTheme(selectedTheme);
    goToStep(4, "next");
  };

  // Βήμα 4: Τελική δημιουργία προφίλ & αυτόματη είσοδος
  const handleSelectThemeInWizard = (nextTheme: ProfileAvatarColor) => {
    setSelectedTheme(nextTheme);
    setTheme(nextTheme);
    if (!musicMuted) {
      playThemeSelectCue(nextTheme);
    }
  };

  const handleCreateProfile = async () => {
    if (submittingRef.current) return;
    if (!confirmedPin) {
      goToStep(2, "prev");
      return;
    }

    if (!weatherCity) {
      goToStep(3, "prev");
      setNotifError("Διάλεξε την πόλη σου για να συνεχίσεις.");
      return;
    }

    submittingRef.current = true;
    setSubmitError(null);
    setSubmitting(true);

    try {
      const includeEmail = notifChoice === "email" || notifChoice === "both";
      const includePush = notifChoice === "push" || notifChoice === "both";

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          avatar_icon: avatarIcon,
          pin: confirmedPin,
          email: includeEmail ? email.trim() : "",
          pushSubscription: includePush ? pushSubJson : null,
          reminder_hour: reminderHour,
          weather_city: weatherCity,
          avatar_color: selectedTheme,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setSubmitError(data.error || "Δεν ήταν δυνατή η δημιουργία του προφίλ.");
        return;
      }

      try {
        localStorage.removeItem("fyta_app_cache_v1");
      } catch {
        // Αγνοούμε σιωπηλά
      }

      setTheme(selectedTheme);

      const showInstallCard = shouldShowPostRegisterInstallPrompt({
        isInstalled: pwaInstall.isInstalled,
        hasNativePrompt: pwaInstall.canPromptInstall,
        isIos: pwaInstall.isIos,
        isAndroidInApp: pwaInstall.isAndroidInApp,
      });

      if (showInstallCard) {
        setPostRegisterInstallStep(true);
        return;
      }

      await finishAndEnter();
    } catch {
      setSubmitError("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handlePostRegisterInstall = async () => {
    if (installBusy || installDone) return;
    setInstallBusy(true);
    setInstallFeedback(null);
    try {
      const outcome = await pwaInstall.promptInstall();
      if (outcome === "accepted") {
        setInstallDone(true);
        setInstallFeedback("Τέλεια! Το FytaApp προστέθηκε στην αρχική οθόνη.");
        autoEnterTimerRef.current = setTimeout(() => {
          void finishAndEnter();
        }, 900);
      } else {
        setInstallFeedback(
          "Ακυρώθηκε. Μπορείς να το προσθέσεις αργότερα από το μενού του Chrome ή τις Ρυθμίσεις."
        );
      }
    } finally {
      setInstallBusy(false);
    }
  };

  if (postRegisterInstallStep) {
    const installMode = resolveInstallCardMode({
      isInstalled: pwaInstall.isInstalled,
      hasNativePrompt: pwaInstall.canPromptInstall,
      isIos: pwaInstall.isIos,
      isAndroidInApp: pwaInstall.isAndroidInApp,
      isIosInApp: pwaInstall.isIosInApp,
    });

    return (
      <div className="flex min-h-dvh flex-col justify-center px-5 py-8">
        <div className="animate-wrapped-next space-y-4">
          <div className="ghibli-hero relative overflow-hidden p-5 text-center">
            <GhibliHeaderBackdrop theme={theme} />
            <div className="relative z-10 flex flex-col items-center">
              <div className="mb-3 rounded-full border-2 border-white/70 bg-white/25 p-1.5">
                <ProfileAvatar
                  icon={avatarIcon}
                  themeColor={selectedTheme}
                  size="lg"
                />
              </div>
              <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-white/60 bg-white/25 px-3 py-1 text-[11px] font-extrabold text-white">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Το προφίλ σου είναι έτοιμο!
              </span>
              <h1 className="font-display text-2xl font-extrabold leading-snug text-white">
                Θέλετε να προστεθεί το FytaApp στην αρχική οθόνη του κινητού σας;
              </h1>
              <p className="mt-1.5 text-xs font-medium leading-relaxed text-white/95">
                Για να ανοίγει αμέσως σαν κανονική εφαρμογή με 1 πάτημα.
              </p>
            </div>
          </div>

          <div className="ghibli-card space-y-3 p-5">
            {installMode === "native_prompt" && !installDone && (
              <>
                <button
                  type="button"
                  disabled={installBusy || enteringApp}
                  onClick={() => void handlePostRegisterInstall()}
                  className="ghibli-btn-primary flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-base font-extrabold disabled:opacity-60"
                >
                  {installBusy ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span>Προετοιμασία...</span>
                    </>
                  ) : (
                    <>
                      <Download className="h-5 w-5" />
                      <span>Ναι, προσθήκη τώρα</span>
                    </>
                  )}
                </button>

                {installFeedback && (
                  <p className="text-center text-xs font-bold text-[var(--ink-secondary)]">
                    {installFeedback}
                  </p>
                )}

                <button
                  type="button"
                  disabled={installBusy || enteringApp}
                  onClick={() => void finishAndEnter()}
                  className="ghibli-btn-surface flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold disabled:opacity-60"
                >
                  <span>Όχι τώρα, είσοδος στα φυτά μου</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}

            {(installDone || installMode === "installed") && (
              <>
                <div className="ghibli-soft-box flex items-center justify-center gap-2 p-3.5 text-center text-xs font-extrabold text-[var(--btn-primary-bg)]">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <span>
                    {installFeedback || "Τέλεια! Το FytaApp προστέθηκε στην αρχική οθόνη."}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={enteringApp}
                  onClick={() => void finishAndEnter()}
                  className="ghibli-btn-primary flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold disabled:opacity-60"
                >
                  <span>Είσοδος στα φυτά μου</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}

            {installMode === "ios_in_app" && !installDone && (
              <>
                <div className="ghibli-soft-box space-y-1.5 p-3.5 text-xs font-medium leading-relaxed text-[var(--ink-primary)]">
                  <p className="font-extrabold">
                    Βρίσκεσαι μέσα από {pwaInstall.inAppName || "εφαρμογή"} στο iPhone.
                  </p>
                  <p>
                    1. Πάτησε το κουμπί <strong>⋯</strong> ή <strong>Κοινοποίηση</strong> κάτω δεξιά.
                  </p>
                  <p>
                    2. Διάλεξε <strong>«Άνοιγμα στο Safari»</strong> και μετά «Προσθήκη στην οθόνη Αφετηρίας».
                  </p>
                </div>

                <button
                  type="button"
                  disabled={enteringApp}
                  onClick={() => void finishAndEnter()}
                  className="ghibli-btn-primary flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold disabled:opacity-60"
                >
                  <span>Συνέχεια στα φυτά μου</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}

            {installMode === "ios_guide" && !installDone && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="ghibli-soft-box flex flex-col items-center gap-1.5 p-3 text-center">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-card)] text-[var(--btn-primary-bg)] shadow-2xs">
                      <Share className="h-5 w-5" />
                    </span>
                    <span className="text-[11px] font-extrabold leading-snug text-[var(--ink-primary)]">
                      1. Πάτησε το εικονίδιο Κοινοποίησης
                    </span>
                  </div>
                  <div className="ghibli-soft-box flex flex-col items-center gap-1.5 p-3 text-center">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-card)] text-[var(--btn-primary-bg)] shadow-2xs">
                      <PlusSquare className="h-5 w-5" />
                    </span>
                    <span className="text-[11px] font-extrabold leading-snug text-[var(--ink-primary)]">
                      2. Διάλεξε «Προσθήκη στην οθόνη Αφετηρίας»
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={enteringApp}
                  onClick={() => void finishAndEnter()}
                  className="ghibli-btn-primary flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold disabled:opacity-60"
                >
                  <span>Συνέχεια στα φυτά μου</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}

            {installMode === "android_in_app" && !installDone && (
              <>
                <a
                  href={homeIntentUrl || "#"}
                  className="ghibli-btn-primary flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold"
                >
                  <ExternalLink className="h-4 w-4 shrink-0" />
                  <span>Άνοιγμα FytaApp στον Chrome</span>
                </a>

                <button
                  type="button"
                  disabled={enteringApp}
                  onClick={() => void finishAndEnter()}
                  className="ghibli-btn-surface flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold disabled:opacity-60"
                >
                  <span>Συνέχεια στα φυτά μου</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}

            {installMode === "manual_hint" && !installDone && (
              <>
                <p className="text-center text-xs font-bold text-[var(--ink-secondary)]">
                  {installFeedback ||
                    "Μπορείς να το προσθέσεις στην αρχική οθόνη από τις Ρυθμίσεις όποτε θέλεις."}
                </p>
                <button
                  type="button"
                  disabled={enteringApp}
                  onClick={() => void finishAndEnter()}
                  className="ghibli-btn-primary flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold disabled:opacity-60"
                >
                  <span>Συνέχεια στα φυτά μου</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  const animClass = direction === "next" ? "animate-wrapped-next" : "animate-wrapped-prev";

  const hourLabel = formatReminderHourLabel(reminderHour);
  const weatherCityLabel = weatherCity ? getWeatherCityOption(weatherCity).label : "";
  const notifSummaryLabel =
    notifChoice === "email"
      ? `Email (${hourLabel}): ${email.trim()} · Καιρός: ${weatherCityLabel}`
      : notifChoice === "push"
        ? pushSubJson
          ? `Κινητό (${hourLabel} · ενεργό) · Καιρός: ${weatherCityLabel}`
          : `Κινητό (${hourLabel} · ανενεργό) · Καιρός: ${weatherCityLabel}`
        : notifChoice === "both"
          ? pushSubJson
            ? `Email & Κινητό (${hourLabel}) · Καιρός: ${weatherCityLabel}`
            : `Email (${hourLabel}) · Καιρός: ${weatherCityLabel}`
          : `Χωρίς ειδοποιήσεις · Καιρός: ${weatherCityLabel}`;

  return (
    <div className="flex min-h-dvh flex-col justify-between overflow-x-hidden px-5 py-6">
      <div>
        {/* Μπάρα προόδου 5 βημάτων */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Πίσω"
            className="ghibli-btn-surface flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <div className="flex flex-1 items-center gap-1.5 px-1" aria-label={`Βήμα ${step + 1} από ${TOTAL_STEPS}`}>
            {Array.from({ length: TOTAL_STEPS }).map((_, idx) => (
              <div
                key={idx}
                className={`h-2 flex-1 rounded-full transition-all duration-200 ${
                  idx <= step
                    ? "bg-[var(--btn-primary-bg)]"
                    : "bg-[var(--border-soft)]/70"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Κλείσιμο εγγραφής"
            className="ghibli-btn-surface flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2.5 text-center text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
          Νέος χρήστης · Βήμα {step + 1} από {TOTAL_STEPS}
        </p>

        {/* Περιεχόμενο βήματος */}
        <div key={step} className={`mt-4 ${animClass}`}>
          {step === 0 && (
            <div className="space-y-4">
              <div className="ghibli-hero relative overflow-hidden p-5 text-center">
                <GhibliHeaderBackdrop theme={theme} />
                <div className="relative z-10 flex flex-col items-center">
                  {fromInvite && (
                    <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/60 bg-white/25 px-3.5 py-1 text-xs font-extrabold text-white">
                      <Sparkles className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {inviterName
                          ? `Ο/Η ${inviterName} σε προσκάλεσε στο FytaApp!`
                          : "Καλώς ήρθες στο FytaApp!"}
                      </span>
                    </div>
                  )}
                  <div className="mb-2.5 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-white/60 bg-white/25">
                    <User className="h-7 w-7 text-white" />
                  </div>
                  <h1 className="font-display text-2xl font-extrabold text-white">
                    Πώς σε λένε;
                  </h1>
                  <p className="mt-1 text-xs font-medium text-white/95">
                    Αυτό το όνομα θα φαίνεται κάτω από το avatar σου στην αρχική οθόνη.
                  </p>
                </div>
              </div>

              <div className="ghibli-card space-y-3 p-5">
                <label
                  htmlFor="new-user-name"
                  className="block text-xs font-extrabold text-[var(--ink-secondary)]"
                >
                  Όνομα προφίλ
                </label>
                <input
                  id="new-user-name"
                  type="text"
                  maxLength={40}
                  autoFocus
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setNameError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleNextFromName();
                    }
                  }}
                  placeholder="π.χ. Μαρία"
                  className="ghibli-input min-h-[52px] w-full px-4 text-base font-bold"
                />

                {nameError && (
                  <p className="text-xs font-bold text-[var(--accent-warm-text)]">
                    {nameError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleNextFromName}
                  className="ghibli-btn-primary flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold"
                >
                  <span>Συνέχεια</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="text-center">
                <h1 className="font-display text-2xl font-extrabold text-[var(--ink-primary)]">
                  Διάλεξε το avatar σου
                </h1>
                <p className="mt-1 text-xs font-medium text-[var(--ink-secondary)]">
                  Μπορείς να το αλλάξεις όποτε θέλεις από τις Ρυθμίσεις.
                </p>
              </div>

              <div className="flex flex-col items-center py-1">
                <ProfileAvatar icon={avatarIcon} size="xl" />
                <p className="font-display mt-2 text-base font-extrabold text-[var(--ink-primary)]">
                  {name.trim()}
                </p>
              </div>

              <div className="ghibli-card grid grid-cols-3 gap-2.5 p-3.5">
                {PROFILE_AVATAR_ICON_OPTIONS.map((opt) => {
                  const selected = avatarIcon === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setAvatarIcon(opt.value)}
                      className={`flex flex-col items-center rounded-2xl border-2 px-2 py-2.5 text-center transition active:scale-95 ${
                        selected
                          ? "border-[var(--btn-primary-border)] bg-[var(--surface-tinted)] shadow-[0_3px_0_var(--shadow-hard)]"
                          : "border-[var(--border-soft)] bg-[var(--surface-soft)]"
                      }`}
                    >
                      <ProfileAvatar icon={opt.value} size="sm" />
                      <span className="mt-1.5 text-[11px] font-extrabold text-[var(--ink-primary)]">
                        {opt.label}
                      </span>
                      {opt.isDefault && (
                        <span className="mt-0.5 text-[9px] font-bold text-[var(--ink-secondary)]">
                          Προεπιλογή
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => goToStep(2, "next")}
                className="ghibli-btn-primary flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold"
              >
                <span>Συνέχεια</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 text-center">
              <div className="flex flex-col items-center">
                <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[var(--ink-border)]/35 bg-[var(--surface-tinted)] text-[var(--btn-primary-bg)]">
                  <Lock className="h-6 w-6" />
                </div>
                <h1 className="font-display text-2xl font-extrabold text-[var(--ink-primary)]">
                  {pinSubStep === "enter"
                    ? "Ορίστε κωδικό PIN"
                    : "Επιβεβαίωση κωδικού PIN"}
                </h1>
                <p className="mt-1 max-w-[290px] text-xs font-medium text-[var(--ink-secondary)]">
                  {pinSubStep === "enter"
                    ? "Διαλέξτε έναν εύκολο 4ψήφιο κωδικό για να προστατεύετε τα φυτά σας."
                    : "Πληκτρολογήστε ξανά τον ίδιο 4ψήφιο κωδικό για επιβεβαίωση."}
                </p>
              </div>

              {confirmedPin && pinSubStep === "enter" && pinInput.length === 0 && (
                <div className="ghibli-soft-box mx-auto max-w-[300px] space-y-2 p-3">
                  <p className="text-xs font-bold text-[var(--btn-primary-bg)]">
                    Έχετε ήδη ορίσει 4ψήφιο PIN.
                  </p>
                  <button
                    type="button"
                    onClick={() => goToStep(3, "next")}
                    className="ghibli-btn-primary min-h-[40px] w-full rounded-xl text-xs font-extrabold"
                  >
                    Συνέχεια με το ίδιο PIN
                  </button>
                </div>
              )}

              <div
                className={`flex items-center justify-center gap-4 py-1 ${
                  pinShake ? "animate-shake" : ""
                }`}
                aria-label="Ένδειξη ψηφίων PIN"
              >
                {[0, 1, 2, 3].map((index) => {
                  const filled = index < pinInput.length;
                  return (
                    <div
                      key={index}
                      className={`h-4.5 w-4.5 rounded-full border-2 transition-all duration-150 ${
                        filled
                          ? "scale-115 border-[var(--btn-primary-border)] bg-[var(--btn-primary-bg)] shadow-xs"
                          : "border-[var(--border-soft)] bg-[var(--surface-card)]"
                      }`}
                    />
                  );
                })}
              </div>

              <div className="min-h-[20px]">
                {pinError && (
                  <p className="text-xs font-bold text-[var(--accent-warm-text)]">
                    {pinError}
                  </p>
                )}
              </div>

              <div className="mx-auto w-full max-w-[290px]">
                <div className="grid grid-cols-3 gap-3">
                  {DIGITS.map((digit) => (
                    <button
                      key={digit}
                      type="button"
                      onClick={() => handlePinDigit(digit)}
                      className="ghibli-btn-surface font-display flex h-14 items-center justify-center rounded-2xl text-xl font-bold"
                    >
                      {digit}
                    </button>
                  ))}
                  <div />
                  <button
                    type="button"
                    onClick={() => handlePinDigit("0")}
                    className="ghibli-btn-surface font-display flex h-14 items-center justify-center rounded-2xl text-xl font-bold"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    disabled={pinInput.length === 0}
                    onClick={handlePinBackspace}
                    aria-label="Διαγραφή ψηφίου"
                    className="ghibli-btn-secondary flex h-14 items-center justify-center rounded-2xl disabled:opacity-40"
                  >
                    <Delete className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="text-center">
                <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[var(--ink-border)]/35 bg-[var(--surface-tinted)] text-[var(--btn-primary-bg)]">
                  <Bell className="h-6 w-6" />
                </div>
                <h1 className="font-display text-2xl font-extrabold text-[var(--ink-primary)]">
                  Πώς θέλεις ειδοποιήσεις;
                </h1>
                <p className="mt-1 text-xs font-medium text-[var(--ink-secondary)]">
                  Λαμβάνεις υπενθύμιση στις {hourLabel} μόνο τις ημέρες που κάποιο φυτό σου θέλει έλεγχο.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    { value: "email", label: "Μόνο με Email", icon: Mail },
                    { value: "push", label: "Μόνο στο κινητό", icon: Smartphone },
                    { value: "both", label: "Email & Κινητό", icon: Bell },
                    { value: "none", label: "Όχι τώρα", icon: BellOff },
                  ] as const
                ).map((opt) => {
                  const Icon = opt.icon;
                  const selected = notifChoice === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setNotifChoice(opt.value);
                        setNotifError(null);
                      }}
                      className={`flex min-h-[62px] flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2.5 text-center transition ${
                        selected
                          ? "border-[var(--btn-primary-border)] bg-[var(--surface-tinted)] text-[var(--ink-primary)] shadow-[0_3px_0_var(--shadow-hard)]"
                          : "border-[var(--border-soft)] bg-[var(--surface-card)] text-[var(--ink-secondary)]"
                      }`}
                    >
                      <Icon className="h-4 w-4 text-[var(--btn-primary-bg)]" />
                      <span className="text-xs font-extrabold">{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Αυστηρή εμφάνιση μόνο όσων επέλεξε ο χρήστης */}
              {(notifChoice === "email" || notifChoice === "both") && (
                <div className="ghibli-card space-y-2 p-4">
                  <label
                    htmlFor="wizard-email"
                    className="block text-xs font-extrabold text-[var(--ink-primary)]"
                  >
                    Το email σου
                  </label>
                  <input
                    id="wizard-email"
                    type="email"
                    maxLength={160}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setNotifError(null);
                    }}
                    placeholder="π.χ. name@gmail.com"
                    className="ghibli-input min-h-[48px] w-full px-3.5 text-sm font-medium"
                  />
                </div>
              )}

              {(notifChoice === "push" || notifChoice === "both") && (
                <div className="ghibli-card space-y-2.5 p-4">
                  <p className="text-xs font-extrabold text-[var(--ink-primary)]">
                    Ειδοποιήσεις στην οθόνη του κινητού
                  </p>
                  {pushSubJson ? (
                    <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--btn-primary-bg)]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>{pushMessage || "Ενεργοποιήθηκαν σε αυτή τη συσκευή!"}</span>
                    </p>
                  ) : (
                    <button
                      type="button"
                      disabled={pushBusy}
                      onClick={() => void handleEnablePushInWizard()}
                      className="ghibli-btn-secondary flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl text-xs font-extrabold disabled:opacity-60"
                    >
                      {pushBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Bell className="h-4 w-4" />
                      )}
                      <span>
                        {pushBusy
                          ? "Ενεργοποίηση..."
                          : "Ενεργοποίηση ειδοποιήσεων σε αυτό το κινητό"}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {notifChoice !== "none" && (
                <div className="ghibli-card space-y-2 p-4">
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-[var(--btn-primary-bg)]" />
                    <label
                      htmlFor="wizard-reminder-hour"
                      className="text-xs font-extrabold text-[var(--ink-primary)]"
                    >
                      Ώρα ειδοποίησης (ώρα Ελλάδας)
                    </label>
                  </div>
                  <select
                    id="wizard-reminder-hour"
                    value={reminderHour}
                    onChange={(e) => setReminderHour(Number(e.target.value))}
                    className="ghibli-input min-h-[46px] w-full px-3 text-xs font-bold"
                  >
                    {REMINDER_HOUR_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label} — {opt.period}
                        {opt.isDefault ? " (Προεπιλογή)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {notifChoice === "none" && (
                <div className="ghibli-soft-box p-3.5 text-center text-xs font-medium text-[var(--ink-secondary)]">
                  Μπορείς να ενεργοποιήσεις email ή ειδοποιήσεις κινητού όποτε θέλεις μέσα από τις Ρυθμίσεις.
                </div>
              )}

              <div className="ghibli-card space-y-2 p-4">
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[var(--btn-primary-bg)]" />
                  <label
                    htmlFor="wizard-weather-city"
                    className="text-xs font-extrabold text-[var(--ink-primary)]"
                  >
                    Πόλη για ειδοποιήσεις καιρού
                  </label>
                </div>
                <select
                  id="wizard-weather-city"
                  value={weatherCity}
                  onChange={(e) => {
                    setNotifError(null);
                    setWeatherCity(e.target.value ? resolveWeatherCity(e.target.value) : "");
                  }}
                  className="ghibli-input min-h-[46px] w-full bg-[var(--surface-card)] px-3 text-xs font-bold"
                >
                  <option value="">— Διάλεξε την πόλη σου —</option>
                  {WEATHER_CITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] font-medium text-[var(--ink-secondary)]">
                  Για έξυπνη προειδοποίηση καύσωνα ή παγωνιάς στα φυτά μπαλκονιού.
                </p>
              </div>

              {notifError && (
                <p className="text-xs font-bold text-[var(--accent-warm-text)]">
                  {notifError}
                </p>
              )}

              <button
                type="button"
                onClick={handleNextFromNotifications}
                className="ghibli-btn-primary flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold"
              >
                <span>Συνέχεια</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="text-center">
                <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[var(--ink-border)]/35 bg-[var(--surface-tinted)] text-[var(--btn-primary-bg)]">
                  <Palette className="h-6 w-6" />
                </div>
                <h1 className="font-display text-2xl font-extrabold text-[var(--ink-primary)]">
                  Διάλεξε το θέμα σου
                </h1>
                <p className="mt-1 text-xs font-medium text-[var(--ink-secondary)]">
                  Μπορείς να το αλλάξεις όποτε θέλεις από τις Ρυθμίσεις.
                </p>
              </div>

              <div className="ghibli-soft-box flex items-center gap-3 p-3">
                <ProfileAvatar icon={avatarIcon} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="font-display truncate text-sm font-extrabold text-[var(--ink-primary)]">
                    {name.trim()}
                  </p>
                  <p className="truncate text-[11px] font-medium text-[var(--ink-secondary)]">
                    {notifSummaryLabel}
                  </p>
                </div>
              </div>

              <div className="ghibli-card grid grid-cols-3 gap-2 p-3">
                {PROFILE_AVATAR_OPTIONS.map((opt) => {
                  const selected = selectedTheme === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleSelectThemeInWizard(opt.value)}
                      className={`relative flex flex-col items-center rounded-2xl border-2 px-1.5 py-2 text-center transition active:scale-95 ${
                        selected
                          ? "border-[var(--btn-primary-border)] bg-[var(--surface-tinted)] shadow-[0_3px_0_var(--shadow-hard)]"
                          : "border-[var(--border-soft)] bg-[var(--surface-soft)]"
                      }`}
                    >
                      {selected && (
                        <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] shadow-2xs">
                          <Check className="h-2.5 w-2.5" strokeWidth={3} />
                        </span>
                      )}
                      <ThemePreviewSwatch themeKey={opt.value} size="sm" />
                      <span className="mt-1.5 text-[11px] font-extrabold leading-tight text-[var(--ink-primary)]">
                        {opt.label}
                      </span>
                      {opt.isDefault && (
                        <span className="mt-0.5 text-[9px] font-bold text-[var(--ink-secondary)]">
                          Προεπιλογή
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {(() => {
                const chosen =
                  PROFILE_AVATAR_OPTIONS.find((o) => o.value === selectedTheme) ??
                  PROFILE_AVATAR_OPTIONS[0];
                return (
                  <p className="text-center text-[11px] font-semibold text-[var(--ink-secondary)]">
                    {chosen.label}: {chosen.subtitle}
                    {chosen.hasMusic ? " · ♪ Με μουσική" : ""}
                  </p>
                );
              })()}

              {submitError && (
                <p className="text-center text-xs font-bold text-[var(--accent-warm-text)]">
                  {submitError}
                </p>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleCreateProfile()}
                className="ghibli-btn-primary flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Δημιουργία προφίλ...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Δημιουργία προφίλ &amp; Είσοδος</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      <p className="mt-5 text-center text-[11px] font-medium text-[var(--ink-secondary)]">
        Κάθε προφίλ έχει τα δικά του φυτά, avatar, PIN και ειδοποιήσεις.
      </p>
    </div>
  );
}
