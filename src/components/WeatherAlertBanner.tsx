"use client";

import React from "react";
import { Flame, Snowflake, X } from "lucide-react";
import { WeatherAlert } from "@/lib/types";

interface WeatherAlertBannerProps {
  alert: WeatherAlert;
  balconyPlantNames: string[];
  onDismiss: () => void;
}

export function WeatherAlertBanner({
  alert,
  balconyPlantNames,
  onDismiss,
}: WeatherAlertBannerProps) {
  if (balconyPlantNames.length === 0) {
    return null;
  }

  const isHeatwave = alert.kind === "heatwave";
  const Icon = isHeatwave ? Flame : Snowflake;
  const previewNames = balconyPlantNames.slice(0, 3).join(", ");
  const extraCount = balconyPlantNames.length - 3;
  const affectedLabel =
    balconyPlantNames.length === 1
      ? `Αφορά το φυτό μπαλκονιού: ${previewNames}`
      : `Αφορά ${balconyPlantNames.length} φυτά μπαλκονιού: ${previewNames}${
          extraCount > 0 ? ` κ.ά.` : ""
        }`;

  return (
    <section
      aria-label={alert.title}
      className={`ghibli-card relative overflow-hidden p-4 ${
        isHeatwave
          ? "border-[var(--accent-warm)] bg-[var(--accent-warm-soft)] text-[var(--accent-warm-text)]"
          : "border-[var(--accent-water)] bg-[var(--accent-water-soft)] text-[var(--ink-primary)]"
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-start gap-2.5">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border-2 ${
              isHeatwave
                ? "border-[var(--accent-warm)] bg-[var(--accent-warm)] text-white"
                : "border-[var(--accent-water)] bg-[var(--accent-water)] text-white"
            }`}
          >
            <Icon className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-extrabold leading-snug">
              {alert.title}
            </p>
            <p className="mt-0.5 text-[11px] font-bold opacity-90">
              {affectedLabel}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Απόκρυψη προειδοποίησης καιρού για σήμερα"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-current/25 bg-[var(--surface-card)]/70 text-current transition active:scale-95"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <ul className="mt-2.5 space-y-1 pl-4 text-xs font-semibold leading-relaxed">
        {alert.tips.map((tip, idx) => (
          <li key={idx} className="list-disc">
            {tip}
          </li>
        ))}
      </ul>
    </section>
  );
}
