"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Database, Leaf, RefreshCw } from "lucide-react";
import { useAppContext } from "./AppContext";
import { BottomNav } from "./BottomNav";
import { PinScreen } from "./PinScreen";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { auth, refreshAuth } = useAppContext();
  const pathname = usePathname();

  if (auth.loading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2D6A4F] text-[#F7F5F0]">
          <Leaf className="h-7 w-7 animate-pulse" />
        </div>
        <p className="text-sm font-medium text-[#5F6F65]">Φόρτωση εφαρμογής...</p>
      </div>
    );
  }

  if (!auth.configured) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <div className="w-full rounded-3xl border border-[#E4E0D6] bg-white p-6 shadow-xs">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E9F3EC] text-[#2D6A4F]">
            <Database className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-[#1F2923]">
            Εκκρεμεί η σύνδεση βάσης δεδομένων
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5F6F65]">
            Η εφαρμογή είναι έτοιμη. Μόλις αποθηκευτούν τα κλειδιά της Supabase στο τοπικό
            αρχείο ρυθμίσεων και τρέξει ο πίνακας της βάσης, θα μπορέσετε να ορίσετε το
            PIN σας.
          </p>
          <button
            type="button"
            onClick={() => void refreshAuth()}
            className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2D6A4F] px-5 font-semibold text-white transition active:scale-[0.99]"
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

  if (!auth.authenticated) {
    return <PinScreen mode="login" profiles={auth.profiles} onSuccess={refreshAuth} />;
  }

  const isFullScreenWizard = pathname === "/plants/new";

  return (
    <div className={isFullScreenWizard ? "min-h-dvh" : "min-h-dvh pb-24"}>
      <main>{children}</main>
      {!isFullScreenWizard && <BottomNav />}
    </div>
  );
}
