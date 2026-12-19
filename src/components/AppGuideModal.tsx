"use client";

import React, { useEffect } from "react";
import {
  Bell,
  BookOpen,
  Camera,
  Droplets,
  Luggage,
  Palette,
  Sparkles,
  Stethoscope,
  X,
} from "lucide-react";
import {
  APP_GUIDE_FEATURES,
  APP_GUIDE_SETTINGS_HINT,
  AppGuideIconName,
} from "@/lib/app-guide";

interface AppGuideModalProps {
  open: boolean;
  onClose: () => void;
  source?: "home" | "settings";
}

function FeatureIcon({ name }: { name: AppGuideIconName }) {
  const className = "h-4.5 w-4.5";
  switch (name) {
    case "camera":
      return <Camera className={className} />;
    case "droplets":
      return <Droplets className={className} />;
    case "bell":
      return <Bell className={className} />;
    case "stethoscope":
      return <Stethoscope className={className} />;
    case "sparkles":
      return <Sparkles className={className} />;
    case "luggage":
      return <Luggage className={className} />;
    case "palette":
      return <Palette className={className} />;
  }
}

export function AppGuideModal({
  open,
  onClose,
  source = "settings",
}: AppGuideModalProps) {
  useEffect(() => {
    if (!open || typeof document === "undefined") return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-guide-title"
      onClick={onClose}
    >
      <div
        className="ghibli-card-strong relative flex w-full max-w-[430px] flex-col overflow-hidden bg-[var(--surface-card)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b-2 border-[var(--border-soft)] bg-[var(--surface-tinted)] px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-[var(--btn-primary-border)]/45 bg-[var(--surface-card)] text-[var(--btn-primary-bg)]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="app-guide-title"
                className="font-display text-base font-extrabold leading-tight text-[var(--ink-primary)]"
              >
                Τι μπορεί να κάνει το FytaApp
              </h2>
              <p className="mt-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                Με μια ματιά, από τα πιο βασικά στα έξτρα
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Κλείσιμο οδηγού"
            className="ghibli-btn-surface flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[62dvh] space-y-2.5 overflow-y-auto px-4 py-3.5">
          {APP_GUIDE_FEATURES.map((feature, index) => (
            <div
              key={feature.id}
              className="ghibli-soft-box flex items-start gap-3 p-3"
            >
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[var(--btn-primary-border)]/35 bg-[var(--surface-card)] text-[var(--btn-primary-bg)]">
                <FeatureIcon name={feature.icon} />
                <span className="absolute -right-1.5 -top-1.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full border border-[var(--surface-card)] bg-[var(--btn-primary-bg)] px-1 text-[10px] font-extrabold leading-none text-[var(--btn-primary-text)]">
                  {index + 1}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-sm font-extrabold leading-snug text-[var(--ink-primary)]">
                  {feature.title}
                </h3>
                <p className="mt-0.5 text-xs font-medium leading-relaxed text-[var(--ink-secondary)]">
                  {feature.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-2.5 border-t-2 border-[var(--border-soft)] bg-[var(--surface-soft)] px-4 py-3.5">
          {source !== "settings" && (
            <p className="text-center text-[11px] font-semibold leading-snug text-[var(--ink-secondary)]">
              {APP_GUIDE_SETTINGS_HINT}
            </p>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ghibli-btn-primary min-h-[46px] w-full rounded-2xl text-sm font-extrabold"
          >
            Κατάλαβα
          </button>
        </div>
      </div>
    </div>
  );
}
