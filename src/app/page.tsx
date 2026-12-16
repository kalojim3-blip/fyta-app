"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Droplets,
  Loader2,
  MapPin,
  Plus,
  Ruler,
  Sprout,
  SunSnow,
} from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { formatGreekDate } from "@/lib/dates";
import { LOCATION_LABELS, PlantWithMeta } from "@/lib/types";

export default function TodayPage() {
  const { auth, setDueCount } = useAppContext();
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
      <header className="mb-5 rounded-3xl bg-gradient-to-br from-[#065F46] via-[#047857] to-[#0891B2] p-5 text-white shadow-lg shadow-emerald-900/15">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white/80">
              Σημερινός έλεγχος
            </p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight">
              Τα Φυτά μου
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {auth.currentProfile && (
                <Link
                  href="/settings"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md transition active:scale-95"
                >
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-[10px] font-extrabold text-[#065F46]">
                    {auth.currentProfile.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span>{auth.currentProfile.name}</span>
                </Link>
              )}
              {seasonLabel && (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md">
                  <SunSnow className="h-3.5 w-3.5" />
                  <span>Εποχή: {seasonLabel}</span>
                </div>
              )}
            </div>
          </div>
          <Link
            href="/plants/new"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl bg-white px-4 text-sm font-bold text-[#065F46] shadow-md transition active:scale-95"
          >
            <Plus className="h-4 w-4" />
            Νέο φυτό
          </Link>
        </div>
      </header>

      {toast && (
        <div className="mb-4 rounded-2xl border border-[#B7D7C1] bg-[#E9F3EC] px-4 py-3 text-sm font-medium text-[#1B4332] shadow-xs">
          {toast}
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 text-[#5F6F65]">
          <Loader2 className="h-7 w-7 animate-spin text-[#2D6A4F]" />
          <p className="mt-2 text-sm">Φόρτωση προγράμματος...</p>
        </div>
      ) : error ? (
        <div className="rounded-3xl border border-red-200 bg-white p-5 text-center">
          <p className="text-sm font-medium text-[#C2410C]">{error}</p>
          <button
            type="button"
            onClick={() => void loadPlants()}
            className="mt-3 min-h-[44px] rounded-2xl bg-[#2D6A4F] px-5 text-sm font-semibold text-white"
          >
            Δοκιμή ξανά
          </button>
        </div>
      ) : plants.length === 0 ? (
        <div className="rounded-3xl bg-gradient-to-br from-[#065F46] via-[#059669] to-[#0D9488] p-7 text-center text-white shadow-xl">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 text-white backdrop-blur-md">
            <Sprout className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-extrabold">
            Δεν έχετε προσθέσει ακόμη φυτά
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-white/90">
            Βγάλτε μια φωτογραφία και θα αναγνωρίσουμε αυτόματα το φυτό, τη γλάστρα και
            πόσο νερό χρειάζεται.
          </p>
          <Link
            href="/plants/new"
            className="mt-5 inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-white px-6 text-sm font-extrabold text-[#065F46] shadow-lg transition active:scale-95"
          >
            <Plus className="h-4 w-4" />
            Προσθήκη πρώτου φυτού
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Φυτά που έχουν σειρά σήμερα */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1F2923]">
                Για έλεγχο σήμερα ({duePlants.length})
              </h2>
            </div>

            {duePlants.length === 0 ? (
              <div className="rounded-3xl bg-gradient-to-br from-[#059669] to-[#0D9488] p-6 text-center text-white shadow-lg shadow-emerald-900/15">
                <CheckCircle2 className="mx-auto h-10 w-10 text-white" />
                <p className="mt-2 text-lg font-extrabold">
                  Όλα τα φυτά είναι εντάξει για σήμερα!
                </p>
                <p className="mt-1 text-xs text-white/90">
                  Μπορείτε να δείτε παρακάτω πότε έρχονται τα επόμενα ποτίσματα.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {duePlants.map((plant) => {
                  const isBusy = busyId === plant.id;
                  const overdueDays = Math.abs(plant.days_until_check);
                  return (
                    <article
                      key={plant.id}
                      className="animate-card-pop overflow-hidden rounded-3xl border border-[#DCE5E0] bg-white shadow-sm"
                    >
                      <Link
                        href={`/plants/${plant.id}`}
                        className="flex items-center gap-3.5 p-4 pb-3"
                      >
                        {plant.photo_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={plant.photo_url}
                            alt={plant.name}
                            className="h-18 w-18 shrink-0 rounded-2xl object-cover border border-[#E4E0D6]"
                          />
                        ) : (
                          <div className="flex h-18 w-18 shrink-0 items-center justify-center rounded-2xl bg-[#E9F3EC] text-[#2D6A4F]">
                            <Sprout className="h-8 w-8" />
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="truncate text-lg font-bold text-[#1F2923]">
                              {plant.name}
                            </h3>
                            <ChevronRight className="h-5 w-5 shrink-0 text-[#8E9B92]" />
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-1 text-[#5F6F65]">
                              <MapPin className="h-3.5 w-3.5" />
                              {LOCATION_LABELS[plant.location]}
                            </span>
                            {plant.is_overdue ? (
                              <span className="rounded-full bg-gradient-to-r from-[#EA580C] to-[#D97706] px-2.5 py-0.5 font-bold text-white">
                                Καθυστέρηση {overdueDays}{" "}
                                {overdueDays === 1 ? "ημέρα" : "ημέρες"}
                              </span>
                            ) : (
                              <span className="rounded-full bg-gradient-to-r from-[#059669] to-[#0D9488] px-2.5 py-0.5 font-bold text-white">
                                Σήμερα
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>

                      <div className="mx-4 mb-3 rounded-2xl bg-[#FAF9F5] p-3 text-xs space-y-1.5 border border-[#EFECE3]">
                        <div className="flex items-start gap-2 text-[#1F2923]">
                          <Ruler className="mt-0.5 h-4 w-4 shrink-0 text-[#2D6A4F]" />
                          <span>
                            <strong>Έλεγχος:</strong> {plant.plan.checkDepthLabel}
                          </span>
                        </div>
                        <div className="flex items-start gap-2 text-[#1F2923]">
                          <Droplets className="mt-0.5 h-4 w-4 shrink-0 text-[#0284C7]" />
                          <span>
                            <strong>Ποσότητα:</strong> {plant.plan.waterDisplay}
                          </span>
                        </div>
                        {plant.plan.drainageTip && (
                          <p className="text-[11px] font-medium text-[#B45309]">
                            {plant.plan.drainageTip}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 px-4 pb-4">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleAction(plant.id, "water")}
                          className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#059669] to-[#0D9488] px-3 text-sm font-bold text-white shadow-sm shadow-emerald-700/20 transition active:scale-95 disabled:opacity-60"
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
                          className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-[#D7D2C5] bg-[#FAF9F5] px-3 text-sm font-semibold text-[#1F2923] transition active:scale-95 disabled:opacity-60"
                        >
                          <Clock className="h-4 w-4 text-[#D97706]" />
                          Είναι ακόμα υγρό
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Επόμενα ποτίσματα */}
          {upcomingPlants.length > 0 && (
            <section>
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wide text-[#5F6F65]">
                  Επόμενοι έλεγχοι
                </h2>
                <Link
                  href="/plants"
                  className="text-xs font-semibold text-[#2D6A4F]"
                >
                  Όλα τα φυτά ({plants.length})
                </Link>
              </div>
              <div className="space-y-2">
                {upcomingPlants.map((plant) => (
                  <Link
                    key={plant.id}
                    href={`/plants/${plant.id}`}
                    className="flex items-center justify-between rounded-2xl border border-[#E4E0D6] bg-white px-3.5 py-3 transition active:bg-[#FAF9F5]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {plant.photo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={plant.photo_url}
                          alt={plant.name}
                          className="h-11 w-11 shrink-0 rounded-xl object-cover"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E9F3EC] text-[#2D6A4F]">
                          <Sprout className="h-5 w-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#1F2923]">
                          {plant.name}
                        </p>
                        <p className="text-xs text-[#5F6F65]">
                          {formatGreekDate(plant.next_check_date)}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#F2EFE8] px-2.5 py-1 text-xs font-semibold text-[#1F2923]">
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
