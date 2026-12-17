"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ExternalLink,
  Leaf,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";
import { useAppContext, useLuffyScreen } from "@/components/AppContext";
import {
  CartoonPlantIcon,
  GhibliHeaderBackdrop,
} from "@/components/GhibliScene";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import {
  INVITE_APP_NAME,
  isSameProfileName,
  sanitizeInviterName,
} from "@/lib/invite";
import { MAX_PROFILES } from "@/lib/types";

const NewUserWizard = dynamic(
  () => import("@/components/NewUserWizard").then((m) => m.NewUserWizard),
  { ssr: false }
);

interface InviteLandingProps {
  inviterName: string;
}

export function InviteLanding({ inviterName }: InviteLandingProps) {
  const router = useRouter();
  const { auth, theme, refreshAuth, pwaInstall } = useAppContext();
  const [showWizard, setShowWizard] = useState(false);
  const [bypassInAppGate, setBypassInAppGate] = useState(false);
  const [chromeIntentUrl, setChromeIntentUrl] = useState<string | null>(null);
  const fullAlertSentRef = useRef(false);

  const cleanInviter = sanitizeInviterName(inviterName);
  const maxProfiles = auth.maxProfiles || MAX_PROFILES;
  const hasFreeSlot = auth.schemaReady && auth.profiles.length < maxProfiles;
  const showAndroidInAppGate =
    pwaInstall.isAndroidInApp &&
    !bypassInAppGate &&
    !auth.authenticated &&
    hasFreeSlot;
  const shouldShowWizard =
    (!auth.authenticated && hasFreeSlot) ||
    (auth.authenticated && showWizard && hasFreeSlot);

  useLuffyScreen(
    showAndroidInAppGate ? "invite" : shouldShowWizard ? "register_wizard" : "invite"
  );

  useEffect(() => {
    if (!showAndroidInAppGate) return;
    setChromeIntentUrl(pwaInstall.getChromeIntentUrl());
  }, [showAndroidInAppGate, pwaInstall]);

  useEffect(() => {
    if (
      !auth.schemaReady ||
      auth.authenticated ||
      hasFreeSlot ||
      fullAlertSentRef.current
    ) {
      return;
    }
    fullAlertSentRef.current = true;
    void fetch("/api/invite/full-alert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inviterName: cleanInviter }),
    }).catch(() => undefined);
  }, [auth.schemaReady, auth.authenticated, hasFreeSlot, cleanInviter]);

  // Κατάσταση Δ (Φάση 19): Πρόσκληση μέσα από Messenger / Instagram / Facebook σε Android
  if (showAndroidInAppGate) {
    return (
      <div className="flex min-h-dvh flex-col justify-center px-5 py-8">
        <div className="space-y-4">
          <div className="ghibli-hero relative overflow-hidden p-5 text-center">
            <GhibliHeaderBackdrop theme={theme} />
            <div className="relative z-10 flex flex-col items-center">
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/60 bg-white/25 px-3.5 py-1 text-xs font-extrabold text-white">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {cleanInviter
                    ? `Ο/Η ${cleanInviter} σε προσκάλεσε στο ${INVITE_APP_NAME}!`
                    : `Καλώς ήρθες στο ${INVITE_APP_NAME}!`}
                </span>
              </div>
              <div className="mb-2.5 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-white/60 bg-white/25">
                <CartoonPlantIcon className="h-10 w-10" />
              </div>
              <h1 className="font-display text-2xl font-extrabold text-white">
                Άνοιγμα του {INVITE_APP_NAME}
              </h1>
              <p className="mt-1.5 text-xs font-medium leading-relaxed text-white/95">
                Για να φτιάξεις το προφίλ σου και να προστεθεί εύκολα στην αρχική
                οθόνη με 1 πάτημα, άνοιξε τη σελίδα στον Chrome.
              </p>
            </div>
          </div>

          <div className="ghibli-card space-y-3 p-5 text-center">
            <a
              href={chromeIntentUrl || "#"}
              className="ghibli-btn-primary flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-base font-extrabold"
            >
              <ExternalLink className="h-5 w-5 shrink-0" />
              <span>Άνοιγμα {INVITE_APP_NAME}</span>
              <ArrowRight className="h-5 w-5 shrink-0" />
            </a>

            <p className="text-xs font-semibold text-[var(--ink-secondary)]">
              Θα ανοίξει κατευθείαν στον Chrome για την εγγραφή σου.
            </p>

            <button
              type="button"
              onClick={() => setBypassInAppGate(true)}
              className="w-full pt-1 text-xs font-bold text-[var(--ink-secondary)] underline decoration-[var(--border-soft)] underline-offset-4"
            >
              Συνέχεια εδώ χωρίς Chrome
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Κατάσταση Γ (ή Κατάσταση Α με επιλογή «Δημιουργία νέου προφίλ»): Άμεσος οδηγός εγγραφής
  if (shouldShowWizard) {
    return (
      <NewUserWizard
        existingProfiles={auth.profiles}
        inviterName={cleanInviter}
        fromInvite
        onCancel={() => {
          if (auth.authenticated) {
            setShowWizard(false);
          } else {
            router.push("/");
          }
        }}
        onSuccess={async () => {
          await refreshAuth({ withPlants: true });
          router.replace("/");
        }}
      />
    );
  }

  if (!auth.schemaReady) {
    return (
      <div className="flex min-h-dvh flex-col justify-center px-5 py-8">
        <div className="ghibli-card space-y-4 p-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[var(--btn-primary-border)]/40 bg-[var(--surface-tinted)]">
            <CartoonPlantIcon className="h-9 w-9" />
          </div>
          <h1 className="font-display text-xl font-extrabold text-[var(--ink-primary)]">
            Η πρόσκληση δεν είναι ακόμη έτοιμη
          </h1>
          <p className="text-sm font-medium leading-relaxed text-[var(--ink-secondary)]">
            Χρειάζεται πρώτα να ολοκληρωθεί η αρχική ρύθμιση της εφαρμογής.
          </p>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="ghibli-btn-primary flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold"
          >
            Επιστροφή στην αρχική
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // Κατάσταση Α (Επιλογή 4Α): Ήδη συνδεδεμένος χρήστης σε αυτή τη συσκευή
  if (auth.authenticated && auth.currentProfile) {
    const isOwnLink = isSameProfileName(cleanInviter, auth.currentProfile.name);
    const bodyText = isOwnLink
      ? `Αυτός είναι ο προσωπικός σου σύνδεσμος πρόσκλησης στο ${INVITE_APP_NAME}. Όταν τον πατήσει ένας φίλος σου, θα ανοίξει κατευθείαν για να φτιάξει το δικό του προφίλ.`
      : cleanInviter
        ? `Ο/Η ${cleanInviter} σε προσκάλεσε στο ${INVITE_APP_NAME}, αλλά έχεις ήδη ενεργό προφίλ σε αυτή τη συσκευή.`
        : `Έχεις ήδη ενεργό προφίλ στο ${INVITE_APP_NAME} σε αυτή τη συσκευή.`;

    return (
      <div className="flex min-h-dvh flex-col justify-center px-5 py-8">
        <div className="space-y-4">
          <div className="ghibli-hero relative overflow-hidden p-5 text-center">
            <GhibliHeaderBackdrop theme={theme} />
            <div className="relative z-10 flex flex-col items-center">
              <div className="mb-3 rounded-full border-2 border-white/70 bg-white/25 p-1.5">
                <ProfileAvatar
                  icon={auth.currentProfile.avatar_icon}
                  themeColor={auth.currentProfile.avatar_color}
                  size="lg"
                />
              </div>
              <h1 className="font-display text-2xl font-extrabold text-white">
                Είσαι ήδη συνδεδεμένος/η ως {auth.currentProfile.name}
              </h1>
              <p className="mt-1.5 text-xs font-medium leading-relaxed text-white/95">
                {bodyText}
              </p>
            </div>
          </div>

          <div className="ghibli-card space-y-3 p-5">
            <button
              type="button"
              onClick={() => router.push("/")}
              className="ghibli-btn-primary flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-base font-extrabold"
            >
              <Leaf className="h-5 w-5" />
              Πίσω στα φυτά μου
              <ArrowRight className="h-5 w-5" />
            </button>

            {hasFreeSlot ? (
              <button
                type="button"
                onClick={() => setShowWizard(true)}
                className="ghibli-btn-secondary flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold"
              >
                <UserPlus className="h-4 w-4" />
                Δημιουργία νέου προφίλ
              </button>
            ) : (
              <div className="ghibli-soft-box p-3 text-center text-xs font-semibold text-[var(--ink-secondary)]">
                Έχουν συμπληρωθεί και οι {maxProfiles}/{maxProfiles} θέσεις προφίλ.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Κατάσταση Β (Επιλογή 3Α): Όλες οι θέσεις (5/5) είναι γεμάτες
  return (
    <div className="flex min-h-dvh flex-col justify-center px-5 py-8">
      <div className="space-y-4">
        <div className="ghibli-hero relative overflow-hidden p-5 text-center">
          <GhibliHeaderBackdrop theme={theme} />
          <div className="relative z-10 flex flex-col items-center">
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/60 bg-white/25 px-3.5 py-1 text-xs font-extrabold text-white">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>
                {cleanInviter
                  ? `Ο/Η ${cleanInviter} σε προσκάλεσε στο ${INVITE_APP_NAME}!`
                  : `Καλώς ήρθες στο ${INVITE_APP_NAME}!`}
              </span>
            </div>
            <div className="mb-2.5 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-white/60 bg-white/25">
              <CartoonPlantIcon className="h-10 w-10" />
            </div>
            <h1 className="font-display text-2xl font-extrabold text-white">
              Συμπληρώθηκαν προσωρινά οι {maxProfiles} θέσεις
            </h1>
          </div>
        </div>

        <div className="ghibli-card space-y-4 p-5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[var(--btn-primary-border)]/40 bg-[var(--surface-tinted)] text-[var(--btn-primary-bg)]">
            <Users className="h-6 w-6" />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-bold leading-relaxed text-[var(--ink-primary)]">
              Αυτή τη στιγμή χρησιμοποιούνται και τα {maxProfiles} διαθέσιμα προφίλ
              στο {INVITE_APP_NAME}.
            </p>
            <p className="text-xs font-medium leading-relaxed text-[var(--ink-secondary)]">
              Έχει ήδη σταλεί αυτόματη ενημέρωση στον διαχειριστή, ώστε αν
              χρειάζεται να ανοίξει μια νέα θέση για εσάς.
            </p>
          </div>

          <button
            type="button"
            onClick={() => router.push("/")}
            className="ghibli-btn-primary flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-base font-extrabold"
          >
            Επιστροφή στην είσοδο
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
