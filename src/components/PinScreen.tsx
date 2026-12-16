"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeft, ChevronRight, Delete, Lock, User } from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { CartoonPlantIcon, GhibliHeaderBackdrop } from "@/components/GhibliScene";
import { LuffyBuddy } from "@/components/LuffyBuddy";
import {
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
  const { theme, setTheme } = useAppContext();
  const [step, setStep] = useState<"enter" | "confirm">("enter");
  const [setupName, setSetupName] = useState("Κύριο Προφίλ");
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [firstPin, setFirstPin] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);

  useEffect(() => {
    if (mode === "login") {
      if (profiles.length === 1) {
        setSelectedProfileId(profiles[0].id);
        setTheme(profiles[0].avatar_color);
      } else if (profiles.length > 1) {
        setSelectedProfileId((prev) =>
          prev && profiles.some((p) => p.id === prev) ? prev : null
        );
      } else {
        setSelectedProfileId(null);
      }
    }
  }, [mode, profiles, setTheme]);

  const selectedProfile =
    profiles.find((p) => p.id === selectedProfileId) ??
    (profiles.length === 1 ? profiles[0] : null);

  const showProfileChooser =
    mode === "login" && profiles.length > 1 && !selectedProfileId;

  const triggerError = (message: string) => {
    setError(message);
    setPin("");
    setShake(true);
    setTimeout(() => setShake(false), 380);
  };

  const submitPin = async (completedPin: string) => {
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
        const data = (await res.json()) as { error?: string };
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
        setBusy(false);
      }
      return;
    }

    // Login mode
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
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        triggerError(data.error || "Λάθος κωδικός PIN.");
        return;
      }
      await onSuccess();
    } catch {
      triggerError("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά.");
    } finally {
      setBusy(false);
    }
  };

  const handleDigit = (digit: string) => {
    if (busy || pin.length >= 4) return;
    setError(null);
    const next = pin + digit;
    setPin(next);
    if (next.length === 4) {
      void submitPin(next);
    }
  };

  const handleBackspace = () => {
    if (busy || pin.length === 0) return;
    setPin(pin.slice(0, -1));
  };

  if (showProfileChooser) {
    return (
      <div className="flex min-h-dvh flex-col justify-between px-5 py-8">
        <div>
        <div>
          <LuffyBuddy screen="login_profiles" pose="perch-right" compact />
          <div className="ghibli-hero relative overflow-hidden p-5 text-center">
            <GhibliHeaderBackdrop theme={theme} />
            <div className="relative z-10 flex flex-col items-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-white/60 bg-white/25 backdrop-blur-sm">
                <User className="h-7 w-7 text-white" />
              </div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-white">
                Τα Φυτά μου
              </h1>
              <p className="mt-1 max-w-[280px] text-xs font-medium text-white/95">
                Επιλέξτε το προφίλ σας για είσοδο
              </p>
            </div>
          </div>
        </div>

          <div className="mt-6 space-y-3">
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
                  className="ghibli-btn-surface flex min-h-[72px] w-full items-center justify-between gap-3.5 rounded-3xl px-4 py-3 text-left"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-black/25 bg-gradient-to-br ${themeOpt.gradient} text-base font-extrabold text-white shadow-xs`}
                    >
                      {getInitials(profile.name)}
                    </div>
                    <div className="min-w-0">
                      <p className="font-display truncate text-base font-bold text-[var(--ink-primary)]">
                        {profile.name}
                      </p>
                      <p className="text-xs font-medium text-[var(--ink-secondary)]">
                        {profile.is_owner ? "Κύριο προφίλ" : "Προφίλ χρήστη"} · {themeOpt.label}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-[var(--ink-secondary)]" />
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-6 text-center text-xs font-medium text-[var(--ink-secondary)]">
          Κάθε προφίλ έχει τα δικά του φυτά, PIN, θέμα και ειδοποιήσεις.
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
        {mode === "login" && profiles.length > 1 && (
          <button
            type="button"
            onClick={() => {
              setSelectedProfileId(null);
              setPin("");
              setError(null);
            }}
            className="ghibli-btn-surface inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl px-3.5 text-xs font-bold"
          >
            <ArrowLeft className="h-4 w-4" />
            Αλλαγή προφίλ
          </button>
        )}

        <div className="flex flex-col items-center pt-4 text-center">
          {mode === "setup" ? (
            <div className="ghibli-card-strong mb-4 flex h-18 w-18 items-center justify-center bg-[var(--surface-tinted)]">
              <CartoonPlantIcon className="h-12 w-12" />
            </div>
          ) : (
            <div
              className={`mb-4 flex h-18 w-18 items-center justify-center rounded-3xl border-2 border-[var(--ink-border)] bg-gradient-to-br ${badgeGradient} text-white shadow-[0_4px_0_var(--shadow-hard)]`}
            >
              {selectedProfile ? (
                <span className="font-display text-xl font-extrabold">
                  {getInitials(selectedProfile.name)}
                </span>
              ) : (
                <Lock className="h-7 w-7" />
              )}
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
              <p className="text-sm font-bold text-[var(--btn-primary-bg)]">
                Έλεγχος κωδικού...
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <div>
        <LuffyBuddy
          screen="login_pin"
          pose="peek-right"
          compact
          className="mx-auto w-full max-w-[300px]"
        />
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
    </div>
  );
}
