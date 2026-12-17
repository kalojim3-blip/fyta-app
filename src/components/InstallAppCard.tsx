"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  PlusSquare,
  Share,
  Smartphone,
} from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { GhibliHeaderBackdrop } from "@/components/GhibliScene";
import { resolveInstallCardMode } from "@/lib/pwa-install";

export function InstallAppCard() {
  const { theme, pwaInstall } = useAppContext();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [chromeIntentUrl, setChromeIntentUrl] = useState<string | null>(null);

  const mode = resolveInstallCardMode({
    isInstalled: pwaInstall.isInstalled,
    hasNativePrompt: pwaInstall.canPromptInstall,
    isIos: pwaInstall.isIos,
    isAndroidInApp: pwaInstall.isAndroidInApp,
    isIosInApp: pwaInstall.isIosInApp,
  });

  useEffect(() => {
    if (mode !== "android_in_app" || typeof window === "undefined") return;
    setChromeIntentUrl(pwaInstall.getChromeIntentUrl(`${window.location.origin}/`));
  }, [mode, pwaInstall]);

  const handleInstallClick = async () => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const outcome = await pwaInstall.promptInstall();
      if (outcome === "accepted") {
        setFeedback("Τέλεια! Το FytaApp προστέθηκε στην αρχική οθόνη.");
      } else if (outcome === "dismissed") {
        setFeedback(
          "Ακυρώθηκε. Μπορείς να το προσθέσεις από το μενού του Chrome (3 τελείες επάνω δεξιά)."
        );
      } else {
        setFeedback(
          "Μπορείς να το προσθέσεις από το μενού του προγράμματος περιήγησης."
        );
      }
    } finally {
      setBusy(false);
    }
  };

  if (mode === "installed") {
    return (
      <section className="ghibli-card space-y-2 p-4">
        <div className="flex items-center gap-2 text-[var(--accent-text)]">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
            Το FytaApp είναι στην αρχική οθόνη!
          </h2>
        </div>
        <p className="text-xs font-medium leading-relaxed text-[var(--ink-secondary)]">
          Ανοίγει ήδη σαν κανονική εφαρμογή σε πλήρη οθόνη.
        </p>
      </section>
    );
  }

  return (
    <section className="ghibli-hero relative overflow-hidden p-5">
      <GhibliHeaderBackdrop theme={theme} />
      <div className="relative z-10 space-y-3">
        <div className="flex items-center gap-2 text-white">
          <Smartphone className="h-5 w-5 shrink-0" />
          <h2 className="font-display text-base font-extrabold">
            Προσθήκη στην αρχική οθόνη
          </h2>
        </div>

        {mode === "native_prompt" && (
          <>
            <p className="text-xs font-medium leading-relaxed text-white/95">
              Πρόσθεσε το FytaApp στο κινητό σου με 1 πάτημα για να ανοίγει αμέσως
              σε πλήρη οθόνη.
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleInstallClick()}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-white/75 bg-white px-4 text-sm font-extrabold text-[#1E6B42] shadow-[0_3px_0_rgba(0,0,0,0.2)] transition active:translate-y-0.5 disabled:opacity-65"
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Προετοιμασία...</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  <span>Προσθήκη στην αρχική οθόνη</span>
                </>
              )}
            </button>
            {feedback && (
              <p className="text-xs font-bold text-white">{feedback}</p>
            )}
          </>
        )}

        {mode === "android_in_app" && (
          <>
            <p className="text-xs font-medium leading-relaxed text-white/95">
              Για προσθήκη στην αρχική οθόνη με 1 πάτημα, άνοιξε την εφαρμογή
              στον Chrome.
            </p>
            <a
              href={chromeIntentUrl || "#"}
              className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-white/75 bg-white px-4 text-sm font-extrabold text-[#1E6B42] shadow-[0_3px_0_rgba(0,0,0,0.2)] transition active:translate-y-0.5"
            >
              <ExternalLink className="h-4 w-4 shrink-0" />
              <span>Άνοιγμα FytaApp στον Chrome</span>
            </a>
          </>
        )}

        {mode === "ios_in_app" && (
          <div className="space-y-2 text-xs font-medium leading-relaxed text-white/95">
            <p>
              Άνοιξες τη σελίδα μέσα από εφαρμογή ({pwaInstall.inAppName || "messenger"}).
              Για να την προσθέσεις στην αρχική οθόνη του iPhone:
            </p>
            <p>
              1. Πάτησε το κουμπί <strong>⋯</strong> ή <strong>Κοινοποίηση</strong> κάτω δεξιά.
            </p>
            <p>
              2. Διάλεξε <strong>«Άνοιγμα στο Safari»</strong> και μετά «Προσθήκη στην οθόνη Αφετηρίας».
            </p>
          </div>
        )}

        {mode === "ios_guide" && (
          <>
            <p className="text-xs font-medium leading-relaxed text-white/95">
              Πρόσθεσε το FytaApp στο iPhone σου σε 2 απλά βήματα:
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/45 bg-white/15 p-3 text-center text-white">
                <Share className="h-5 w-5" />
                <span className="text-[11px] font-extrabold leading-snug">
                  1. Πάτησε το εικονίδιο Κοινοποίησης
                </span>
              </div>
              <div className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/45 bg-white/15 p-3 text-center text-white">
                <PlusSquare className="h-5 w-5" />
                <span className="text-[11px] font-extrabold leading-snug">
                  2. «Προσθήκη στην οθόνη Αφετηρίας»
                </span>
              </div>
            </div>
          </>
        )}

        {mode === "manual_hint" && (
          <>
            <div className="space-y-1 text-xs font-medium leading-relaxed text-white/95">
              <p>
                1. Άνοιξε το μενού του Chrome (3 τελείες επάνω δεξιά).
              </p>
              <p>
                2. Διάλεξε <strong>«Προσθήκη στην αρχική οθόνη»</strong>.
              </p>
            </div>
            {feedback && (
              <p className="text-xs font-bold text-white">{feedback}</p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
