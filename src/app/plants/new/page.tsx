"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PlantForm } from "@/components/PlantForm";

export default function NewPlantPage() {
  return (
    <div className="px-4 pt-5 pb-6">
      <header className="mb-4 flex items-center gap-3">
        <Link
          href="/"
          aria-label="Πίσω"
          className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#E4E0D6] bg-white text-[#1F2923]"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-[#1F2923]">Προσθήκη νέου φυτού</h1>
          <p className="text-xs text-[#5F6F65]">
            Συμπληρώστε τα στοιχεία της γλάστρας και της θέσης
          </p>
        </div>
      </header>

      <PlantForm mode="create" />
    </div>
  );
}
