"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Database, RefreshCw } from "lucide-react";
import { useAppContext } from "./AppContext";
import { BottomNav } from "./BottomNav";
import { CartoonPlantIcon } from "./GhibliScene";
import { PinScreen } from "./PinScreen";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { auth, refreshAuth } = useAppContext();
  const pathname = usePathname();
  const isInviteRoute =
    pathname === "/invite" || pathname.startsWith("/invite/");

  if (auth.loading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
        <div className="ghibli-card-strong animate-float-slow flex h-20 w-20 items-center justify-center bg-[var(--surface-tinted)]">
          <CartoonPlantIcon className="h-12 w-12" />
        </div>
        <p className="font-display text-base font-bold text-[var(--ink-primary)]">
          Φόρτωση κήπου...
        </p>
        <p className="text-xs font-medium text-[var(--ink-secondary)]">
          Ετοιμάζουμε τα φυτά σας
        </p>
      </div>
    );
  }

  if (auth.connectionError) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <div className="ghibli-card w-full p-6">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[var(--ink-border)]/30 bg-[var(--surface-tinted)] text-[var(--accent-text)]">
            <RefreshCw className="h-7 w-7" />
          </div>
          <h1 className="font-display text-xl font-bold text-[var(--ink-primary)]">
            Πρόβλημα σύνδεσης στο διαδίκτυο
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
            Δεν ήταν δυνατή η επικοινωνία αυτή τη στιγμή. Ελέγξτε τη σύνδεσή σας
            και δοκιμάστε ξανά.
          </p>
          <button
            type="button"
            onClick={() => void refreshAuth({ withPlants: true })}
            className="ghibli-btn-primary mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-5 font-bold"
          >
            <RefreshCw className="h-4 w-4" />
            Δοκιμή ξανά
          </button>
        </div>
      </div>
    );
  }

  if (!auth.configured) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <div className="ghibli-card w-full p-6">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[var(--ink-border)]/30 bg-[var(--surface-tinted)] text-[var(--btn-primary-bg)]">
            <Database className="h-7 w-7" />
          </div>
          <h1 className="font-display text-xl font-bold text-[var(--ink-primary)]">
            Εκκρεμεί η σύνδεση βάσης δεδομένων
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
            Η εφαρμογή είναι έτοιμη. Μόλις αποθηκευτούν τα κλειδιά της Supabase στο τοπικό
            αρχείο ρυθμίσεων και τρέξει ο πίνακας της βάσης, θα μπορέσετε να ορίσετε το
            PIN σας.
          </p>
          <button
            type="button"
            onClick={() => void refreshAuth()}
            className="ghibli-btn-primary mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-5 font-bold"
          >
            <RefreshCw className="h-4 w-4" />
            Έλεγχος σύνδεσης ξανά
          </button>
        </div>
      </div>
    );
  }

  if (!auth.hasPin) {
    return <PinScreen mode="setup" profiles={[]} onSuccess={refreshAuth} />;
  }

  if (!auth.authenticated && !isInviteRoute) {
    return <PinScreen mode="login" profiles={auth.profiles} onSuccess={refreshAuth} />;
  }

  const isFullScreenWizard = pathname === "/plants/new" || isInviteRoute;

  return (
    <div className={isFullScreenWizard ? "min-h-dvh" : "min-h-dvh pb-24"}>
      <main>{children}</main>
      {!isFullScreenWizard && <BottomNav />}
    </div>
  );
}
