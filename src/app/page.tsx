"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  Clock,
  Droplets,
  Loader2,
  MapPin,
  Plus,
  Ruler,
  SunSnow,
} from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import {
  CartoonAllDoneScene,
  CartoonPlantIcon,
  GhibliHeaderBackdrop,
} from "@/components/GhibliScene";
import { LuffyBuddy } from "@/components/LuffyBuddy";
import { formatGreekDate } from "@/lib/dates";
import { LOCATION_LABELS, PlantWithMeta } from "@/lib/types";

export default function TodayPage() {
  const { auth, theme, setDueCount } = useAppContext();
  const [plants, setPlants] = useState<PlantWithMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadPlants = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/plants", { cache: "no-store" });
      const data = (await res.json()) as {
        plants?: PlantWithMeta[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Δεν ήταν δυνατή η φόρτωση των φυτών.");
        return;
      }
      const list = data.plants ?? [];
      setPlants(list);
      setDueCount(list.filter((p) => p.is_due_today).length);
    } catch {
      setError("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά.");
    } finally {
      setLoading(false);
    }
  }, [setDueCount]);

  useEffect(() => {
    void loadPlants();
  }, [loadPlants]);

  const handleAction = async (plantId: string, action: "water" | "moist") => {
    setBusyId(plantId);
    try {
      const res = await fetch(`/api/plants/${plantId}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json()) as {
        plant?: PlantWithMeta;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.plant) {
        showToast(data.error || "Κάτι πήγε στραβά.");
        return;
      }

      setPlants((prev) => {
        const next = prev.map((p) => (p.id === plantId ? data.plant! : p));
        setDueCount(next.filter((p) => p.is_due_today).length);
        return next;
      });
      showToast(data.message || "Ενημερώθηκε!");
    } catch {
      showToast("Πρόβλημα σύνδεσης.");
    } finally {
      setBusyId(null);
    }
  };

  const duePlants = plants.filter((p) => p.is_due_today);
  const upcomingPlants = plants
    .filter((p) => !p.is_due_today)
    .sort((a, b) => a.days_until_check - b.days_until_check)
    .slice(0, 4);

  const seasonLabel = plants[0]?.plan.seasonLabel;

  return (
    <div className="px-4 pt-5 pb-6">
      <header className="ghibli-hero relative mb-5 overflow-hidden p-5">
        <GhibliHeaderBackdrop theme={theme} />
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white/90">
              Σημερινός έλεγχος
            </p>
            <h1 className="font-display mt-0.5 text-2xl font-extrabold tracking-tight text-white drop-shadow-xs">
              Τα Φυτά μου
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {auth.currentProfile && (
                <Link
                  href="/settings"
                  className="inline-flex items-center gap-1.5 rounded-full border-2 border-white/50 bg-white/25 px-3 py-1 text-xs font-bold text-white backdrop-blur-sm transition active:scale-95"
                >
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-[10px] font-extrabold text-[var(--ink-primary)]">
                    {auth.currentProfile.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span>{auth.currentProfile.name}</span>
                </Link>
              )}
              {seasonLabel && (
                <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-white/40 bg-white/20 px-3 py-1 text-xs font-bold text-white backdrop-blur-sm">
                  <SunSnow className="h-3.5 w-3.5" />
                  <span>Εποχή: {seasonLabel}</span>
                </div>
              )}
            </div>
          </div>
          <Link
            href="/plants/new"
            className="ghibli-btn-surface inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl px-3.5 text-sm font-extrabold"
          >
            <Plus className="h-4 w-4" />
            Νέο φυτό
          </Link>
        </div>
      </header>

      {toast && (
        <div className="ghibli-soft-box mb-4 border-2 border-[var(--btn-primary-border)]/40 bg-[var(--surface-tinted)] px-4 py-3 text-sm font-bold text-[var(--ink-primary)] shadow-xs">
          {toast}
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 text-[var(--ink-secondary)]">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--btn-primary-bg)]" />
          <p className="mt-2 text-sm font-bold">Φόρτωση προγράμματος...</p>
        </div>
      ) : error ? (
        <div className="ghibli-card p-5 text-center">
          <p className="text-sm font-bold text-[var(--accent-warm-text)]">{error}</p>
          <button
            type="button"
            onClick={() => void loadPlants()}
            className="ghibli-btn-primary mt-3 min-h-[44px] rounded-2xl px-5 text-sm font-bold"
          >
            Δοκιμή ξανά
          </button>
        </div>
      ) : plants.length === 0 ? (
        <div>
          <LuffyBuddy screen="today_empty" pose="perch-right" />
          <div className="ghibli-hero relative overflow-hidden p-7 text-center">
            <GhibliHeaderBackdrop theme={theme} />
            <div className="relative z-10">
              <div className="mx-auto mb-3 flex h-20 w-24 items-center justify-center rounded-3xl border-2 border-white/50 bg-white/20 p-2 backdrop-blur-sm">
                <CartoonAllDoneScene className="h-16 w-20" />
              </div>
              <h2 className="font-display text-xl font-extrabold text-white">
                Δεν έχετε προσθέσει ακόμη φυτά
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-white/95">
                Βγάλτε μια φωτογραφία και θα αναγνωρίσουμε αυτόματα το φυτό, τη γλάστρα και
                πόσο νερό χρειάζεται.
              </p>
              <Link
                href="/plants/new"
                className="ghibli-btn-surface mt-5 inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl px-6 text-sm font-extrabold"
              >
                <Plus className="h-4 w-4" />
                Προσθήκη πρώτου φυτού
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Φυτά που έχουν σειρά σήμερα */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
                Για έλεγχο σήμερα ({duePlants.length})
              </h2>
            </div>

            {duePlants.length === 0 ? (
              <div>
                <LuffyBuddy screen="today_done" pose="perch-right" />
                <div className="ghibli-hero relative overflow-hidden p-6 text-center">
                  <GhibliHeaderBackdrop theme={theme} />
                  <div className="relative z-10">
                    <div className="mx-auto flex h-20 w-24 items-center justify-center rounded-3xl border-2 border-white/50 bg-white/20 p-1.5 backdrop-blur-sm">
                      <CartoonAllDoneScene className="h-16 w-20" />
                    </div>
                    <p className="font-display mt-2.5 text-lg font-extrabold text-white">
                      Όλα τα φυτά είναι εντάξει για σήμερα!
                    </p>
                    <p className="mt-1 text-xs font-medium text-white/95">
                      Μπορείτε να δείτε παρακάτω πότε έρχονται τα επόμενα ποτίσματα.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {duePlants.map((plant, idx) => {
                  const isBusy = busyId === plant.id;
                  const overdueDays = Math.abs(plant.days_until_check);
                  return (
                    <div key={plant.id}>
                      {idx === 0 && (
                        <LuffyBuddy screen="today_due" pose="perch-right" />
                      )}
                      <article className="ghibli-card animate-card-pop overflow-hidden">
                      <Link
                        href={`/plants/${plant.id}`}
                        className="flex items-center gap-3.5 p-4 pb-3"
                      >
                        {plant.photo_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={plant.photo_url}
                            alt={plant.name}
                            className="h-18 w-18 shrink-0 rounded-2xl border-2 border-[var(--border-soft)] object-cover"
                          />
                        ) : (
                          <div className="flex h-18 w-18 shrink-0 items-center justify-center rounded-2xl border-2 border-[var(--border-soft)] bg-[var(--surface-tinted)]">
                            <CartoonPlantIcon className="h-11 w-11" />
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display truncate text-lg font-extrabold text-[var(--ink-primary)]">
                              {plant.name}
                            </h3>
                            <ChevronRight className="h-5 w-5 shrink-0 text-[var(--ink-secondary)]" />
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-1 font-medium text-[var(--ink-secondary)]">
                              <MapPin className="h-3.5 w-3.5" />
                              {LOCATION_LABELS[plant.location]}
                            </span>
                            {plant.is_overdue ? (
                              <span className="rounded-full border border-black/15 bg-gradient-to-r from-[var(--accent-warm)] to-[var(--accent-warm-to)] px-2.5 py-0.5 font-extrabold text-white shadow-2xs">
                                Καθυστέρηση {overdueDays}{" "}
                                {overdueDays === 1 ? "ημέρα" : "ημέρες"}
                              </span>
                            ) : (
                              <span className="rounded-full border border-[var(--btn-primary-border)]/40 bg-[var(--surface-tinted)] px-2.5 py-0.5 font-extrabold text-[var(--ink-primary)]">
                                Σήμερα
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>

                      <div className="ghibli-soft-box mx-4 mb-3.5 space-y-1.5 p-3 text-xs">
                        <div className="flex items-start gap-2 text-[var(--ink-primary)]">
                          <Ruler className="mt-0.5 h-4 w-4 shrink-0 text-[var(--btn-primary-bg)]" />
                          <span>
                            <strong>Έλεγχος:</strong> {plant.plan.checkDepthLabel}
                          </span>
                        </div>
                        <div className="flex items-start gap-2 text-[var(--ink-primary)]">
                          <Droplets className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-water)]" />
                          <span>
                            <strong>Ποσότητα:</strong> {plant.plan.waterDisplay}
                          </span>
                        </div>
                        {plant.plan.drainageTip && (
                          <p className="text-[11px] font-bold text-[var(--accent-warm-text)]">
                            {plant.plan.drainageTip}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 px-4 pb-4">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleAction(plant.id, "water")}
                          className="ghibli-btn-primary flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl px-3 text-sm font-extrabold disabled:opacity-60"
                        >
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Droplets className="h-4 w-4" />
                          )}
                          Ποτίστηκε
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleAction(plant.id, "moist")}
                          className="ghibli-btn-secondary flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl px-2.5 text-center text-xs font-extrabold leading-tight sm:text-sm disabled:opacity-60"
                        >
                          <Clock className="h-4 w-4 shrink-0 text-[var(--accent-warm-text)]" />
                          <span>Έχει ακόμα υγρασία</span>
                        </button>
                      </div>
                    </article>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Επόμενα ποτίσματα */}
          {upcomingPlants.length > 0 && (
            <section>
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
                  Επόμενοι έλεγχοι
                </h2>
                <Link
                  href="/plants"
                  className="text-xs font-extrabold text-[var(--btn-primary-bg)]"
                >
                  Όλα τα φυτά ({plants.length})
                </Link>
              </div>
              <div className="space-y-2.5">
                {upcomingPlants.map((plant) => (
                  <Link
                    key={plant.id}
                    href={`/plants/${plant.id}`}
                    className="ghibli-card flex items-center justify-between px-3.5 py-3 transition active:translate-y-0.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {plant.photo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={plant.photo_url}
                          alt={plant.name}
                          className="h-11 w-11 shrink-0 rounded-xl border border-[var(--border-soft)] object-cover"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--surface-tinted)]">
                          <CartoonPlantIcon className="h-7 w-7" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-display truncate text-sm font-bold text-[var(--ink-primary)]">
                          {plant.name}
                        </p>
                        <p className="text-xs font-medium text-[var(--ink-secondary)]">
                          {formatGreekDate(plant.next_check_date)}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-[var(--border-soft)] bg-[var(--surface-soft)] px-2.5 py-1 text-xs font-bold text-[var(--ink-primary)]">
                      σε {plant.days_until_check}{" "}
                      {plant.days_until_check === 1 ? "ημέρα" : "ημέρες"}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
