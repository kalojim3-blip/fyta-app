"use client";

import React, { useEffect, useState } from "react";
import { Check, CheckCircle2, Copy, Share2, UserPlus } from "lucide-react";
import { buildInvitePreviewMeta, buildInviteSharePayload } from "@/lib/invite";

interface InviteFriendCardProps {
  inviterName: string;
  profilesCount: number;
  maxProfiles: number;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback παρακάτω
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "true");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function InviteFriendCard({
  inviterName,
  profilesCount,
  maxProfiles,
}: InviteFriendCardProps) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [manualFallbackUrl, setManualFallbackUrl] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const payload = buildInviteSharePayload({
    baseUrl: origin,
    inviterName,
  });
  const previewMeta = buildInvitePreviewMeta(inviterName);
  const remainingSlots = Math.max(0, maxProfiles - profilesCount);

  const performCopy = async (copyUrl: string) => {
    const ok = await copyTextToClipboard(copyUrl);
    if (ok) {
      setCopied(true);
      setFeedback(
        "Ο σύνδεσμος αντιγράφηκε! Κάντε επικόλληση σε Messenger, Instagram, Viber ή WhatsApp."
      );
      setTimeout(() => setCopied(false), 3000);
    } else {
      setManualFallbackUrl(copyUrl);
      setFeedback("Πατήστε πάνω στον σύνδεσμο παρακάτω για να τον αντιγράψετε.");
    }
  };

  const getCurrentShareData = () => {
    const currentOrigin =
      typeof window !== "undefined" ? window.location.origin : origin;
    return buildInviteSharePayload({
      baseUrl: currentOrigin,
      inviterName,
    });
  };

  const handleShare = async () => {
    setFeedback(null);
    setManualFallbackUrl(null);
    const shareData = getCurrentShareData();

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: shareData.title,
          text: shareData.text,
          url: shareData.url,
        });
        setFeedback("Η πρόσκληση ετοιμάστηκε για αποστολή!");
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }

    await performCopy(shareData.copyUrl);
  };

  const handleCopy = async () => {
    setFeedback(null);
    setManualFallbackUrl(null);
    await performCopy(getCurrentShareData().copyUrl);
  };

  return (
    <section className="ghibli-card space-y-3.5 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-[var(--btn-primary-border)]/45 bg-[var(--surface-tinted)] text-[var(--btn-primary-bg)]">
            <UserPlus className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-extrabold text-[var(--ink-primary)]">
              Προσκάλεσε έναν φίλο
            </h2>
            <p className="text-[11px] font-bold text-[var(--ink-secondary)]">
              {remainingSlots > 0
                ? `Ελεύθερες θέσεις: ${remainingSlots}/${maxProfiles}`
                : `${maxProfiles}/${maxProfiles} θέσεις γεμάτες`}
            </p>
          </div>
        </div>
      </div>

      <p className="text-sm font-medium leading-relaxed text-[var(--ink-secondary)]">
        Στείλε την προσωπική σου πρόσκληση σε Messenger, Instagram, Viber ή
        WhatsApp. Ο φίλος σου θα ανοίξει κατευθείαν για να φτιάξει το προφίλ
        του.
      </p>

      <div className="ghibli-soft-box px-3.5 py-2.5 text-xs font-extrabold text-[var(--ink-primary)]">
        «{previewMeta.title}»
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => void handleShare()}
          className="ghibli-btn-primary flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-base font-extrabold"
        >
          <Share2 className="h-5 w-5 shrink-0" />
          Προσκάλεσε έναν φίλο
        </button>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="ghibli-btn-secondary flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 shrink-0" />
              Αντιγράφηκε ο σύνδεσμος!
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 shrink-0" />
              Αντιγραφή συνδέσμου
            </>
          )}
        </button>
      </div>

      {feedback && (
        <p className="flex items-start gap-1.5 text-xs font-bold leading-relaxed text-[var(--btn-primary-bg)]">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </p>
      )}

      {manualFallbackUrl && (
        <input
          type="text"
          readOnly
          value={manualFallbackUrl}
          onFocus={(e) => e.currentTarget.select()}
          aria-label="Σύνδεσμος πρόσκλησης"
          className="ghibli-input min-h-[44px] w-full px-3 text-xs font-bold"
        />
      )}
    </section>
  );
}
