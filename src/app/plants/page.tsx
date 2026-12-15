"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Loader2, MapPin, Plus, Search, Sprout } from "lucide-react";
import { useAppContext } from "@/components/AppContext";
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
      <header className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2923]">Όλα τα φυτά</h1>
          <p className="text-xs text-[#5F6F65]">
            {plants.length} {plants.length === 1 ? "φυτό" : "φυτά"} στη συλλογή σας
          </p>
        </div>
        <Link
          href="/plants/new"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#059669] to-[#0D9488] px-4 text-sm font-bold text-white shadow-sm shadow-emerald-700/20 transition active:scale-95"
        >
          <Plus className="h-4 w-4" />
          Προσθήκη
        </Link>
      </header>

      {/* Αναζήτηση & φίλτρο θέσης */}
      <div className="mb-4 space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E9B92]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Αναζήτηση φυτού..."
            className="min-h-[46px] w-full rounded-2xl border border-[#E4E0D6] bg-white pl-10 pr-4 text-sm text-[#1F2923] placeholder:text-[#8E9B92] focus:border-[#2D6A4F] focus:outline-none"
          />
        </div>

        <div className="flex gap-2">
          {[
            { value: "all" as const, label: "Όλα" },
            { value: "indoor" as const, label: "Εσωτερικός χώρος" },
            { value: "balcony" as const, label: "Μπαλκόνι" },
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setLocationFilter(tab.value)}
              className={`min-h-[38px] rounded-full px-3.5 text-xs font-semibold transition ${
                locationFilter === tab.value
                  ? "bg-gradient-to-r from-[#059669] to-[#0D9488] text-white shadow-xs"
                  : "border border-[#DCE5E0] bg-white text-[#52635A]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-7 w-7 animate-spin text-[#2D6A4F]" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-[#E4E0D6] bg-white p-6 text-center">
          <p className="text-sm font-medium text-[#5F6F65]">
            {plants.length === 0
              ? "Δεν υπάρχουν φυτά ακόμη. Πατήστε «Προσθήκη» για να ξεκινήσετε."
              : "Δεν βρέθηκαν φυτά με αυτά τα κριτήρια."}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((plant) => (
            <Link
              key={plant.id}
              href={`/plants/${plant.id}`}
              className="flex items-center gap-3.5 rounded-3xl border border-[#DCE5E0] bg-white p-3.5 shadow-sm transition active:bg-[#F4F6F5]"
            >
              {plant.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={plant.photo_url}
                  alt={plant.name}
                  className="h-16 w-16 shrink-0 rounded-2xl object-cover border border-[#E4E0D6]"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#E9F3EC] text-[#2D6A4F]">
                  <Sprout className="h-7 w-7" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <h2 className="truncate text-base font-bold text-[#1F2923]">
                  {plant.name}
                </h2>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5F6F65]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {LOCATION_LABELS[plant.location]}
                  </span>
                  <span>·</span>
                  <span>{potLabelMap[plant.pot_size]} γλάστρα</span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  {plant.is_due_today ? (
                    <span className="rounded-full bg-gradient-to-r from-[#EA580C] to-[#D97706] px-2.5 py-0.5 text-[11px] font-bold text-white">
                      Έλεγχος σήμερα
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#E6F7F1] px-2.5 py-0.5 text-[11px] font-semibold text-[#065F46]">
                      Επόμενος: {formatGreekDate(plant.next_check_date)}
                    </span>
                  )}
                </div>
              </div>

              <ChevronRight className="h-5 w-5 shrink-0 text-[#8E9B92]" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
