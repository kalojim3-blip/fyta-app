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
              disabled={busy}
              onClick={() => void handleDelete()}
              className="min-h-[44px] rounded-2xl bg-[#C2410C] text-sm font-bold text-white"
            >
              Ναι, διαγραφή
            </button>
          </div>
        </div>
      )}

      {/* Φωτογραφία & τίτλος */}
      <section className="overflow-hidden rounded-3xl border border-[#E4E0D6] bg-white shadow-xs">
        {plant.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={plant.photo_url}
            alt={plant.name}
            className="h-60 w-full object-cover"
          />
        ) : (
          <div className="flex h-40 w-full items-center justify-center bg-[#E9F3EC] text-[#2D6A4F]">
            <Sprout className="h-14 w-14" />
          </div>
        )}
        <div className="p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="text-2xl font-bold text-[#1F2923]">{plant.name}</h1>
              <p className="mt-0.5 text-xs font-medium text-[#5F6F65]">
                {plant.plan.profileLabel}
              </p>
            </div>
            {plant.is_due_today ? (
              <span className="shrink-0 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-bold text-[#B45309]">
                Για έλεγχο σήμερα
              </span>
            ) : (
              <span className="shrink-0 rounded-full bg-[#E9F3EC] px-3 py-1 text-xs font-bold text-[#1B4332]">
                Σε {plant.days_until_check}{" "}
                {plant.days_until_check === 1 ? "ημέρα" : "ημέρες"}
              </span>
            )}
          </div>

          {plant.notes && (
            <p className="mt-3 rounded-2xl bg-[#FAF9F5] px-3.5 py-2.5 text-sm text-[#4C5C52]">
              {plant.notes}
            </p>
          )}
        </div>
      </section>

      {/* Έξυπνο πρόγραμμα ποτίσματος */}
      <section className="rounded-3xl border border-[#C6DEC9] bg-[#E9F3EC] p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#1B4332]">
            Οδηγίες φροντίδας ({plant.plan.seasonLabel})
          </h2>
          <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-[#1B4332]">
            Κάθε {plant.plan.frequencyDays} ημέρες
          </span>
        </div>

        <div className="space-y-2 text-sm text-[#1F2923]">
          <div className="flex items-start gap-2.5">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#2D6A4F]" />
            <span>
              <strong>Επόμενος έλεγχος:</strong>{" "}
              {plant.is_due_today ? "Σήμερα" : formatGreekDate(plant.next_check_date)}
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <Ruler className="mt-0.5 h-4 w-4 shrink-0 text-[#2D6A4F]" />
            <span>
              <strong>Βάθος ελέγχου:</strong> {plant.plan.checkDepthLabel}
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <Droplets className="mt-0.5 h-4 w-4 shrink-0 text-[#0284C7]" />
            <span>
              <strong>Ποσότητα νερού:</strong> {plant.plan.waterDisplay}
            </span>
          </div>
        </div>

        {plant.plan.drainageTip && (
          <p className="rounded-2xl bg-white/70 px-3 py-2 text-xs font-medium text-[#B45309]">
            {plant.plan.drainageTip}
          </p>
        )}
      </section>

      {/* Ενέργειες ποτίσματος */}
      <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 space-y-2.5 shadow-xs">
        {plant.is_due_today ? (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleWater(false)}
              className="flex min-h-[50px] items-center justify-center gap-1.5 rounded-2xl bg-[#2D6A4F] px-3 text-sm font-bold text-white transition active:scale-95 disabled:opacity-60"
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
              disabled={busy}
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
          disabled={busy}
          onClick={() => void handleWater(true)}
          className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition active:scale-95 disabled:opacity-60 ${
            plant.is_due_today
              ? "border border-[#E4E0D6] bg-[#FAF9F5] text-[#4C5C52]"
              : "bg-[#2D6A4F] font-bold text-white"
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
