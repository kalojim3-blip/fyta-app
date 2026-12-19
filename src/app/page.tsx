"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCheck,
  ChevronRight,
  Clock,
  Droplets,
  Home,
  Loader2,
  MapPin,
  Plus,
  RotateCw,
  Ruler,
  Sparkles,
  SunSnow,
  X,
} from "lucide-react";
import { useAppContext, useLuffyScreen } from "@/components/AppContext";
import { AppGuideModal } from "@/components/AppGuideModal";
import {
  CartoonAllDoneScene,
  CartoonPlantIcon,
  GhibliHeaderBackdrop,
} from "@/components/GhibliScene";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { UndoToast } from "@/components/UndoToast";
import { WeatherAlertBanner } from "@/components/WeatherAlertBanner";
import { getAppGuideDismissedKey } from "@/lib/app-guide";
import { formatGreekDate, getAthensToday } from "@/lib/dates";
import {
  countPlantsWithoutRoom,
  extractPlantRooms,
  getDistinctRoomBadge,
  matchesRoomFilter,
  UNASSIGNED_ROOM_FILTER,
} from "@/lib/rooms";
import {
  LOCATION_LABELS,
  PlantUndoSnapshot,
  PlantWithMeta,
  resolveWeatherCity,
  WeatherAlert,
} from "@/lib/types";

export default function TodayPage() {
  const {
    auth,
    theme,
    plants,
    plantsLoading,
    plantsLoaded,
    plantsError,
    refreshPlants,
    upsertPlant,
    upsertPlants,
  } = useAppContext();
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set());
  const busyIdsRef = useRef<Set<string>>(new Set());
  const [toastState, setToastState] = useState<{
    message: string;
    undoSnapshots: PlantUndoSnapshot[] | null;
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [undoBusy, setUndoBusy] = useState(false);
  const [roomFilter, setRoomFilter] = useState<string>("all");
  const [confirmWaterAll, setConfirmWaterAll] = useState(false);
  const [wateringAll, setWateringAll] = useState(false);
  const [weatherAlert, setWeatherAlert] = useState<WeatherAlert | null>(null);
  const [weatherDismissed, setWeatherDismissed] = useState(false);
  const [guideBannerVisible, setGuideBannerVisible] = useState(false);
  const [guideModalOpen, setGuideModalOpen] = useState(false);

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

  useEffect(() => {
    if (!plantsLoaded && !plantsLoading) {
      void refreshPlants();
    }
  }, [plantsLoaded, plantsLoading, refreshPlants]);

  const handleAction = async (plantId: string, action: "water" | "moist") => {
    if (busyIdsRef.current.has(plantId) || wateringAll || undoBusy) return;
    setConfirmWaterAll(false);
    busyIdsRef.current.add(plantId);
    setBusyIds(new Set(busyIdsRef.current));
    try {
      const res = await fetch(`/api/plants/${plantId}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json()) as {
        plant?: PlantWithMeta;
        undoSnapshot?: PlantUndoSnapshot;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.plant) {
        showToast(data.error || "Κάτι πήγε στραβά.");
        return;
      }

      upsertPlant(data.plant);
      showToast(
        data.message || "Ενημερώθηκε!",
        data.undoSnapshot ? [data.undoSnapshot] : null
      );
    } catch {
      showToast("Πρόβλημα σύνδεσης.");
    } finally {
      busyIdsRef.current.delete(plantId);
      setBusyIds(new Set(busyIdsRef.current));
    }
  };

  const handleWaterAll = async (targetPlants: PlantWithMeta[]) => {
    if (
      targetPlants.length === 0 ||
      wateringAll ||
      busyIdsRef.current.size > 0 ||
      undoBusy
    ) {
      return;
    }
    setWateringAll(true);
    try {
      const res = await fetch("/api/plants/water-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plantIds: targetPlants.map((p) => p.id) }),
      });
      const data = (await res.json()) as {
        plants?: PlantWithMeta[];
        undoSnapshots?: PlantUndoSnapshot[];
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.plants) {
        showToast(data.error || "Δεν ήταν δυνατό το μαζικό πότισμα.");
        return;
      }

      upsertPlants(data.plants);
      setConfirmWaterAll(false);
      showToast(
        data.message || `Καταγράφηκε πότισμα για ${data.plants.length} φυτά!`,
        data.undoSnapshots ?? null
      );
    } catch {
      showToast("Πρόβλημα σύνδεσης.");
    } finally {
      setWateringAll(false);
    }
  };

  const handleUndo = async () => {
    const snapshots = toastState?.undoSnapshots;
    if (!snapshots || snapshots.length === 0 || undoBusy || wateringAll) return;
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
      if (!res.ok || !data.plants) {
        showToast(
          data.error || "Δεν ήταν δυνατή η αναίρεση.",
          res.status === 409 || res.status === 404 ? null : snapshots
        );
        return;
      }

      upsertPlants(data.plants);
      showToast(data.message || "Η ενέργεια αναιρέθηκε!");
    } catch {
      showToast("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά αναίρεση.", snapshots);
    } finally {
      setUndoBusy(false);
    }
  };

  const loading = !plantsLoaded && plantsLoading;
  const error = !plantsLoaded ? plantsError : null;

  const duePlants = plants.filter((p) => p.is_due_today);
  const dueRooms = extractPlantRooms(duePlants);
  const dueUnassignedCount = countPlantsWithoutRoom(duePlants);
  const visibleDuePlants = duePlants.filter((p) =>
    matchesRoomFilter(p, roomFilter)
  );
  const activeRoomName =
    roomFilter === "all"
      ? null
      : roomFilter === UNASSIGNED_ROOM_FILTER
        ? "Χωρίς δωμάτιο"
        : roomFilter;

  useEffect(() => {
    if (roomFilter !== "all" && visibleDuePlants.length === 0) {
      setRoomFilter("all");
      setConfirmWaterAll(false);
    }
  }, [roomFilter, visibleDuePlants.length]);

  const upcomingPlants = plants
    .filter((p) => !p.is_due_today)
    .sort((a, b) => a.days_until_check - b.days_until_check)
    .slice(0, 4);

  useLuffyScreen(
    loading
      ? null
      : plants.length === 0
        ? "today_empty"
        : duePlants.length === 0
          ? "today_done"
          : "today_due"
  );

  const seasonLabel = plants[0]?.plan.seasonLabel;
  const balconyPlants = plants.filter((p) => p.location === "balcony");
  const hasBalconyPlants = balconyPlants.length > 0;
  const weatherCity = resolveWeatherCity(auth.currentProfile?.weather_city);
  const activeHeatwaveForBalcony = weatherAlert?.kind === "heatwave";

  useEffect(() => {
    if (!auth.authenticated || !plantsLoaded || !hasBalconyPlants) {
      setWeatherAlert(null);
      return;
    }

    const todayKey = getAthensToday();
    const dismissKey = `fyta_weather_dismiss_${todayKey}_${weatherCity}`;
    const cacheKey = `fyta_weather_v1:${weatherCity}`;

    try {
      setWeatherDismissed(sessionStorage.getItem(dismissKey) === "1");
      const rawCached = sessionStorage.getItem(cacheKey);
      if (rawCached) {
        const parsed = JSON.parse(rawCached) as {
          savedAt?: number;
          alert?: WeatherAlert | null;
        };
        if (
          typeof parsed.savedAt === "number" &&
          Date.now() - parsed.savedAt < 60 * 60 * 1000
        ) {
          setWeatherAlert(parsed.alert ?? null);
          return;
        }
      }
    } catch {
      // Αγνοούμε σιωπηλά
    }

    let cancelled = false;
    fetch(`/api/weather?city=${encodeURIComponent(weatherCity)}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { alert?: WeatherAlert | null } | null) => {
        if (cancelled || !data) return;
        const nextAlert = data.alert ?? null;
        setWeatherAlert(nextAlert);
        try {
          sessionStorage.setItem(
            cacheKey,
            JSON.stringify({ savedAt: Date.now(), alert: nextAlert })
          );
        } catch {
          // Αγνοούμε σιωπηλά
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [auth.authenticated, plantsLoaded, hasBalconyPlants, weatherCity]);

  const handleDismissWeather = () => {
    setWeatherDismissed(true);
    try {
      const todayKey = getAthensToday();
      sessionStorage.setItem(`fyta_weather_dismiss_${todayKey}_${weatherCity}`, "1");
    } catch {
      // Αγνοούμε σιωπηλά
    }
  };

  useEffect(() => {
    if (!auth.authenticated) {
      setGuideBannerVisible(false);
      return;
    }
    try {
      const key = getAppGuideDismissedKey(auth.currentProfile?.id);
      setGuideBannerVisible(localStorage.getItem(key) !== "1");
    } catch {
      setGuideBannerVisible(true);
    }
  }, [auth.authenticated, auth.currentProfile?.id]);

  const markGuideSeen = useCallback(() => {
    setGuideBannerVisible(false);
    try {
      const key = getAppGuideDismissedKey(auth.currentProfile?.id);
      localStorage.setItem(key, "1");
    } catch {
      // Αγνοούμε σιωπηλά
    }
  }, [auth.currentProfile?.id]);

  const handleOpenGuideFromHome = () => {
    markGuideSeen();
    setGuideModalOpen(true);
  };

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
                  className="inline-flex items-center gap-1.5 rounded-full border-2 border-white/50 bg-white/25 px-3 py-1 text-xs font-bold text-white transition active:scale-95"
                >
                  <ProfileAvatar
                    icon={auth.currentProfile.avatar_icon}
                    size="xs"
                  />
                  <span>{auth.currentProfile.name}</span>
                </Link>
              )}
              {seasonLabel && (
                <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-white/40 bg-white/25 px-3 py-1 text-xs font-bold text-white">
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

      {!loading && !error && guideBannerVisible && (
        <section
          aria-label="Γρήγορος οδηγός εφαρμογής"
          className="ghibli-card mb-4 flex items-start gap-3 border-[var(--btn-primary-border)]/45 bg-[var(--surface-tinted)] p-3.5"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[var(--btn-primary-border)]/40 bg-[var(--surface-card)] text-[var(--btn-primary-bg)]">
            <BookOpen className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-sm font-extrabold leading-snug text-[var(--ink-primary)]">
              Καλώς ήρθες!
            </p>
            <p className="mt-0.5 text-xs font-medium leading-relaxed text-[var(--ink-secondary)]">
              Πάτα εδώ για να δεις τι μπορεί να κάνει η εφαρμογή.
            </p>
            <button
              type="button"
              onClick={handleOpenGuideFromHome}
              className="ghibli-btn-primary mt-2.5 inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold"
            >
              <span>Δες τι κάνει</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={markGuideSeen}
            aria-label="Κλείσιμο οδηγού καλωσορίσματος"
            className="ghibli-btn-surface flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
          >
            <X className="h-4 w-4" />
          </button>
        </section>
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
            onClick={() => void refreshPlants()}
            className="ghibli-btn-primary mt-3 min-h-[44px] rounded-2xl px-5 text-sm font-bold"
          >
            Δοκιμή ξανά
          </button>
        </div>
      ) : plants.length === 0 ? (
        <div className="ghibli-hero relative overflow-hidden p-7 text-center">
          <GhibliHeaderBackdrop theme={theme} />
          <div className="relative z-10">
            <div className="mx-auto mb-3 flex h-20 w-24 items-center justify-center rounded-3xl border-2 border-white/50 bg-white/25 p-2">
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
      ) : (
        <div className="space-y-6">
          {weatherAlert && hasBalconyPlants && !weatherDismissed && (
            <WeatherAlertBanner
              alert={weatherAlert}
              balconyPlantNames={balconyPlants.map((p) => p.name)}
              onDismiss={handleDismissWeather}
            />
          )}

          {/* Φυτά που έχουν σειρά σήμερα */}
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
                Για έλεγχο σήμερα ({duePlants.length})
              </h2>
              {visibleDuePlants.length >= 2 && (
                <button
                  type="button"
                  disabled={wateringAll || busyIds.size > 0 || undoBusy}
                  onClick={() => setConfirmWaterAll((prev) => !prev)}
                  className="ghibli-btn-primary inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold disabled:opacity-60"
                >
                  <CheckCheck className="h-4 w-4" />
                  <span>Ποτίστηκαν όλα</span>
                </button>
              )}
            </div>

            {confirmWaterAll && visibleDuePlants.length >= 2 && (
              <div className="ghibli-card mb-3.5 space-y-2.5 border-[var(--btn-primary-border)] bg-[var(--surface-tinted)] p-3.5">
                <p className="font-display text-sm font-extrabold text-[var(--ink-primary)]">
                  Σίγουρα ποτίστηκαν και τα {visibleDuePlants.length} φυτά
                  {activeRoomName ? ` (${activeRoomName})` : ""};
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={wateringAll}
                    onClick={() => setConfirmWaterAll(false)}
                    className="ghibli-btn-surface min-h-[40px] rounded-xl text-xs font-bold"
                  >
                    Ακύρωση
                  </button>
                  <button
                    type="button"
                    disabled={wateringAll || busyIds.size > 0 || undoBusy}
                    onClick={() => void handleWaterAll(visibleDuePlants)}
                    className="ghibli-btn-primary flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold disabled:opacity-60"
                  >
                    {wateringAll ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCheck className="h-4 w-4" />
                    )}
                    <span>Ναι, ποτίστηκαν όλα</span>
                  </button>
                </div>
              </div>
            )}

            {dueRooms.length >= 1 && (
              <div className="mb-3 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setRoomFilter("all");
                    setConfirmWaterAll(false);
                  }}
                  className={`min-h-[34px] rounded-full px-3 text-xs font-extrabold transition ${
                    roomFilter === "all"
                      ? "ghibli-btn-primary"
                      : "ghibli-btn-surface text-[var(--ink-secondary)]"
                  }`}
                >
                  Όλα ({duePlants.length})
                </button>
                {dueRooms.map((item) => {
                  const active =
                    roomFilter !== "all" &&
                    roomFilter !== UNASSIGNED_ROOM_FILTER &&
                    roomFilter.toLocaleLowerCase("el-GR") ===
                      item.room.toLocaleLowerCase("el-GR");
                  return (
                    <button
                      key={item.room}
                      type="button"
                      onClick={() => {
                        setRoomFilter(item.room);
                        setConfirmWaterAll(false);
                      }}
                      className={`min-h-[34px] rounded-full px-3 text-xs font-extrabold transition ${
                        active
                          ? "ghibli-btn-primary"
                          : "ghibli-btn-surface text-[var(--ink-secondary)]"
                      }`}
                    >
                      {item.room} ({item.count})
                    </button>
                  );
                })}
                {dueUnassignedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setRoomFilter(UNASSIGNED_ROOM_FILTER);
                      setConfirmWaterAll(false);
                    }}
                    className={`min-h-[34px] rounded-full px-3 text-xs font-extrabold transition ${
                      roomFilter === UNASSIGNED_ROOM_FILTER
                        ? "ghibli-btn-primary"
                        : "ghibli-btn-surface text-[var(--ink-secondary)]"
                    }`}
                  >
                    Χωρίς δωμάτιο ({dueUnassignedCount})
                  </button>
                )}
              </div>
            )}

            {duePlants.length === 0 ? (
              <div className="ghibli-hero relative overflow-hidden p-6 text-center">
                <GhibliHeaderBackdrop theme={theme} />
                <div className="relative z-10">
                  <div className="mx-auto flex h-20 w-24 items-center justify-center rounded-3xl border-2 border-white/50 bg-white/25 p-1.5">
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
            ) : (
              <div className="space-y-4">
                {visibleDuePlants.map((plant) => {
                  const isBusy = busyIds.has(plant.id) || wateringAll || undoBusy;
                  const overdueDays = Math.abs(plant.days_until_check);
                  const roomBadge = getDistinctRoomBadge(plant.location, plant.room);
                  return (
                    <article
                      key={plant.id}
                      className="ghibli-card animate-card-pop overflow-hidden"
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
                            loading="lazy"
                            decoding="async"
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
                            {roomBadge && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-soft)] bg-[var(--surface-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink-primary)]">
                                <Home className="h-3 w-3 text-[var(--btn-primary-bg)]" />
                                {roomBadge}
                              </span>
                            )}
                            {plant.plan.isCompanionPot && (
                              <span className="rounded-full border border-[var(--btn-primary-border)]/40 bg-[var(--surface-tinted)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--ink-primary)]">
                                2 φυτά μαζί
                              </span>
                            )}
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
                        {plant.plan.isCompanionPot &&
                          plant.plan.companionCompatibility === "incompatible" &&
                          plant.plan.companionAdvice && (
                            <p className="text-[11px] font-bold text-[var(--accent-warm-text)]">
                              2 φυτά με αντίθετες ανάγκες — προτείνεται διαχωρισμός.
                            </p>
                          )}
                        {plant.plan.fertilizingTip &&
                          !(plant.location === "balcony" && activeHeatwaveForBalcony) && (
                            <div className="flex items-start gap-2 text-[var(--ink-primary)]">
                              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-leaf)]" />
                              <span>
                                <strong>Λίπανση:</strong> {plant.plan.fertilizingTip}
                              </span>
                            </div>
                          )}
                        {plant.plan.rotationTip && (
                          <div className="flex items-start gap-2 text-[var(--ink-primary)]">
                            <RotateCw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--btn-primary-bg)]" />
                            <span>
                              <strong>Περιστροφή:</strong> {plant.plan.rotationTip}
                            </span>
                          </div>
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
                  className="text-xs font-extrabold text-[var(--accent-text)]"
                >
                  Όλα τα φυτά ({plants.length})
                </Link>
              </div>
              <div className="space-y-2.5">
                {upcomingPlants.map((plant) => {
                  const roomBadge = getDistinctRoomBadge(plant.location, plant.room);
                  return (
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
                            loading="lazy"
                            decoding="async"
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
                          <p className="truncate text-xs font-medium text-[var(--ink-secondary)]">
                            {formatGreekDate(plant.next_check_date)}
                            {roomBadge ? ` · ${roomBadge}` : ""}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full border border-[var(--border-soft)] bg-[var(--surface-soft)] px-2.5 py-1 text-xs font-bold text-[var(--ink-primary)]">
                        σε {plant.days_until_check}{" "}
                        {plant.days_until_check === 1 ? "ημέρα" : "ημέρες"}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      <AppGuideModal
        open={guideModalOpen}
        onClose={() => setGuideModalOpen(false)}
        source="home"
      />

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
