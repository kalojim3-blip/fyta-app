"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowLeft, Delete, Lock, UserPlus } from "lucide-react";
import { useAppContext, useLuffyScreen } from "@/components/AppContext";
import { CartoonPlantIcon, GhibliHeaderBackdrop } from "@/components/GhibliScene";
import { ProfileAvatar } from "@/components/ProfileAvatar";

const NewUserWizard = dynamic(
  () => import("@/components/NewUserWizard").then((m) => m.NewUserWizard),
  { ssr: false }
);
import {
  MAX_PROFILES,
  PROFILE_AVATAR_OPTIONS,
  ProfileAvatarColor,
  ProfileLoginOption,
  resolveProfileTheme,
} from "@/lib/types";

interface PinScreenProps {
  mode: "setup" | "login";
  profiles: ProfileLoginOption[];
  onSuccess: () => Promise<void> | void;
}

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

function getThemeOption(color: ProfileAvatarColor) {
  const normalized = resolveProfileTheme(color);
  return (
    PROFILE_AVATAR_OPTIONS.find((o) => o.value === normalized) ??
    PROFILE_AVATAR_OPTIONS[0]
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Φ";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function PinScreen({ mode, profiles, onSuccess }: PinScreenProps) {
  const { auth, theme, setTheme } = useAppContext();
  const [step, setStep] = useState<"enter" | "confirm">("enter");
  const [setupName, setSetupName] = useState("Κύριο Προφίλ");
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [registerMode, setRegisterMode] = useState(false);
  const [firstPin, setFirstPin] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [shake, setShake] = useState(false);

  useEffect(() => {
    if (mode === "login") {
      setSelectedProfileId((prev) =>
        prev && profiles.some((p) => p.id === prev) ? prev : null
      );
    }
  }, [mode, profiles]);

  const selectedProfile =
    profiles.find((p) => p.id === selectedProfileId) ?? null;

  const showProfileChooser =
    mode === "login" && profiles.length >= 1 && !selectedProfileId && !registerMode;

  useLuffyScreen(
    registerMode ? "register_wizard" : showProfileChooser ? "login_profiles" : "login_pin"
  );

  const triggerError = (message: string) => {
    setError(message);
    setPin("");
    setShake(true);
    setTimeout(() => setShake(false), 380);
  };

  const submitPin = async (completedPin: string) => {
    if (busyRef.current) return;
    if (mode === "setup") {
      if (step === "enter") {
        setFirstPin(completedPin);
        setPin("");
        setError(null);
        setStep("confirm");
        return;
      }

      if (completedPin !== firstPin) {
        setStep("enter");
        setFirstPin("");
        triggerError("Οι δύο κωδικοί δεν ταιριάζουν. Πληκτρολογήστε ξανά.");
        return;
      }

      busyRef.current = true;
      setBusy(true);
      try {
        const res = await fetch("/api/auth/setup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pin: completedPin,
            name: setupName.trim() || "Κύριο Προφίλ",
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setStep("enter");
          setFirstPin("");
          triggerError(data.error || "Δεν ήταν δυνατή η αποθήκευση του PIN.");
          return;
        }
        await onSuccess();
      } catch {
        triggerError("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά.");
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
      return;
    }

    // Login mode
    busyRef.current = true;
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pin: completedPin,
          profileId: selectedProfile?.id,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        triggerError(data.error || "Λάθος κωδικός PIN.");
        return;
      }
      await onSuccess();
    } catch {
      triggerError("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleDigit = (digit: string) => {
    if (busyRef.current || busy || pin.length >= 4) return;
    setError(null);
    const next = pin + digit;
    setPin(next);
    if (next.length === 4) {
      void submitPin(next);
    }
  };

  const handleBackspace = () => {
    if (busyRef.current || busy || pin.length === 0) return;
    setPin(pin.slice(0, -1));
  };

  if (mode === "login" && registerMode) {
    return (
      <NewUserWizard
        existingProfiles={profiles}
        onCancel={() => setRegisterMode(false)}
        onSuccess={async () => {
          setRegisterMode(false);
          await onSuccess();
        }}
      />
    );
  }

  const maxProfiles = auth.maxProfiles || MAX_PROFILES;
  const canSelfRegister = auth.schemaReady && profiles.length < maxProfiles;

  if (showProfileChooser) {
    return (
      <div className="flex min-h-dvh flex-col justify-between px-5 py-8">
        <div>
          <div className="ghibli-hero relative overflow-hidden p-5 text-center">
            <GhibliHeaderBackdrop theme={theme} />
            <div className="relative z-10 flex flex-col items-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-white/60 bg-white/25">
                <CartoonPlantIcon className="h-9 w-9" />
              </div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-white">
                Τα Φυτά μου
              </h1>
              <p className="mt-1 max-w-[280px] text-xs font-medium text-white/95">
                Επιλέξτε το προφίλ σας ή δημιουργήστε νέο
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3.5">
            {profiles.map((profile) => {
              const themeOpt = getThemeOption(profile.avatar_color);
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => {
                    setSelectedProfileId(profile.id);
                    setTheme(profile.avatar_color);
                    setPin("");
                    setError(null);
                  }}
                  className="ghibli-btn-surface flex flex-col items-center rounded-3xl px-3 py-4 text-center"
                >
                  <ProfileAvatar
                    icon={profile.avatar_icon}
                    themeColor={profile.avatar_color}
                    size="lg"
                  />
                  <p className="font-display mt-2.5 w-full truncate text-center text-base font-extrabold text-[var(--ink-primary)]">
                    {profile.name}
                  </p>
                  <p className="mt-0.5 w-full truncate text-center text-[11px] font-semibold text-[var(--ink-secondary)]">
                    {themeOpt.label}
                  </p>
                </button>
              );
            })}

            {canSelfRegister && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setRegisterMode(true);
                }}
                className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-[var(--btn-primary-border)]/55 bg-[var(--surface-tinted)]/75 px-3 py-4 text-center transition hover:bg-[var(--surface-tinted)] active:translate-y-0.5"
              >
                <span className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[var(--btn-primary-border)]/45 bg-[var(--surface-card)] text-[var(--btn-primary-bg)] shadow-[0_3px_0_var(--shadow-hard)]">
                  <UserPlus className="h-8 w-8" />
                </span>
                <p className="font-display mt-2.5 w-full truncate text-center text-base font-extrabold text-[var(--ink-primary)]">
                  Νέος χρήστης
                </p>
                <p className="mt-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                  Ελεύθερη εγγραφή
                </p>
              </button>
            )}
          </div>

          {!canSelfRegister && profiles.length >= maxProfiles && (
            <p className="mt-4 text-center text-xs font-bold text-[var(--ink-secondary)]">
              Έχουν συμπληρωθεί και τα {maxProfiles} προφίλ.
            </p>
          )}
        </div>

        <p className="mt-6 text-center text-xs font-medium text-[var(--ink-secondary)]">
          Κάθε προφίλ έχει τα δικά του φυτά, avatar, PIN, θέμα και ειδοποιήσεις.
        </p>
      </div>
    );
  }

  const title =
    mode === "setup"
      ? step === "enter"
        ? "Ορίστε κωδικό PIN"
        : "Επιβεβαίωση κωδικού PIN"
      : selectedProfile
        ? selectedProfile.name
        : "Τα Φυτά μου";

  const subtitle =
    mode === "setup"
      ? step === "enter"
        ? "Διαλέξτε έναν εύκολο 4ψήφιο κωδικό. Το κινητό σας θα παραμένει συνδεδεμένο."
        : "Πληκτρολογήστε ξανά τον ίδιο 4ψήφιο κωδικό για επιβεβαίωση."
      : "Πληκτρολογήστε το 4ψήφιο PIN σας για είσοδο.";

  const badgeGradient = selectedProfile
    ? getThemeOption(selectedProfile.avatar_color).gradient
    : "from-[#2D8A56] via-[#3FA367] to-[#5EBC7B]";

  return (
    <div className="flex min-h-dvh flex-col justify-between px-5 py-7">
      <div>
        {mode === "login" && profiles.length >= 1 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (busyRef.current) return;
              setSelectedProfileId(null);
              setPin("");
              setError(null);
            }}
            className="ghibli-btn-surface inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl px-3.5 text-xs font-bold disabled:opacity-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Αλλαγή προφίλ
          </button>
        )}
        {mode === "setup" && step === "confirm" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (busyRef.current) return;
              setStep("enter");
              setFirstPin("");
              setPin("");
              setError(null);
            }}
            className="ghibli-btn-surface inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl px-3.5 text-xs font-bold disabled:opacity-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Πίσω
          </button>
        )}

        <div className="flex flex-col items-center pt-4 text-center">
          {mode === "setup" ? (
            <div className="ghibli-card-strong mb-4 flex h-18 w-18 items-center justify-center bg-[var(--surface-tinted)]">
              <CartoonPlantIcon className="h-12 w-12" />
            </div>
          ) : selectedProfile ? (
            <div className="mb-4">
              <ProfileAvatar
                icon={selectedProfile.avatar_icon}
                themeColor={selectedProfile.avatar_color}
                size="xl"
              />
            </div>
          ) : (
            <div className="mb-4 flex h-18 w-18 items-center justify-center rounded-3xl border-2 border-[var(--ink-border)] bg-[var(--surface-tinted)] text-[var(--btn-primary-bg)] shadow-[0_4px_0_var(--shadow-hard)]">
              <Lock className="h-7 w-7" />
            </div>
          )}

          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[var(--ink-primary)]">
            {title}
          </h1>
          <p className="mt-2 max-w-[300px] text-sm leading-relaxed text-[var(--ink-secondary)]">
            {subtitle}
          </p>

          {mode === "setup" && step === "enter" && (
            <div className="mt-4 w-full max-w-[280px] text-left">
              <label
                htmlFor="setup-profile-name"
                className="block text-xs font-bold text-[var(--ink-secondary)]"
              >
                Όνομα προφίλ
              </label>
              <input
                id="setup-profile-name"
                type="text"
                maxLength={40}
                value={setupName}
                onChange={(e) => setSetupName(e.target.value)}
                placeholder="π.χ. Δημήτρης"
                className="ghibli-input mt-1 min-h-[44px] w-full px-3.5 text-sm font-bold"
              />
            </div>
          )}

          <div
            className={`mt-7 flex items-center justify-center gap-4 ${
              shake ? "animate-shake" : ""
            }`}
            aria-label="Ένδειξη ψηφίων PIN"
          >
            {[0, 1, 2, 3].map((index) => {
              const filled = index < pin.length;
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

          <div className="mt-4 min-h-[24px]">
            {error ? (
              <p className="text-sm font-bold text-[var(--accent-warm-text)]">{error}</p>
            ) : busy ? (
              <p className="text-sm font-bold text-[var(--accent-text)]">
                Έλεγχος κωδικού...
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[300px] pb-3">
        <div className="grid grid-cols-3 gap-3.5">
          {DIGITS.map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={busy}
              onClick={() => handleDigit(digit)}
              className="ghibli-btn-surface font-display flex h-16 items-center justify-center rounded-2xl text-2xl font-bold disabled:opacity-50"
            >
              {digit}
            </button>
          ))}

          <div />

          <button
            type="button"
            disabled={busy}
            onClick={() => handleDigit("0")}
            className="ghibli-btn-surface font-display flex h-16 items-center justify-center rounded-2xl text-2xl font-bold disabled:opacity-50"
          >
            0
          </button>

          <button
            type="button"
            disabled={busy || pin.length === 0}
            onClick={handleBackspace}
            aria-label="Διαγραφή ψηφίου"
            className="ghibli-btn-secondary flex h-16 items-center justify-center rounded-2xl disabled:opacity-40"
          >
            <Delete className="h-6 w-6" />
          </button>
        </div>
      </div>
    </div>
  );
}
