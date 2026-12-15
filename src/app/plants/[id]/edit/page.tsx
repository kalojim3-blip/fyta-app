"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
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
          className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#E4E0D6] bg-white text-[#1F2923]"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-[#1F2923]">Επεξεργασία φυτού</h1>
          <p className="text-xs text-[#5F6F65]">
            Ενημερώστε γλάστρα, θέση ή φωτογραφία
          </p>
        </div>
      </header>

      {loading ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-7 w-7 animate-spin text-[#2D6A4F]" />
        </div>
      ) : error || !plant ? (
        <div className="rounded-3xl border border-[#E4E0D6] bg-white p-6 text-center text-sm text-[#C2410C]">
          {error || "Το φυτό δεν βρέθηκε."}
        </div>
      ) : (
        <PlantForm mode="edit" initialPlant={plant} />
      )}
    </div>
  );
}
