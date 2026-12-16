"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeft, ChevronRight, Delete, Leaf, Lock, User } from "lucide-react";
import { PROFILE_AVATAR_OPTIONS, ProfileAvatarColor, ProfileLoginOption } from "@/lib/types";

interface PinScreenProps {
  mode: "setup" | "login";
  profiles: ProfileLoginOption[];
  onSuccess: () => Promise<void> | void;
}

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

function getAvatarGradient(color: ProfileAvatarColor): string {
  return (
    PROFILE_AVATAR_OPTIONS.find((o) => o.value === color)?.gradient ||
    "from-[#059669] to-[#0D9488]"
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Φ";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function PinScreen({ mode, profiles, onSuccess }: PinScreenProps) {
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
      } else if (profiles.length > 1) {
        setSelectedProfileId((prev) =>
          prev && profiles.some((p) => p.id === prev) ? prev : null
        );
      } else {
        setSelectedProfileId(null);
      }
    }
  }, [mode, profiles]);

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
      <div className="flex min-h-dvh flex-col justify-between px-6 py-10">
        <div className="pt-4">
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-[#059669] to-[#0D9488] text-white shadow-lg shadow-emerald-700/25">
              <User className="h-8 w-8" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1F2923]">
              Τα Φυτά μου
            </h1>
            <p className="mt-1.5 max-w-[300px] text-sm leading-relaxed text-[#5F6F65]">
              Επιλέξτε το προφίλ σας για είσοδο
            </p>
          </div>

          <div className="mt-7 space-y-3">
            {profiles.map((profile) => (
              <button
                key={profile.id}
                type="button"
                onClick={() => {
                  setSelectedProfileId(profile.id);
                  setPin("");
                  setError(null);
                }}
                className="flex min-h-[68px] w-full items-center justify-between gap-3.5 rounded-3xl border border-[#DCE5E0] bg-white px-4 py-3 text-left shadow-sm transition active:scale-[0.98]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${getAvatarGradient(
                      profile.avatar_color
                    )} text-base font-extrabold text-white shadow-xs`}
                  >
                    {getInitials(profile.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-base font-bold text-[#1F2923]">
                      {profile.name}
                    </p>
                    <p className="text-xs text-[#5F6F65]">
                      {profile.is_owner ? "Κύριο προφίλ" : "Προφίλ χρήστη"}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-[#8E9B92]" />
              </button>
            ))}
          </div>
        </div>

        <p className="text-center text-xs text-[#5F6F65]">
          Κάθε προφίλ έχει τα δικά του φυτά, PIN και ειδοποιήσεις.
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
    ? getAvatarGradient(selectedProfile.avatar_color)
    : "from-[#059669] to-[#0D9488]";

  return (
    <div className="flex min-h-dvh flex-col justify-between px-6 py-8">
      <div>
        {mode === "login" && profiles.length > 1 && (
          <button
            type="button"
            onClick={() => {
              setSelectedProfileId(null);
              setPin("");
              setError(null);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border border-[#DCE5E0] bg-white px-3 text-xs font-semibold text-[#1F2923] shadow-2xs transition active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" />
            Αλλαγή προφίλ
          </button>
        )}

        <div className="flex flex-col items-center text-center pt-4">
          <div
            className={`mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br ${badgeGradient} text-white shadow-lg`}
          >
            {mode === "setup" ? (
              <Leaf className="h-8 w-8" />
            ) : selectedProfile ? (
              <span className="text-xl font-extrabold">
                {getInitials(selectedProfile.name)}
              </span>
            ) : (
              <Lock className="h-7 w-7" />
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1F2923]">{title}</h1>
          <p className="mt-2 max-w-[300px] text-sm leading-relaxed text-[#5F6F65]">
            {subtitle}
          </p>

          {mode === "setup" && step === "enter" && (
            <div className="mt-4 w-full max-w-[280px] text-left">
              <label
                htmlFor="setup-profile-name"
                className="block text-xs font-semibold text-[#5F6F65]"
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
                className="mt-1 min-h-[44px] w-full rounded-2xl border border-[#D7D2C5] bg-white px-3.5 text-sm font-semibold text-[#1F2923] focus:border-[#059669] focus:outline-none"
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
                  className={`h-4 w-4 rounded-full border-2 transition-all duration-150 ${
                    filled
                      ? "scale-110 border-[#059669] bg-[#059669]"
                      : "border-[#C8D3CB] bg-white"
                  }`}
                />
              );
            })}
          </div>

          <div className="mt-4 min-h-[24px]">
            {error ? (
              <p className="text-sm font-medium text-[#C2410C]">{error}</p>
            ) : busy ? (
              <p className="text-sm font-medium text-[#2D6A4F]">Έλεγχος κωδικού...</p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[300px] pb-4">
        <div className="grid grid-cols-3 gap-3.5">
          {DIGITS.map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={busy}
              onClick={() => handleDigit(digit)}
              className="flex h-16 items-center justify-center rounded-2xl border border-[#E2DFD5] bg-white text-2xl font-semibold text-[#1F2923] shadow-xs transition active:scale-95 active:bg-[#E9F3EC] disabled:opacity-50"
            >
              {digit}
            </button>
          ))}

          <div />

          <button
            type="button"
            disabled={busy}
            onClick={() => handleDigit("0")}
            className="flex h-16 items-center justify-center rounded-2xl border border-[#E2DFD5] bg-white text-2xl font-semibold text-[#1F2923] shadow-xs transition active:scale-95 active:bg-[#E9F3EC] disabled:opacity-50"
          >
            0
          </button>

          <button
            type="button"
            disabled={busy || pin.length === 0}
            onClick={handleBackspace}
            aria-label="Διαγραφή ψηφίου"
            className="flex h-16 items-center justify-center rounded-2xl border border-transparent bg-[#EFECE3] text-[#1F2923] transition active:scale-95 disabled:opacity-40"
          >
            <Delete className="h-6 w-6" />
          </button>
        </div>
      </div>
    </div>
  );
}
