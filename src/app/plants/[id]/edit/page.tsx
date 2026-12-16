"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { LuffyBuddy } from "@/components/LuffyBuddy";
import { PlantForm } from "@/components/PlantForm";
import { PlantWithMeta } from "@/lib/types";

export default function EditPlantPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [plant, setPlant] = useState<PlantWithMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/plants/${id}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data: { plant?: PlantWithMeta; error?: string }) => {
        if (!active) return;
        if (!data.plant) {
          setError(data.error || "Το φυτό δεν βρέθηκε.");
        } else {
          setPlant(data.plant);
        }
      })
      .catch(() => {
        if (active) setError("Πρόβλημα φόρτωσης.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <div className="px-4 pt-5 pb-6">
      <header className="mb-4 flex items-center gap-3">
        <Link
          href={`/plants/${id}`}
          aria-label="Πίσω"
          className="ghibli-btn-surface flex h-10 w-10 items-center justify-center rounded-2xl"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="font-display text-xl font-extrabold text-[var(--ink-primary)]">
            Επεξεργασία φυτού
          </h1>
          <p className="text-xs font-medium text-[var(--ink-secondary)]">
            Ενημερώστε γλάστρα, θέση ή φωτογραφία
          </p>
        </div>
      </header>

      {loading ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-7 w-7 animate-spin text-[var(--btn-primary-bg)]" />
        </div>
      ) : error || !plant ? (
        <div className="ghibli-card p-6 text-center text-sm font-bold text-[var(--accent-warm-text)]">
          {error || "Το φυτό δεν βρέθηκε."}
        </div>
      ) : (
        <div>
          <LuffyBuddy screen="plant_edit" pose="peek-right" compact />
          <PlantForm mode="edit" initialPlant={plant} />
        </div>
      )}
    </div>
  );
}
