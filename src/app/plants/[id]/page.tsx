"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Droplets,
  Edit3,
  History,
  Loader2,
  MapPin,
  RefreshCw,
  Ruler,
  Sprout,
  Trash2,
} from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { formatGreekDate, formatGreekDateTime } from "@/lib/dates";
import {
  LOCATION_LABELS,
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
  const { refreshDueCount } = useAppContext();

  const [plant, setPlant] = useState<PlantWithMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [recalculating, setRecalculating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadPlant = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/plants/${id}`, { cache: "no-store" });
      const data = (await res.json()) as {
        plant?: PlantWithMeta;
        error?: string;
      };
      if (!res.ok || !data.plant) {
        setError(data.error || "Το φυτό δεν βρέθηκε.");
        return;
      }
      setPlant(data.plant);
    } catch {
      setError("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadPlant();
  }, [loadPlant]);

  const handleWater = async (manual: boolean) => {
    if (!plant) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/plants/${plant.id}/water`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ manual }),
      });
      const data = (await res.json()) as {
        plant?: PlantWithMeta;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.plant) {
        showToast(data.error || "Αποτυχία καταγραφής ποτίσματος.");
        return;
      }
      setPlant(data.plant);
      await refreshDueCount();
      showToast(data.message || "Καταγράφηκε!");
    } catch {
      showToast("Πρόβλημα σύνδεσης.");
    } finally {
      setBusy(false);
    }
  };

  const handleStillMoist = async () => {
    if (!plant) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/plants/${plant.id}/moist`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        plant?: PlantWithMeta;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.plant) {
        showToast(data.error || "Αποτυχία μετάθεσης.");
        return;
      }
      setPlant(data.plant);
      await refreshDueCount();
      showToast(data.message || "Μετατέθηκε ο έλεγχος.");
    } catch {
      showToast("Πρόβλημα σύνδεσης.");
    } finally {
      setBusy(false);
    }
  };

  const handleRecalculate = async () => {
    if (!plant || recalculating) return;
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
      setPlant(data.plant);
      await refreshDueCount();
      showToast(data.message || "Η φροντίδα επανυπολογίστηκε!");
    } catch {
      showToast("Πρόβλημα σύνδεσης.");
    } finally {
      setRecalculating(false);
    }
  };

  const handleDelete = async () => {
    if (!plant) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/plants/${plant.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        showToast(data.error || "Δεν ήταν δυνατή η διαγραφή.");
        setBusy(false);
        return;
      }
      await refreshDueCount();
      router.push("/plants");
      router.refresh();
    } catch {
      showToast("Πρόβλημα σύνδεσης.");
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#2D6A4F]" />
      </div>
    );
  }

  if (error || !plant) {
    return (
      <div className="px-4 pt-6">
        <div className="rounded-3xl border border-[#E4E0D6] bg-white p-6 text-center">
          <p className="text-sm font-medium text-[#C2410C]">
            {error || "Το φυτό δεν βρέθηκε."}
          </p>
          <Link
            href="/plants"
            className="mt-4 inline-flex min-h-[44px] items-center rounded-2xl bg-[#2D6A4F] px-5 text-sm font-semibold text-white"
          >
            Επιστροφή στα φυτά
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 pt-4 pb-6 space-y-4">
      <header className="flex items-center justify-between gap-2">
        <Link
          href="/"
          aria-label="Πίσω"
          className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#E4E0D6] bg-white text-[#1F2923]"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex items-center gap-2">
          <Link
            href={`/plants/${plant.id}/edit`}
            className="inline-flex h-10 items-center gap-1.5 rounded-2xl border border-[#E4E0D6] bg-white px-3.5 text-sm font-semibold text-[#1F2923]"
          >
            <Edit3 className="h-4 w-4 text-[#2D6A4F]" />
            Επεξεργασία
          </Link>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            aria-label="Διαγραφή φυτού"
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-red-200 bg-red-50 text-[#C2410C]"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </header>

      {toast && (
        <div className="rounded-2xl border border-[#B7D7C1] bg-[#E9F3EC] px-4 py-3 text-sm font-medium text-[#1B4332]">
          {toast}
        </div>
      )}

      {confirmDelete && (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-4 space-y-3">
          <p className="text-sm font-bold text-[#9A3412]">
            Σίγουρα θέλετε να διαγράψετε το φυτό «{plant.name}»;
          </p>
          <p className="text-xs text-[#9A3412]">
            Θα διαγραφεί οριστικά μαζί με το ιστορικό ποτισμάτων του.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmDelete(false)}
              className="min-h-[44px] rounded-2xl border border-[#D7D2C5] bg-white text-sm font-semibold text-[#1F2923]"
            >
              Ακύρωση
            </button>
            <button
              type="button"
              disabled={busy || recalculating}
              onClick={() => void handleDelete()}
              className="min-h-[44px] rounded-2xl bg-[#C2410C] text-sm font-bold text-white"
            >
              Ναι, διαγραφή
            </button>
          </div>
        </div>
      )}

      {/* Φωτογραφία & τίτλος */}
      <section className="overflow-hidden rounded-3xl border border-[#DCE5E0] bg-white shadow-sm">
        {plant.photo_url ? (
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={plant.photo_url}
              alt={plant.name}
              className="h-64 w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/65 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4 text-white">
              <div className="min-w-0">
                <h1 className="truncate text-2xl font-extrabold drop-shadow-xs">
                  {plant.name}
                </h1>
                <p className="text-xs font-medium text-white/90">
                  {plant.plan.profileLabel}
                </p>
              </div>
              {plant.is_due_today ? (
                <span className="shrink-0 rounded-full bg-gradient-to-r from-[#EA580C] to-[#D97706] px-3 py-1 text-xs font-bold text-white shadow-sm">
                  Για έλεγχο σήμερα
                </span>
              ) : (
                <span className="shrink-0 rounded-full bg-white/25 px-3 py-1 text-xs font-bold text-white backdrop-blur-md">
                  Σε {plant.days_until_check}{" "}
                  {plant.days_until_check === 1 ? "ημέρα" : "ημέρες"}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-gradient-to-br from-[#065F46] via-[#047857] to-[#0891B2] p-5 text-white">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-md">
                  <Sprout className="h-6 w-6" />
                </div>
                <div>
                  <h1 className="text-2xl font-extrabold">{plant.name}</h1>
                  <p className="text-xs font-medium text-white/85">
                    {plant.plan.profileLabel}
                  </p>
                </div>
              </div>
              {plant.is_due_today ? (
                <span className="shrink-0 rounded-full bg-gradient-to-r from-[#EA580C] to-[#D97706] px-3 py-1 text-xs font-bold text-white">
                  Για έλεγχο σήμερα
                </span>
              ) : (
                <span className="shrink-0 rounded-full bg-white/20 px-3 py-1 text-xs font-bold text-white backdrop-blur-md">
                  Σε {plant.days_until_check}{" "}
                  {plant.days_until_check === 1 ? "ημέρα" : "ημέρες"}
                </span>
              )}
            </div>
          </div>
        )}
        {plant.notes && (
          <div className="p-4">
            <p className="rounded-2xl bg-[#F4F6F5] px-3.5 py-2.5 text-sm text-[#3F4E46]">
              {plant.notes}
            </p>
          </div>
        )}
      </section>

      {/* Έξυπνο πρόγραμμα ποτίσματος */}
      <section className="rounded-3xl bg-gradient-to-br from-[#065F46] via-[#047857] to-[#0891B2] p-4 text-white shadow-lg space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold">
            Οδηγίες φροντίδας ({plant.plan.seasonLabel})
          </h2>
          <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold backdrop-blur-md">
            Κάθε {plant.plan.frequencyDays} ημέρες
          </span>
        </div>

        <div className="space-y-2 text-sm text-white/95">
          <div className="flex items-start gap-2.5">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-emerald-200" />
            <span>
              <strong>Επόμενος έλεγχος:</strong>{" "}
              {plant.is_due_today ? "Σήμερα" : formatGreekDate(plant.next_check_date)}
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <Ruler className="mt-0.5 h-4 w-4 shrink-0 text-emerald-200" />
            <span>
              <strong>Βάθος ελέγχου:</strong> {plant.plan.checkDepthLabel}
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <Droplets className="mt-0.5 h-4 w-4 shrink-0 text-cyan-200" />
            <span>
              <strong>Ποσότητα νερού:</strong> {plant.plan.waterDisplay}
            </span>
          </div>
        </div>

        {plant.plan.drainageTip && (
          <p className="rounded-2xl bg-amber-950/35 px-3 py-2 text-xs font-medium text-amber-100">
            {plant.plan.drainageTip}
          </p>
        )}

        {plant.plan.careTip && (
          <p className="rounded-2xl bg-white/15 px-3 py-2 text-xs font-medium text-white backdrop-blur-md">
            {plant.plan.careTip}
          </p>
        )}

        <button
          type="button"
          disabled={busy || recalculating}
          onClick={() => void handleRecalculate()}
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/15 px-3 text-xs font-bold text-white backdrop-blur-md transition active:scale-[0.98] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${recalculating ? "animate-spin" : ""}`} />
          {recalculating ? "Επανυπολογισμός φροντίδας..." : "Επανυπολογισμός φροντίδας"}
        </button>
      </section>

      {/* Ενέργειες ποτίσματος */}
      <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 space-y-2.5 shadow-xs">
        {plant.is_due_today ? (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy || recalculating}
              onClick={() => void handleWater(false)}
              className="flex min-h-[50px] items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#059669] to-[#0D9488] px-3 text-sm font-bold text-white shadow-sm shadow-emerald-700/20 transition active:scale-95 disabled:opacity-60"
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
              disabled={busy || recalculating}
              onClick={() => void handleStillMoist()}
              className="flex min-h-[50px] items-center justify-center gap-1.5 rounded-2xl border border-[#D7D2C5] bg-[#FAF9F5] px-3 text-sm font-semibold text-[#1F2923] transition active:scale-95 disabled:opacity-60"
            >
              <Clock className="h-4 w-4 text-[#D97706]" />
              Είναι ακόμα υγρό
            </button>
          </div>
        ) : null}

        <button
          type="button"
          disabled={busy || recalculating}
          onClick={() => void handleWater(true)}
          className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition active:scale-95 disabled:opacity-60 ${
            plant.is_due_today
              ? "border border-[#DCE5E0] bg-[#F4F6F5] text-[#4C5C52]"
              : "bg-gradient-to-r from-[#059669] to-[#0D9488] font-bold text-white shadow-sm shadow-emerald-700/20"
          }`}
        >
          <Droplets className="h-4 w-4" />
          Χειροκίνητο πότισμα τώρα (εκτός προγράμματος)
        </button>
      </section>

      {/* Χαρακτηριστικά γλάστρας */}
      <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 shadow-xs">
        <h2 className="mb-3 text-sm font-bold text-[#1F2923]">Στοιχεία γλάστρας</h2>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl bg-[#FAF9F5] p-3">
            <dt className="text-xs text-[#5F6F65]">Μέγεθος</dt>
            <dd className="mt-0.5 font-semibold text-[#1F2923]">
              {POT_SIZE_LABELS[plant.pot_size]}
            </dd>
          </div>
          <div className="rounded-2xl bg-[#FAF9F5] p-3">
            <dt className="text-xs text-[#5F6F65]">Υλικό</dt>
            <dd className="mt-0.5 font-semibold text-[#1F2923]">
              {POT_MATERIAL_LABELS[plant.pot_material]}
            </dd>
          </div>
          <div className="rounded-2xl bg-[#FAF9F5] p-3">
            <dt className="text-xs text-[#5F6F65]">Αποστράγγιση</dt>
            <dd className="mt-0.5 font-semibold text-[#1F2923]">
              {plant.has_drainage ? "Ναι, έχει τρύπες" : "Όχι, χωρίς τρύπες"}
            </dd>
          </div>
          <div className="rounded-2xl bg-[#FAF9F5] p-3">
            <dt className="text-xs text-[#5F6F65]">Θέση</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1 font-semibold text-[#1F2923]">
              <MapPin className="h-3.5 w-3.5 text-[#2D6A4F]" />
              {LOCATION_LABELS[plant.location]}
            </dd>
          </div>
        </dl>
      </section>

      {/* Ιστορικό τελευταίων 5 ποτισμάτων */}
      <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-4 w-4 text-[#2D6A4F]" />
          <h2 className="text-sm font-bold text-[#1F2923]">
            Τελευταία 5 ποτίσματα
          </h2>
        </div>

        {plant.recent_waterings.length === 0 ? (
          <p className="rounded-2xl bg-[#FAF9F5] px-3.5 py-3 text-xs text-[#5F6F65]">
            Δεν έχει καταγραφεί ακόμη κάποιο πότισμα για αυτό το φυτό.
          </p>
        ) : (
          <ul className="space-y-2">
            {plant.recent_waterings.slice(0, 5).map((log) => (
              <li
                key={log.id}
                className="flex items-center justify-between gap-2 rounded-2xl bg-[#FAF9F5] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#1F2923]">
                    {formatGreekDateTime(log.watered_at)}
                  </p>
                  <p className="text-[#5F6F65]">
                    {log.amount_ml
                      ? formatWaterAmount(log.amount_ml)
                      : plant.plan.waterDisplay}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    log.action === "manual_watered"
                      ? "bg-[#E0F2FE] text-[#0369A1]"
                      : "bg-[#E9F3EC] text-[#1B4332]"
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
    </div>
  );
}
