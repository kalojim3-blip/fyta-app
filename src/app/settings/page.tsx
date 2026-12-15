"use client";

import React, { useState } from "react";
import { CheckCircle2, KeyRound, Lock, Smartphone } from "lucide-react";
import { useAppContext } from "@/components/AppContext";

export default function SettingsPage() {
  const { lockApp } = useAppContext();

  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);

    if (!/^\d{4}$/.test(currentPin) || !/^\d{4}$/.test(newPin)) {
      setError("Και οι δύο κωδικοί πρέπει να αποτελούνται από 4 ψηφία.");
      return;
    }

    if (newPin !== confirmPin) {
      setError("Ο νέος κωδικός και η επιβεβαίωση δεν ταιριάζουν.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth/change-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPin, newPin }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Δεν ήταν δυνατή η αλλαγή του PIN.");
        return;
      }

      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
      setMessage("Ο κωδικός PIN άλλαξε επιτυχώς.");
    } catch {
      setError("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="px-4 pt-5 pb-6 space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-[#1F2923]">Ρυθμίσεις</h1>
        <p className="text-xs text-[#5F6F65]">
          Ασφάλεια εφαρμογής και εγκατάσταση στο κινητό
        </p>
      </header>

      {/* Αλλαγή κωδικού PIN */}
      <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-[#2D6A4F]" />
          <h2 className="text-base font-bold text-[#1F2923]">Αλλαγή κωδικού PIN</h2>
        </div>

        <form onSubmit={handleChangePin} className="space-y-3">
          <div>
            <label
              htmlFor="current-pin"
              className="block text-xs font-semibold text-[#5F6F65]"
            >
              Τρέχων κωδικός PIN (4 ψηφία)
            </label>
            <input
              id="current-pin"
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ""))}
              placeholder="••••"
              className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#D7D2C5] bg-[#FAF9F5] px-4 text-base tracking-widest focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="new-pin"
              className="block text-xs font-semibold text-[#5F6F65]"
            >
              Νέος κωδικός PIN (4 ψηφία)
            </label>
            <input
              id="new-pin"
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))}
              placeholder="••••"
              className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#D7D2C5] bg-[#FAF9F5] px-4 text-base tracking-widest focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="confirm-pin"
              className="block text-xs font-semibold text-[#5F6F65]"
            >
              Επιβεβαίωση νέου PIN
            </label>
            <input
              id="confirm-pin"
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ""))}
              placeholder="••••"
              className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#D7D2C5] bg-[#FAF9F5] px-4 text-base tracking-widest focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
            />
          </div>

          {error && (
            <p className="text-xs font-semibold text-[#C2410C]">{error}</p>
          )}
          {message && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#2D6A4F]">
              <CheckCircle2 className="h-4 w-4" />
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="min-h-[48px] w-full rounded-2xl bg-gradient-to-r from-[#059669] to-[#0D9488] text-sm font-bold text-white shadow-sm shadow-emerald-700/20 transition active:scale-95 disabled:opacity-60"
          >
            {saving ? "Αποθήκευση..." : "Αλλαγή PIN"}
          </button>
        </form>
      </section>

      {/* Κλείδωμα εφαρμογής */}
      <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 shadow-xs">
        <h2 className="text-base font-bold text-[#1F2923]">Αποσύνδεση / Κλείδωμα</h2>
        <p className="mt-1 text-xs text-[#5F6F65]">
          Η συσκευή παραμένει συνδεδεμένη αυτόματα. Αν θέλετε να ζητηθεί ξανά το PIN,
          πατήστε παρακάτω.
        </p>
        <button
          type="button"
          onClick={() => void lockApp()}
          className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#D7D2C5] bg-[#FAF9F5] text-sm font-semibold text-[#1F2923] transition active:scale-95"
        >
          <Lock className="h-4 w-4" />
          Κλείδωμα εφαρμογής
        </button>
      </section>

      {/* Οδηγίες εγκατάστασης στο Android */}
      <section className="rounded-3xl bg-gradient-to-br from-[#065F46] via-[#047857] to-[#0891B2] p-5 text-white shadow-lg">
        <div className="flex items-center gap-2 text-white">
          <Smartphone className="h-5 w-5" />
          <h2 className="text-base font-extrabold">Εγκατάσταση στο κινητό Android</h2>
        </div>
        <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-white/95">
          <li>Ανοίξτε την εφαρμογή από τον Chrome στο κινητό σας.</li>
          <li>Πατήστε τις 3 τελείες (μενού) επάνω δεξιά.</li>
          <li>
            Επιλέξτε <strong>«Προσθήκη στην αρχική οθόνη»</strong> ή{" "}
            <strong>«Εγκατάσταση εφαρμογής»</strong>.
          </li>
          <li>Θα ανοίγει σαν κανονική εφαρμογή σε πλήρη οθόνη!</li>
        </ol>
      </section>
    </div>
  );
}
