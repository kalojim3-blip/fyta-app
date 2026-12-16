"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Loader2, MapPin, Plus, Search } from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { CartoonPlantIcon } from "@/components/GhibliScene";
import { LuffyBuddy } from "@/components/LuffyBuddy";
import { formatGreekDate } from "@/lib/dates";
import {
  LOCATION_LABELS,
  PlantLocation,
  PlantWithMeta,
  POT_SIZE_OPTIONS,
} from "@/lib/types";

export default function PlantsListPage() {
  const { setDueCount } = useAppContext();
  const [plants, setPlants] = useState<PlantWithMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState<"all" | PlantLocation>("all");

  const loadPlants = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/plants", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { plants?: PlantWithMeta[] };
      const list = data.plants ?? [];
      setPlants(list);
      setDueCount(list.filter((p) => p.is_due_today).length);
    } finally {
      setLoading(false);
    }
  }, [setDueCount]);

  useEffect(() => {
    void loadPlants();
  }, [loadPlants]);

  const filtered = plants.filter((p) => {
    const matchesQuery =
      query.trim() === "" ||
      p.name.toLowerCase().includes(query.trim().toLowerCase());
    const matchesLocation =
      locationFilter === "all" || p.location === locationFilter;
    return matchesQuery && matchesLocation;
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

      {/* Αναζήτηση & φίλτρο θέσης */}
      <div className="mb-4 space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Αναζήτηση φυτού..."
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
      </div>

      {loading ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-7 w-7 animate-spin text-[var(--btn-primary-bg)]" />
        </div>
      ) : filtered.length === 0 ? (
        <div>
          <LuffyBuddy screen="plants_list" pose="peek-left" />
          <div className="ghibli-card p-6 text-center">
            <p className="text-sm font-bold text-[var(--ink-secondary)]">
              {plants.length === 0
                ? "Δεν υπάρχουν φυτά ακόμη. Πατήστε «Προσθήκη» για να ξεκινήσετε."
                : "Δεν βρέθηκαν φυτά με αυτά τα κριτήρια."}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((plant, idx) => (
            <div key={plant.id}>
              {idx === 0 && <LuffyBuddy screen="plants_list" pose="peek-left" />}
              <Link
                href={`/plants/${plant.id}`}
                className="ghibli-card flex items-center gap-3.5 p-3.5 transition active:translate-y-0.5"
              >
              {plant.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={plant.photo_url}
                  alt={plant.name}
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
                  <span>·</span>
                  <span>{potLabelMap[plant.pot_size]} γλάστρα</span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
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
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
