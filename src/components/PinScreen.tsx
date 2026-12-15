"use client";

import React, { useState } from "react";
import { Delete, Leaf, Lock } from "lucide-react";

interface PinScreenProps {
  mode: "setup" | "login";
  onSuccess: () => Promise<void> | void;
}

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

export function PinScreen({ mode, onSuccess }: PinScreenProps) {
  const [step, setStep] = useState<"enter" | "confirm">("enter");
  const [firstPin, setFirstPin] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);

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
          body: JSON.stringify({ pin: completedPin }),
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
        body: JSON.stringify({ pin: completedPin }),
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

  const title =
    mode === "setup"
      ? step === "enter"
        ? "Ορίστε κωδικό PIN"
        : "Επιβεβαίωση κωδικού PIN"
      : "Τα Φυτά μου";

  const subtitle =
    mode === "setup"
      ? step === "enter"
        ? "Διαλέξτε έναν εύκολο 4ψήφιο κωδικό. Το κινητό σας θα παραμένει συνδεδεμένο."
        : "Πληκτρολογήστε ξανά τον ίδιο 4ψήφιο κωδικό για επιβεβαίωση."
      : "Πληκτρολογήστε το 4ψήφιο PIN σας για είσοδο.";

  return (
    <div className="flex min-h-dvh flex-col justify-between px-6 py-10">
      <div className="flex flex-col items-center text-center pt-4">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-[#059669] to-[#0D9488] text-white shadow-lg shadow-emerald-700/25">
          {mode === "setup" ? <Leaf className="h-8 w-8" /> : <Lock className="h-7 w-7" />}
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1F2923]">{title}</h1>
        <p className="mt-2 max-w-[300px] text-sm leading-relaxed text-[#5F6F65]">
          {subtitle}
        </p>

        <div
          className={`mt-8 flex items-center justify-center gap-4 ${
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
