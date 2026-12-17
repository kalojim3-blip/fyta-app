"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Home, Loader2, Luggage, MapPin, Plus, Search } from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { CartoonPlantIcon } from "@/components/GhibliScene";
import { formatGreekDate } from "@/lib/dates";
import {
  countPlantsWithoutRoom,
  extractPlantRooms,
  getDistinctRoomBadge,
  matchesRoomFilter,
  UNASSIGNED_ROOM_FILTER,
} from "@/lib/rooms";
import {
  LOCATION_LABELS,
  PlantLocation,
  POT_SIZE_OPTIONS,
} from "@/lib/types";

import { normalizePlantName } from "@/lib/watering";

export default function PlantsListPage() {
  const {
    plants,
    plantsLoading,
    plantsLoaded,
    plantsError,
    refreshPlants,
  } = useAppContext();
  const [query, setQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState<"all" | PlantLocation>("all");
  const [roomFilter, setRoomFilter] = useState<string>("all");

  useEffect(() => {
    if (!plantsLoaded && !plantsLoading) {
      void refreshPlants();
    }
  }, [plantsLoaded, plantsLoading, refreshPlants]);

  const loading = !plantsLoaded && plantsLoading;
  const error = !plantsLoaded ? plantsError : null;

  const availableRooms = extractPlantRooms(plants);
  const unassignedCount = countPlantsWithoutRoom(plants);

  const normalizedQuery = normalizePlantName(query);
  const filtered = plants.filter((p) => {
    const matchesQuery =
      normalizedQuery === "" ||
      normalizePlantName(p.name).includes(normalizedQuery) ||
      normalizePlantName(p.care_profile?.companionPlant?.name ?? "").includes(
        normalizedQuery
      ) ||
      normalizePlantName(p.room ?? "").includes(normalizedQuery) ||
      normalizePlantName(p.notes ?? "").includes(normalizedQuery);
    const matchesLocation =
      locationFilter === "all" || p.location === locationFilter;
    const matchesRoom = matchesRoomFilter(p, roomFilter);
    return matchesQuery && matchesLocation && matchesRoom;
  });

  const potLabelMap = Object.fromEntries(
    POT_SIZE_OPTIONS.map((o) => [o.value, o.label])
  );

  return (
    <div className="px-4 pt-5 pb-6">
      <header className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink-primary)]">
            Όλα τα φυτά
          </h1>
          <p className="text-xs font-medium text-[var(--ink-secondary)]">
            {plants.length} {plants.length === 1 ? "φυτό" : "φυτά"} στη συλλογή σας
          </p>
        </div>
        <Link
          href="/plants/new"
          className="ghibli-btn-primary inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-4 text-sm font-extrabold"
        >
          <Plus className="h-4 w-4" />
          Προσθήκη
        </Link>
      </header>

      <Link
        href="/vacation"
        className="ghibli-card mb-4 flex items-center justify-between gap-3 bg-[var(--surface-tinted)] p-3.5 transition active:translate-y-0.5"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-[var(--btn-primary-border)]/45 bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] shadow-xs">
            <Luggage className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-extrabold text-[var(--ink-primary)]">
              Οδηγός Διακοπών
            </p>
            <p className="truncate text-xs font-medium text-[var(--ink-secondary)]">
              Φεύγετε διακοπές; Φτιάξτε έτοιμο οδηγό ποτίσματος με 1 πάτημα
            </p>
          </div>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-[var(--btn-primary-bg)]" />
      </Link>

      {/* Αναζήτηση & φίλτρο θέσης */}
      <div className="mb-4 space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Αναζήτηση φυτού ή δωματίου..."
            className="ghibli-input min-h-[46px] w-full pl-10 pr-4 text-sm font-medium"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { value: "all" as const, label: "Όλα" },
            { value: "indoor" as const, label: "Εσωτερικός χώρος" },
            { value: "balcony" as const, label: "Μπαλκόνι" },
          ].map((tab) => {
            const active = locationFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setLocationFilter(tab.value)}
                className={`min-h-[38px] rounded-full px-3.5 text-xs font-extrabold transition ${
                  active
                    ? "ghibli-btn-primary"
                    : "ghibli-btn-surface text-[var(--ink-secondary)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {availableRooms.length >= 1 && (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setRoomFilter("all")}
              className={`min-h-[34px] rounded-full px-3 text-xs font-extrabold transition ${
                roomFilter === "all"
                  ? "ghibli-btn-primary"
                  : "ghibli-btn-surface text-[var(--ink-secondary)]"
              }`}
            >
              Όλα τα δωμάτια
            </button>
            {availableRooms.map((item) => {
              const active =
                roomFilter !== "all" &&
                roomFilter !== UNASSIGNED_ROOM_FILTER &&
                roomFilter.toLocaleLowerCase("el-GR") ===
                  item.room.toLocaleLowerCase("el-GR");
              return (
                <button
                  key={item.room}
                  type="button"
                  onClick={() => setRoomFilter(item.room)}
                  className={`inline-flex min-h-[34px] items-center gap-1 rounded-full px-3 text-xs font-extrabold transition ${
                    active
                      ? "ghibli-btn-primary"
                      : "ghibli-btn-surface text-[var(--ink-secondary)]"
                  }`}
                >
                  <Home className="h-3 w-3" />
                  <span>
                    {item.room} ({item.count})
                  </span>
                </button>
              );
            })}
            {unassignedCount > 0 && (
              <button
                type="button"
                onClick={() => setRoomFilter(UNASSIGNED_ROOM_FILTER)}
                className={`min-h-[34px] rounded-full px-3 text-xs font-extrabold transition ${
                  roomFilter === UNASSIGNED_ROOM_FILTER
                    ? "ghibli-btn-primary"
                    : "ghibli-btn-surface text-[var(--ink-secondary)]"
                }`}
              >
                Χωρίς δωμάτιο ({unassignedCount})
              </button>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-7 w-7 animate-spin text-[var(--btn-primary-bg)]" />
        </div>
      ) : error ? (
        <div className="ghibli-card p-6 text-center">
          <p className="text-sm font-bold text-[var(--accent-warm-text)]">{error}</p>
          <button
            type="button"
            onClick={() => void refreshPlants({ silent: false })}
            className="ghibli-btn-primary mt-4 min-h-[44px] rounded-2xl px-5 text-sm font-bold"
          >
            Δοκιμή ξανά
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="ghibli-card p-6 text-center">
          <p className="text-sm font-bold text-[var(--ink-secondary)]">
            {plants.length === 0
              ? "Δεν υπάρχουν φυτά ακόμη. Πατήστε «Προσθήκη» για να ξεκινήσετε."
              : "Δεν βρέθηκαν φυτά με αυτά τα κριτήρια."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((plant) => {
            const roomBadge = getDistinctRoomBadge(plant.location, plant.room);
            return (
            <Link
              key={plant.id}
              href={`/plants/${plant.id}`}
              className="ghibli-card flex items-center gap-3.5 p-3.5 transition active:translate-y-0.5"
            >
              {plant.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={plant.photo_url}
                  alt={plant.name}
                  loading="lazy"
                  decoding="async"
                  className="h-16 w-16 shrink-0 rounded-2xl border-2 border-[var(--border-soft)] object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-[var(--border-soft)] bg-[var(--surface-tinted)]">
                  <CartoonPlantIcon className="h-10 w-10" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <h2 className="font-display truncate text-base font-extrabold text-[var(--ink-primary)]">
                  {plant.name}
                </h2>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-[var(--ink-secondary)]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {LOCATION_LABELS[plant.location]}
                  </span>
                  {roomBadge && (
                    <>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 font-bold text-[var(--ink-primary)]">
                        <Home className="h-3 w-3 text-[var(--btn-primary-bg)]" />
                        {roomBadge}
                      </span>
                    </>
                  )}
                  <span>·</span>
                  <span>{potLabelMap[plant.pot_size]} γλάστρα</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {plant.plan.isCompanionPot && (
                    <span className="rounded-full border border-[var(--border-soft)] bg-[var(--surface-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--ink-primary)]">
                      2 φυτά μαζί
                    </span>
                  )}
                  {plant.is_due_today ? (
                    <span className="rounded-full border border-black/15 bg-gradient-to-r from-[var(--accent-warm)] to-[var(--accent-warm-to)] px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                      Έλεγχος σήμερα
                    </span>
                  ) : (
                    <span className="rounded-full border border-[var(--btn-primary-border)]/35 bg-[var(--surface-tinted)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-primary)]">
                      Επόμενος: {formatGreekDate(plant.next_check_date)}
                    </span>
                  )}
                </div>
              </div>

              <ChevronRight className="h-5 w-5 shrink-0 text-[var(--ink-secondary)]" />
            </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
