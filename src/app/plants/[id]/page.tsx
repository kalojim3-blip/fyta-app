"use client";

import React, { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Clock,
  Droplets,
  Edit3,
  History,
  Home,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCw,
  Ruler,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { CartoonPlantIcon, GhibliHeaderBackdrop } from "@/components/GhibliScene";
import { PlantDoctorSection } from "@/components/PlantDoctorSection";
import { UndoToast } from "@/components/UndoToast";
import { formatGreekDate, formatGreekDateTime } from "@/lib/dates";
import { getDistinctRoomBadge } from "@/lib/rooms";
import {
  LOCATION_LABELS,
  PlantUndoSnapshot,
  PlantWithMeta,
  POT_MATERIAL_LABELS,
  POT_SIZE_LABELS,
} from "@/lib/types";
import { formatWaterAmount } from "@/lib/watering";

export default function PlantDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { theme, plants, upsertPlant, removePlant } = useAppContext();

  const cachedPlant = plants.find((p) => p.id === id) ?? null;
  const [fetchedPlant, setFetchedPlant] = useState<PlantWithMeta | null>(null);
  const [loading, setLoading] = useState(() => !cachedPlant);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [doctorBusy, setDoctorBusy] = useState(false);
  const [undoBusy, setUndoBusy] = useState(false);
  const [toastState, setToastState] = useState<{
    message: string;
    undoSnapshots: PlantUndoSnapshot[] | null;
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deletingRef = useRef(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const plant = cachedPlant ?? fetchedPlant;

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToastState(null);
  }, []);

  const showToast = useCallback(
    (msg: string, undoSnapshots: PlantUndoSnapshot[] | null = null) => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      setToastState({ message: msg, undoSnapshots });
      const duration = undoSnapshots && undoSnapshots.length > 0 ? 8000 : 3500;
      toastTimerRef.current = setTimeout(() => {
        setToastState(null);
        toastTimerRef.current = null;
      }, duration);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const loadPlant = useCallback(
    async (silent: boolean) => {
      if (deletingRef.current) return;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const res = await fetch(`/api/plants/${id}`, { cache: "no-store" });
        const data = (await res.json().catch(() => ({}))) as {
          plant?: PlantWithMeta;
          error?: string;
        };
        if (deletingRef.current) return;
        if (!res.ok || !data.plant) {
          if (!silent) {
            setError(data.error || "Το φυτό δεν βρέθηκε.");
          }
          return;
        }
        setFetchedPlant(data.plant);
        upsertPlant(data.plant);
      } catch {
        if (!silent && !deletingRef.current) {
          setError("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά.");
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [id, upsertPlant]
  );

  useEffect(() => {
    if (deletingRef.current) return;
    if (cachedPlant) {
      setLoading(false);
    }
    void loadPlant(Boolean(cachedPlant));
  }, [id, loadPlant]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleWater = async (manual: boolean) => {
    if (!plant || busy || recalculating || doctorBusy || undoBusy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/plants/${plant.id}/water`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ manual }),
      });
      const data = (await res.json()) as {
        plant?: PlantWithMeta;
        undoSnapshot?: PlantUndoSnapshot;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.plant) {
        showToast(data.error || "Αποτυχία καταγραφής ποτίσματος.");
        return;
      }
      setFetchedPlant(data.plant);
      upsertPlant(data.plant);
      showToast(
        data.message || "Καταγράφηκε!",
        data.undoSnapshot ? [data.undoSnapshot] : null
      );
    } catch {
      showToast("Πρόβλημα σύνδεσης.");
    } finally {
      setBusy(false);
    }
  };

  const handleStillMoist = async () => {
    if (!plant || busy || recalculating || doctorBusy || undoBusy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/plants/${plant.id}/moist`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        plant?: PlantWithMeta;
        undoSnapshot?: PlantUndoSnapshot;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.plant) {
        showToast(data.error || "Αποτυχία μετάθεσης.");
        return;
      }
      setFetchedPlant(data.plant);
      upsertPlant(data.plant);
      showToast(
        data.message || "Μετατέθηκε ο έλεγχος.",
        data.undoSnapshot ? [data.undoSnapshot] : null
      );
    } catch {
      showToast("Πρόβλημα σύνδεσης.");
    } finally {
      setBusy(false);
    }
  };

  const handleRecalculate = async () => {
    if (!plant || busy || recalculating || doctorBusy || undoBusy) return;
    setRecalculating(true);
    try {
      const res = await fetch(`/api/plants/${plant.id}/recalculate`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        plant?: PlantWithMeta;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.plant) {
        showToast(data.error || "Δεν ήταν δυνατός ο επανυπολογισμός φροντίδας.");
        return;
      }
      setFetchedPlant(data.plant);
      upsertPlant(data.plant);
      showToast(data.message || "Η φροντίδα επανυπολογίστηκε!");
    } catch {
      showToast("Πρόβλημα σύνδεσης.");
    } finally {
      setRecalculating(false);
    }
  };

  const handleDelete = async () => {
    if (!plant || busy || recalculating || doctorBusy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/plants/${plant.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        showToast(data.error || "Δεν ήταν δυνατή η διαγραφή.");
        setBusy(false);
        return;
      }
      deletingRef.current = true;
      router.replace("/plants");
      removePlant(plant.id);
    } catch {
      showToast("Πρόβλημα σύνδεσης.");
      setBusy(false);
    }
  };

  const handleUndo = async () => {
    const snapshots = toastState?.undoSnapshots;
    if (!snapshots || snapshots.length === 0 || undoBusy || busy || recalculating) return;
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setUndoBusy(true);
    try {
      const res = await fetch("/api/plants/undo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ snapshots }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        plants?: PlantWithMeta[];
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.plants || data.plants.length === 0) {
        showToast(
          data.error || "Δεν ήταν δυνατή η αναίρεση.",
          res.status === 409 || res.status === 404 ? null : snapshots
        );
        return;
      }
      const restored = data.plants[0];
      setFetchedPlant(restored);
      upsertPlant(restored);
      showToast(data.message || "Η ενέργεια αναιρέθηκε!");
    } catch {
      showToast("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά αναίρεση.", snapshots);
    } finally {
      setUndoBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[var(--btn-primary-bg)]" />
      </div>
    );
  }

  if (error || !plant) {
    return (
      <div className="px-4 pt-6">
        <div className="ghibli-card p-6 text-center">
          <p className="text-sm font-bold text-[var(--accent-warm-text)]">
            {error || "Το φυτό δεν βρέθηκε."}
          </p>
          <Link
            href="/plants"
            className="ghibli-btn-primary mt-4 inline-flex min-h-[44px] items-center rounded-2xl px-5 text-sm font-bold"
          >
            Επιστροφή στα φυτά
          </Link>
        </div>
      </div>
    );
  }

  const roomBadge = getDistinctRoomBadge(plant.location, plant.room);
  const overdueDays = Math.abs(plant.days_until_check);
  const primaryDisplayName = (() => {
    const recognized = plant.care_profile?.recognizedSpecies?.trim();
    const comp = plant.plan.companionPlantName?.trim();
    if (!recognized) return plant.name;
    if (comp && recognized.includes("&")) {
      const idx = recognized.indexOf("&");
      if (idx > 0) return recognized.slice(0, idx).trim();
    }
    return recognized;
  })();

  return (
    <div className="space-y-4 px-4 pt-4 pb-6">
      <header className="flex items-center justify-between gap-2">
        <Link
          href="/"
          aria-label="Πίσω"
          className="ghibli-btn-surface flex h-10 w-10 items-center justify-center rounded-2xl"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href={`/plants/${plant.id}/edit`}
            className="ghibli-btn-surface inline-flex h-10 items-center gap-1.5 rounded-2xl px-3.5 text-sm font-bold"
          >
            <Edit3 className="h-4 w-4 text-[var(--btn-primary-bg)]" />
            Επεξεργασία
          </Link>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            aria-label="Διαγραφή φυτού"
            className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[var(--accent-warm)]/45 bg-[var(--accent-warm-soft)] text-[var(--accent-warm-text)] shadow-[0_3px_0_rgba(140,49,26,0.2)] transition active:translate-y-0.5"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </header>

      {confirmDelete && (
        <div className="ghibli-card space-y-3 border-[var(--accent-warm)] bg-[var(--accent-warm-soft)] p-4">
          <p className="font-display text-sm font-extrabold text-[var(--accent-warm-text)]">
            Σίγουρα θέλετε να διαγράψετε το φυτό «{plant.name}»;
          </p>
          <p className="text-xs font-medium text-[var(--accent-warm-text)]">
            Θα διαγραφεί οριστικά μαζί με το ιστορικό ποτισμάτων του.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmDelete(false)}
              className="ghibli-btn-surface min-h-[44px] rounded-2xl text-sm font-bold"
            >
              Ακύρωση
            </button>
            <button
              type="button"
              disabled={busy || recalculating || doctorBusy}
              onClick={() => void handleDelete()}
              className="min-h-[44px] rounded-2xl border-2 border-[#7A1E12] bg-[var(--accent-warm)] text-sm font-extrabold text-white shadow-[0_3px_0_#7A1E12] transition active:translate-y-0.5 disabled:opacity-60"
            >
              Ναι, διαγραφή
            </button>
          </div>
        </div>
      )}

      {/* Φωτογραφία & τίτλος */}
      <section className="ghibli-card overflow-hidden">
        {plant.photo_url ? (
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={plant.photo_url}
              alt={plant.name}
              className="h-64 w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4 text-white">
              <div className="min-w-0">
                <h1 className="font-display truncate text-2xl font-extrabold drop-shadow-xs">
                  {plant.name}
                </h1>
                <p className="text-xs font-semibold text-white/95">
                  {plant.plan.isCompanionPot ? "2 φυτά μαζί · " : ""}
                  {plant.plan.profileLabel}
                  {roomBadge ? ` · ${roomBadge}` : ""}
                </p>
              </div>
              {plant.is_overdue ? (
                <span className="shrink-0 rounded-full border border-white/40 bg-gradient-to-r from-[var(--accent-warm)] to-[var(--accent-warm-to)] px-3 py-1 text-xs font-extrabold text-white shadow-sm">
                  Καθυστέρηση {overdueDays}{" "}
                  {overdueDays === 1 ? "ημέρα" : "ημέρες"}
                </span>
              ) : plant.is_due_today ? (
                <span className="shrink-0 rounded-full border border-white/40 bg-gradient-to-r from-[var(--accent-warm)] to-[var(--accent-warm-to)] px-3 py-1 text-xs font-extrabold text-white shadow-sm">
                  Για έλεγχο σήμερα
                </span>
              ) : (
                <span className="shrink-0 rounded-full border border-white/40 bg-black/45 px-3 py-1 text-xs font-extrabold text-white">
                  Σε {plant.days_until_check}{" "}
                  {plant.days_until_check === 1 ? "ημέρα" : "ημέρες"}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="relative overflow-hidden bg-gradient-to-br from-[var(--hero-from)] via-[var(--hero-via)] to-[var(--hero-to)] p-5 text-white">
            <GhibliHeaderBackdrop theme={theme} />
            <div className="relative z-10 flex items-start justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-white/50 bg-white/25">
                  <CartoonPlantIcon className="h-10 w-10" />
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="font-display break-words text-2xl font-extrabold">
                    {plant.name}
                  </h1>
                  <p className="text-xs font-semibold text-white/90">
                    {plant.plan.isCompanionPot ? "2 φυτά μαζί · " : ""}
                    {plant.plan.profileLabel}
                    {roomBadge ? ` · ${roomBadge}` : ""}
                  </p>
                </div>
              </div>
              {plant.is_overdue ? (
                <span className="shrink-0 rounded-full border border-white/40 bg-gradient-to-r from-[var(--accent-warm)] to-[var(--accent-warm-to)] px-3 py-1 text-xs font-extrabold text-white">
                  Καθυστέρηση {overdueDays}{" "}
                  {overdueDays === 1 ? "ημέρα" : "ημέρες"}
                </span>
              ) : plant.is_due_today ? (
                <span className="shrink-0 rounded-full border border-white/40 bg-gradient-to-r from-[var(--accent-warm)] to-[var(--accent-warm-to)] px-3 py-1 text-xs font-extrabold text-white">
                  Για έλεγχο σήμερα
                </span>
              ) : (
                <span className="shrink-0 rounded-full border border-white/40 bg-white/25 px-3 py-1 text-xs font-extrabold text-white">
                  Σε {plant.days_until_check}{" "}
                  {plant.days_until_check === 1 ? "ημέρα" : "ημέρες"}
                </span>
              )}
            </div>
          </div>
        )}
        {plant.notes && (
          <div className="p-4">
            <p className="ghibli-soft-box px-3.5 py-2.5 text-sm font-medium text-[var(--ink-primary)]">
              {plant.notes}
            </p>
          </div>
        )}
      </section>

      {/* Έξυπνο πρόγραμμα ποτίσματος */}
      <section className="ghibli-hero relative overflow-hidden p-4 space-y-3">
        <GhibliHeaderBackdrop theme={theme} />
        <div className="relative z-10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-extrabold text-white">
              Οδηγίες φροντίδας ({plant.plan.seasonLabel})
            </h2>
            <span className="rounded-full border border-white/40 bg-white/25 px-2.5 py-0.5 text-xs font-extrabold">
              Κάθε {plant.plan.frequencyDays}{" "}
              {plant.plan.frequencyDays === 1 ? "ημέρα" : "ημέρες"}
            </span>
          </div>

          <div className="space-y-2 text-sm text-white">
            <div className="flex items-start gap-2.5">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#FFF2A6]" />
              <span>
                <strong>Επόμενος έλεγχος:</strong>{" "}
                {plant.is_overdue
                  ? `Καθυστέρηση ${overdueDays} ${overdueDays === 1 ? "ημέρα" : "ημέρες"}`
                  : plant.is_due_today
                    ? "Σήμερα"
                    : formatGreekDate(plant.next_check_date)}
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <Ruler className="mt-0.5 h-4 w-4 shrink-0 text-[#FFF2A6]" />
              <span>
                <strong>Βάθος ελέγχου:</strong> {plant.plan.checkDepthLabel}
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <Droplets className="mt-0.5 h-4 w-4 shrink-0 text-[#B8EBFF]" />
              <span>
                <strong>Ποσότητα νερού:</strong> {plant.plan.waterDisplay}
              </span>
            </div>
            {plant.plan.fertilizingSchedule && (
              <div className="flex items-start gap-2.5">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#FFF2A6]" />
                <span>
                  <strong>Λίπανση:</strong>{" "}
                  {plant.plan.fertilizingTip || plant.plan.fertilizingSchedule}
                </span>
              </div>
            )}
            {plant.plan.rotationSchedule && (
              <div className="flex items-start gap-2.5">
                <RotateCw className="mt-0.5 h-4 w-4 shrink-0 text-[#B8EBFF]" />
                <span>
                  <strong>Περιστροφή:</strong> {plant.plan.rotationSchedule}
                </span>
              </div>
            )}
          </div>

          {plant.plan.drainageTip && (
            <p className="rounded-2xl border border-white/30 bg-black/25 px-3 py-2 text-xs font-semibold text-[#FFEAB0]">
              {plant.plan.drainageTip}
            </p>
          )}

          {plant.plan.isCompanionPot && plant.plan.companionAdvice && (
            <div
              className={`flex items-start gap-2 rounded-2xl border px-3 py-2 text-xs font-semibold ${
                plant.plan.companionCompatibility === "incompatible"
                  ? "border-red-300/60 bg-red-950/60 text-[#FFD9D4]"
                  : "border-white/35 bg-black/25 text-[#FFF2A6]"
              }`}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{plant.plan.companionAdvice}</span>
            </div>
          )}

          {plant.plan.careTip && (
            <p className="rounded-2xl border border-white/35 bg-white/25 px-3 py-2 text-xs font-semibold text-white">
              {plant.plan.careTip}
            </p>
          )}

          <button
            type="button"
            disabled={busy || recalculating || doctorBusy || undoBusy}
            onClick={() => void handleRecalculate()}
            className="ghibli-btn-surface flex min-h-[42px] w-full items-center justify-center gap-2 rounded-2xl px-3 text-xs font-extrabold disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${recalculating ? "animate-spin" : ""}`} />
            {recalculating ? "Επανυπολογισμός φροντίδας..." : "Επανυπολογισμός φροντίδας"}
          </button>
        </div>
      </section>

      {/* Ενέργειες ποτίσματος */}
      <section className="ghibli-card space-y-2.5 p-4">
        {plant.is_due_today ? (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy || recalculating || doctorBusy || undoBusy}
              onClick={() => void handleWater(false)}
              className="ghibli-btn-primary flex min-h-[50px] items-center justify-center gap-1.5 rounded-2xl px-3 text-sm font-extrabold disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Droplets className="h-4 w-4" />
              )}
              Ποτίστηκε
            </button>
            <button
              type="button"
              disabled={busy || recalculating || doctorBusy || undoBusy}
              onClick={() => void handleStillMoist()}
              className="ghibli-btn-secondary flex min-h-[50px] items-center justify-center gap-1.5 rounded-2xl px-2.5 text-center text-xs font-extrabold leading-tight sm:text-sm disabled:opacity-60"
            >
              <Clock className="h-4 w-4 shrink-0 text-[var(--accent-warm-text)]" />
              <span>Έχει ακόμα υγρασία</span>
            </button>
          </div>
        ) : null}

        <button
          type="button"
          disabled={busy || recalculating || doctorBusy || undoBusy}
          onClick={() => void handleWater(true)}
          className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold disabled:opacity-60 ${
            plant.is_due_today ? "ghibli-btn-surface" : "ghibli-btn-primary"
          }`}
        >
          <Droplets className="h-4 w-4" />
          Χειροκίνητο πότισμα τώρα (εκτός προγράμματος)
        </button>
      </section>

      {/* Γιατρός Φυτών */}
      <PlantDoctorSection
        plant={plant}
        disabled={busy || recalculating || undoBusy}
        onBusyChange={setDoctorBusy}
        onPlantUpdated={(updated) => {
          setFetchedPlant(updated);
          upsertPlant(updated);
        }}
        onNotify={(msg) => showToast(msg)}
      />

      {/* Χαρακτηριστικά γλάστρας */}
      <section className="ghibli-card p-4">
        <h2 className="font-display mb-3 text-sm font-extrabold text-[var(--ink-primary)]">
          Στοιχεία γλάστρας
        </h2>
        <dl className="grid grid-cols-2 gap-2.5 text-sm">
          <div className="ghibli-soft-box p-3">
            <dt className="text-xs font-medium text-[var(--ink-secondary)]">Μέγεθος</dt>
            <dd className="mt-0.5 font-bold text-[var(--ink-primary)]">
              {POT_SIZE_LABELS[plant.pot_size]}
            </dd>
          </div>
          <div className="ghibli-soft-box p-3">
            <dt className="text-xs font-medium text-[var(--ink-secondary)]">Υλικό</dt>
            <dd className="mt-0.5 font-bold text-[var(--ink-primary)]">
              {POT_MATERIAL_LABELS[plant.pot_material]}
            </dd>
          </div>
          <div className="ghibli-soft-box p-3">
            <dt className="text-xs font-medium text-[var(--ink-secondary)]">Αποστράγγιση</dt>
            <dd className="mt-0.5 font-bold text-[var(--ink-primary)]">
              {plant.has_drainage ? "Ναι, έχει τρύπες" : "Όχι, χωρίς τρύπες"}
            </dd>
          </div>
          <div className="ghibli-soft-box p-3">
            <dt className="text-xs font-medium text-[var(--ink-secondary)]">Θέση</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1 font-bold text-[var(--ink-primary)]">
              <MapPin className="h-3.5 w-3.5 text-[var(--btn-primary-bg)]" />
              {LOCATION_LABELS[plant.location]}
            </dd>
          </div>
          {plant.plan.isCompanionPot && plant.plan.companionPlantName && (
            <div className="ghibli-soft-box col-span-2 p-3">
              <dt className="text-xs font-medium text-[var(--ink-secondary)]">
                Σύνθεση (2 φυτά μαζί)
              </dt>
              <dd className="mt-0.5 font-bold text-[var(--ink-primary)]">
                {primaryDisplayName} &amp; {plant.plan.companionPlantName}
              </dd>
            </div>
          )}
          {plant.room && (
            <div className="ghibli-soft-box col-span-2 p-3">
              <dt className="text-xs font-medium text-[var(--ink-secondary)]">
                Δωμάτιο / Σημείο
              </dt>
              <dd className="mt-0.5 inline-flex items-center gap-1.5 font-bold text-[var(--ink-primary)]">
                <Home className="h-3.5 w-3.5 text-[var(--btn-primary-bg)]" />
                {plant.room}
              </dd>
            </div>
          )}
        </dl>
      </section>

      {/* Ιστορικό τελευταίων 5 ποτισμάτων */}
      <section className="ghibli-card p-4">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-4 w-4 text-[var(--btn-primary-bg)]" />
          <h2 className="font-display text-sm font-extrabold text-[var(--ink-primary)]">
            Τελευταία 5 ποτίσματα
          </h2>
        </div>

        {plant.recent_waterings.length === 0 ? (
          <p className="ghibli-soft-box px-3.5 py-3 text-xs font-medium text-[var(--ink-secondary)]">
            Δεν έχει καταγραφεί ακόμη κάποιο πότισμα για αυτό το φυτό.
          </p>
        ) : (
          <ul className="space-y-2">
            {plant.recent_waterings.slice(0, 5).map((log) => (
              <li
                key={log.id}
                className="ghibli-soft-box flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-bold text-[var(--ink-primary)]">
                    {formatGreekDateTime(log.watered_at)}
                  </p>
                  <p className="font-medium text-[var(--ink-secondary)]">
                    {log.amount_ml
                      ? formatWaterAmount(log.amount_ml)
                      : plant.plan.waterDisplay}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    log.action === "manual_watered"
                      ? "border-[var(--accent-water)]/40 bg-[var(--accent-water-soft)] text-[var(--ink-primary)]"
                      : "border-[var(--btn-primary-border)]/40 bg-[var(--surface-tinted)] text-[var(--ink-primary)]"
                  }`}
                >
                  {log.action === "manual_watered"
                    ? "Εκτός προγράμματος"
                    : "Κανονικό"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <UndoToast
        message={toastState?.message ?? null}
        canUndo={Boolean(toastState?.undoSnapshots?.length)}
        undoBusy={undoBusy}
        onUndo={() => void handleUndo()}
        onDismiss={dismissToast}
      />
    </div>
  );
}
