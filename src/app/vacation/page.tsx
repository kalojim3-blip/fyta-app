"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Droplets,
  Loader2,
  Luggage,
  Mail,
  MapPin,
  Plus,
  Ruler,
  Share2,
  StickyNote,
} from "lucide-react";
import { useAppContext, useLuffyScreen } from "@/components/AppContext";
import {
  CartoonAllDoneScene,
  CartoonPlantIcon,
  GhibliHeaderBackdrop,
} from "@/components/GhibliScene";
import {
  addDaysToDateString,
  diffDays,
  formatGreekShortDate,
  getAthensToday,
} from "@/lib/dates";
import {
  buildVacationMailtoUrl,
  buildVacationMessage,
  buildVacationPlan,
  clampVacationDays,
  DEFAULT_VACATION_DAYS,
  MAX_VACATION_DAYS,
  MIN_VACATION_DAYS,
  VACATION_PRESET_DAYS,
} from "@/lib/vacation";

export default function VacationGuidePage() {
  const { auth, theme, plants, plantsLoaded, plantsLoading, refreshPlants } =
    useAppContext();

  useLuffyScreen("vacation");

  useEffect(() => {
    if (!plantsLoaded && !plantsLoading) {
      void refreshPlants();
    }
  }, [plantsLoaded, plantsLoading, refreshPlants]);

  const todayYmd = getAthensToday();
  const [departureDate, setDepartureDate] = useState<string>(() =>
    addDaysToDateString(getAthensToday(), 1)
  );
  const [days, setDays] = useState<number>(DEFAULT_VACATION_DAYS);
  const [includeBeforeTrip, setIncludeBeforeTrip] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState<boolean>(true);

  const safeDepartureDate = departureDate < todayYmd ? todayYmd : departureDate;
  const returnDate = addDaysToDateString(safeDepartureDate, days);
  const maxReturnDate = addDaysToDateString(safeDepartureDate, MAX_VACATION_DAYS);

  const plan = useMemo(
    () =>
      buildVacationPlan(plants, {
        todayYmd,
        departureDate: safeDepartureDate,
        days,
      }),
    [plants, todayYmd, safeDepartureDate, days]
  );

  const message = useMemo(
    () =>
      buildVacationMessage(plan, {
        includeBeforeTrip,
        ownerName: auth.currentProfile?.name,
      }),
    [plan, includeBeforeTrip, auth.currentProfile?.name]
  );

  const mailtoUrl = useMemo(
    () => buildVacationMailtoUrl(plan, message),
    [plan, message]
  );

  const copyTextToClipboard = async (text: string): Promise<boolean> => {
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
  };

  const handleCopy = async () => {
    setShareFeedback(null);
    const ok = await copyTextToClipboard(message);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } else {
      setShareFeedback(
        "Δεν έγινε αυτόματη αντιγραφή — επιλέξτε το κείμενο από την προεπισκόπηση παρακάτω."
      );
    }
  };

  const handleShare = async () => {
    setShareFeedback(null);
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "Οδηγός ποτίσματος φυτών",
          text: message,
        });
        setShareFeedback("Οι οδηγίες στάλθηκαν επιτυχώς!");
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }

    const ok = await copyTextToClipboard(message);
    if (ok) {
      setCopied(true);
      setShareFeedback(
        "Το μήνυμα αντιγράφηκε στο πρόχειρο! Κάντε επικόλληση σε Viber, WhatsApp ή Messenger."
      );
      setTimeout(() => setCopied(false), 2500);
    } else {
      setShareFeedback(
        "Επιλέξτε και αντιγράψτε το έτοιμο μήνυμα από την προεπισκόπηση παρακάτω."
      );
    }
  };

  const handleDepartureChange = (nextDeparture: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextDeparture)) return;
    setDepartureDate(nextDeparture < todayYmd ? todayYmd : nextDeparture);
  };

  const handleReturnChange = (nextReturn: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextReturn)) return;
    const rawDiff = diffDays(safeDepartureDate, nextReturn);
    setDays(clampVacationDays(Math.max(MIN_VACATION_DAYS, rawDiff)));
  };

  const loading = !plantsLoaded && plantsLoading;

  return (
    <div className="px-4 pt-5 pb-6">
      {/* Header */}
      <header className="ghibli-hero relative mb-5 overflow-hidden p-5">
        <GhibliHeaderBackdrop theme={theme} />
        <div className="relative z-10">
          <Link
            href="/plants"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border-2 border-white/50 bg-white/25 px-3 py-1 text-xs font-extrabold text-white transition active:scale-95"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Πίσω στα φυτά</span>
          </Link>
          <div className="mt-3 flex items-center gap-2.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-white/50 bg-white/25 text-white">
              <Luggage className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-white">
                Οδηγός Διακοπών
              </h1>
              <p className="text-xs font-medium text-white/95">
                Έτοιμες οδηγίες ποτίσματος ανά ημέρα με 1 πάτημα
              </p>
            </div>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 text-[var(--ink-secondary)]">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--btn-primary-bg)]" />
          <p className="mt-2 text-sm font-bold">Υπολογισμός προγράμματος...</p>
        </div>
      ) : plants.length === 0 ? (
        <div className="ghibli-card space-y-3 p-6 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[var(--border-soft)] bg-[var(--surface-tinted)]">
            <CartoonPlantIcon className="h-10 w-10" />
          </div>
          <h2 className="font-display text-lg font-extrabold text-[var(--ink-primary)]">
            Δεν έχετε προσθέσει ακόμη φυτά
          </h2>
          <p className="text-xs font-medium leading-relaxed text-[var(--ink-secondary)]">
            Προσθέστε πρώτα τα φυτά σας για να φτιάξουμε αυτόματα το πρόγραμμα
            διακοπών σας.
          </p>
          <Link
            href="/plants/new"
            className="ghibli-btn-primary inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl px-5 text-sm font-extrabold"
          >
            <Plus className="h-4 w-4" />
            <span>Προσθήκη φυτού</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {/* 1. Διάρκεια απουσίας */}
          <section className="ghibli-card space-y-3 p-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-[var(--btn-primary-bg)]" />
              <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
                Πόσες μέρες θα λείψετε;
              </h2>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {VACATION_PRESET_DAYS.map((preset) => {
                const active = days === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDays(preset)}
                    className={`min-h-[40px] rounded-xl border-2 px-1 text-xs font-extrabold transition ${
                      active
                        ? "border-[var(--btn-primary-border)] bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] shadow-2xs"
                        : "border-[var(--border-soft)] bg-[var(--surface-soft)] text-[var(--ink-primary)]"
                    }`}
                  >
                    {preset} ημ.
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="vacation-departure"
                  className="mb-1 block text-[11px] font-extrabold text-[var(--ink-secondary)]"
                >
                  Αναχώρηση
                </label>
                <input
                  id="vacation-departure"
                  type="date"
                  min={todayYmd}
                  value={safeDepartureDate}
                  onChange={(e) => handleDepartureChange(e.target.value)}
                  className="ghibli-input min-h-[44px] w-full px-2.5 text-xs font-bold"
                />
              </div>
              <div>
                <label
                  htmlFor="vacation-return"
                  className="mb-1 block text-[11px] font-extrabold text-[var(--ink-secondary)]"
                >
                  Επιστροφή
                </label>
                <input
                  id="vacation-return"
                  type="date"
                  min={addDaysToDateString(safeDepartureDate, 1)}
                  max={maxReturnDate}
                  value={returnDate}
                  onChange={(e) => handleReturnChange(e.target.value)}
                  className="ghibli-input min-h-[44px] w-full px-2.5 text-xs font-bold"
                />
              </div>
            </div>

            <div className="ghibli-soft-box flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
              <span className="font-bold text-[var(--ink-primary)]">
                {formatGreekShortDate(plan.departureDate)} –{" "}
                {formatGreekShortDate(plan.returnDate)} ({plan.daysCount}{" "}
                {plan.daysCount === 1 ? "ημέρα" : "ημέρες"})
              </span>
              <span className="rounded-full border border-[var(--btn-primary-border)]/35 bg-[var(--surface-card)] px-2.5 py-0.5 font-extrabold text-[var(--accent-text)]">
                {plan.totalWaterings === 0
                  ? "0 ποτίσματα"
                  : `${plan.totalWaterings} ${
                      plan.totalWaterings === 1 ? "πότισμα" : "ποτίσματα"
                    } · ${plan.uniquePlantsCount} ${
                      plan.uniquePlantsCount === 1 ? "φυτό" : "φυτά"
                    }`}
              </span>
            </div>
          </section>

          {/* 2. Πριν φύγετε (για τον ίδιο τον χρήστη) */}
          {plan.beforeTripItems.length > 0 && (
            <section className="ghibli-card space-y-2.5 border-[var(--accent-warm)]/45 bg-[var(--accent-warm-soft)]/35 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-extrabold text-[var(--ink-primary)]">
                    Πριν φύγετε (για εσάς · {plan.beforeTripItems.length})
                  </h2>
                  <p className="mt-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                    Αυτά τα φυτά θέλουν έλεγχο/πότισμα πριν αναχωρήσετε, ώστε να
                    κρατήσουν άνετα μέχρι τη σειρά τους.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                {plan.beforeTripItems.map((item) => (
                  <Link
                    key={`before-${item.plantId}`}
                    href={`/plants/${item.plantId}`}
                    className="flex items-center justify-between gap-2 rounded-2xl border-2 border-[var(--border-soft)] bg-[var(--surface-card)] px-3 py-2.5 transition active:translate-y-0.5"
                  >
                    <div className="min-w-0">
                      <p className="font-display truncate text-xs font-extrabold text-[var(--ink-primary)]">
                        {item.plantName}
                      </p>
                      <p className="truncate text-[11px] font-medium text-[var(--ink-secondary)]">
                        {formatGreekShortDate(item.dueDate)} · {item.locationLabel}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full border border-[var(--border-soft)] bg-[var(--surface-tinted)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-primary)]">
                      {item.amountMl} ml
                    </span>
                  </Link>
                ))}
              </div>

              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-[var(--border-soft)] bg-[var(--surface-card)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)]">
                <input
                  type="checkbox"
                  checked={includeBeforeTrip}
                  onChange={(e) => setIncludeBeforeTrip(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--btn-primary-bg)]"
                />
                <span>
                  Να μπουν και αυτά στο μήνυμα (αν δεν προλάβω να τα ποτίσω πριν
                  φύγω)
                </span>
              </label>
            </section>
          )}

          {/* 3. Πρόγραμμα ανά ημέρα (2Α) */}
          {plan.days.length === 0 ? (
            <section className="ghibli-hero relative overflow-hidden p-5 text-center">
              <GhibliHeaderBackdrop theme={theme} />
              <div className="relative z-10">
                <div className="mx-auto mb-2.5 flex h-16 w-20 items-center justify-center rounded-2xl border-2 border-white/50 bg-white/25 p-1.5">
                  <CartoonAllDoneScene className="h-12 w-16" />
                </div>
                <h2 className="font-display text-lg font-extrabold text-white">
                  Όλα τα φυτά αντέχουν όσο λείπετε!
                </h2>
                <p className="mt-1 text-xs font-medium text-white/95">
                  Κανένα φυτό δεν χρειάζεται πότισμα από{" "}
                  {formatGreekShortDate(plan.departureDate)} έως{" "}
                  {formatGreekShortDate(plan.returnDate)} — φύγετε ήσυχοι!
                </p>
              </div>
            </section>
          ) : (
            <section className="space-y-3">
              <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
                Πρόγραμμα ποτίσματος ανά ημέρα
              </h2>

              {plan.days.map((day) => (
                <div key={day.date} className="ghibli-card space-y-2.5 p-4">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--border-soft)]/70 pb-2">
                    <span className="font-display text-sm font-extrabold text-[var(--ink-primary)]">
                      {day.dateLabel}
                    </span>
                    <span className="rounded-full border border-[var(--btn-primary-border)]/35 bg-[var(--surface-tinted)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--btn-primary-bg)]">
                      {day.items.length}{" "}
                      {day.items.length === 1 ? "φυτό" : "φυτά"}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {day.items.map((item) => (
                      <div
                        key={`${day.date}-${item.plantId}-${item.occurrenceNumber}`}
                        className="ghibli-soft-box space-y-1.5 p-3"
                      >
                        <div className="flex items-center gap-2.5">
                          {item.photoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.photoUrl}
                              alt={item.plantName}
                              loading="lazy"
                              decoding="async"
                              className="h-11 w-11 shrink-0 rounded-xl border border-[var(--border-soft)] object-cover"
                            />
                          ) : (
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--surface-card)]">
                              <CartoonPlantIcon className="h-7 w-7" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-display truncate text-sm font-extrabold text-[var(--ink-primary)]">
                                {item.plantName}
                              </p>
                              {item.isRepeatDuringTrip && (
                                <span className="rounded-full border border-[var(--border-soft)] bg-[var(--surface-card)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--ink-secondary)]">
                                  ξανά
                                </span>
                              )}
                            </div>
                            <p className="flex items-center gap-1 truncate text-xs font-medium text-[var(--ink-secondary)]">
                              <MapPin className="h-3 w-3 shrink-0" />
                              <span>{item.locationLabel}</span>
                            </p>
                          </div>
                        </div>

                        <div className="space-y-1 pt-0.5 text-xs text-[var(--ink-primary)]">
                          <p className="flex items-start gap-1.5">
                            <Droplets className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-water)]" />
                            <span>
                              <strong>Νερό:</strong> {item.waterDisplay}
                            </span>
                          </p>
                          <p className="flex items-start gap-1.5">
                            <Ruler className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--btn-primary-bg)]" />
                            <span>
                              <strong>Έλεγχος:</strong> {item.checkDepthLabel}
                            </span>
                          </p>
                          {item.drainageWarning && (
                            <p className="flex items-start gap-1.5 text-[11px] font-bold text-[var(--accent-warm-text)]">
                              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                              <span>{item.drainageWarning}</span>
                            </p>
                          )}
                          {item.companionWarning && (
                            <p className="flex items-start gap-1.5 text-[11px] font-bold text-[var(--accent-warm-text)]">
                              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                              <span>{item.companionWarning}</span>
                            </p>
                          )}
                          {item.notes && (
                            <p className="flex items-start gap-1.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                              <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                              <span>{item.notes}</span>
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          )}

          {plan.notNeededPlants.length > 0 && plan.days.length > 0 && (
            <div className="ghibli-soft-box px-3.5 py-2.5 text-xs font-medium text-[var(--ink-secondary)]">
              <strong className="text-[var(--ink-primary)]">
                Δεν χρειάζονται πότισμα ({plan.notNeededPlants.length}):
              </strong>{" "}
              {plan.notNeededPlants.map((p) => p.name).join(", ")}
            </div>
          )}

          {/* 4. Αποστολή / Αντιγραφή με 1 πάτημα */}
          <section className="ghibli-card space-y-3 p-4">
            <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
              Αποστολή με 1 πάτημα
            </h2>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="ghibli-btn-primary flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold"
            >
              <Share2 className="h-4 w-4" />
              <span>Αποστολή οδηγιών (Viber / WhatsApp / Email)</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="ghibli-btn-secondary flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-extrabold"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-[var(--btn-primary-bg)]" />
                    <span>Αντιγράφηκε!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>Αντιγραφή</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={async () => {
                  const isTruncated = mailtoUrl.includes(
                    encodeURIComponent("αντιγράφηκε στο πρόχειρο")
                  );
                  if (isTruncated) {
                    const copiedOk = await copyTextToClipboard(message);
                    if (copiedOk) {
                      setShareFeedback(
                        "Επειδή ο οδηγός είναι μεγάλος, αντιγράφηκε ολόκληρος στο πρόχειρο — κάντε Επικόλληση μέσα στο email!"
                      );
                    }
                  }
                  window.location.href = mailtoUrl;
                }}
                className="ghibli-btn-surface flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-extrabold"
              >
                <Mail className="h-4 w-4" />
                <span>Άνοιγμα σε Email</span>
              </button>
            </div>

            {shareFeedback && (
              <p className="flex items-start gap-1.5 text-xs font-bold text-[var(--accent-text)]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{shareFeedback}</span>
              </p>
            )}

            <div className="pt-1">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-extrabold text-[var(--ink-secondary)]">
                  Έτοιμο μήνυμα (προεπισκόπηση)
                </span>
                <button
                  type="button"
                  onClick={() => setShowPreview((v) => !v)}
                  className="text-xs font-extrabold text-[var(--accent-text)]"
                >
                  {showPreview ? "Απόκρυψη" : "Προβολή"}
                </button>
              </div>
              {showPreview && (
                <pre className="ghibli-soft-box max-h-72 overflow-y-auto whitespace-pre-wrap break-words p-3 font-sans text-xs leading-relaxed text-[var(--ink-primary)]">
                  {message}
                </pre>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
