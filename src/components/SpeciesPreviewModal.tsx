"use client";

import React, { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { CartoonPlantIcon } from "@/components/GhibliScene";
import { getEnlargedPreviewUrl } from "@/lib/companion";
import { SpeciesCandidate } from "@/lib/types";

interface SpeciesPreviewModalProps {
  candidate: SpeciesCandidate | null;
  onClose: () => void;
  onSelect?: (candidate: SpeciesCandidate) => void;
}

export function SpeciesPreviewModal({
  candidate,
  onClose,
  onSelect,
}: SpeciesPreviewModalProps) {
  const [imgStep, setImgStep] = useState<"enlarged" | "original" | "fallback">("enlarged");

  useEffect(() => {
    setImgStep("enlarged");
  }, [candidate?.name, candidate?.previewImageUrl]);

  useEffect(() => {
    if (!candidate) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [candidate, onClose]);

  if (!candidate) return null;

  const originalUrl = candidate.previewImageUrl ?? null;
  const enlargedUrl = originalUrl ? getEnlargedPreviewUrl(originalUrl) : null;
  const activeUrl =
    imgStep === "enlarged"
      ? enlargedUrl
      : imgStep === "original"
        ? originalUrl
        : null;

  const handleImageError = () => {
    if (imgStep === "enlarged" && originalUrl && enlargedUrl !== originalUrl) {
      setImgStep("original");
    } else {
      setImgStep("fallback");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Προεπισκόπηση: ${candidate.name}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-3xl border-2 border-[#D7C69C] bg-[#FFFDF6] text-[#1F3322] shadow-2xl"
      >
        <div className="relative bg-[#E2F5E4]">
          {activeUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={activeUrl}
              alt={candidate.name}
              referrerPolicy="no-referrer"
              onError={handleImageError}
              className="max-h-[55dvh] w-full object-contain bg-[#EEF7EE]"
            />
          ) : (
            <div className="flex h-56 w-full items-center justify-center bg-[#E2F5E4]">
              <CartoonPlantIcon className="h-24 w-24" />
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Κλείσιμο προεπισκόπησης"
            className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full border-2 border-black/20 bg-[#FFFDF6]/95 text-[#1F3322] shadow-md transition active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#1F3322]">
              {candidate.name}
            </h2>
            {candidate.scientificName && (
              <p className="text-xs font-semibold italic text-[#48614B]">
                {candidate.scientificName}
              </p>
            )}
            <p className="mt-1 text-sm font-medium text-[#37513A]">
              {candidate.subtitle}
            </p>
          </div>

          <div className="flex gap-2">
            {onSelect && (
              <button
                type="button"
                onClick={() => {
                  onSelect(candidate);
                  onClose();
                }}
                className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-2xl border-2 border-[#1C5A37] bg-[#349B5F] px-4 text-sm font-extrabold text-white shadow-[0_3px_0_#1C5A37] transition active:translate-y-0.5"
              >
                <Check className="h-4 w-4" />
                Επιλογή αυτού του είδους
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[46px] items-center justify-center rounded-2xl border-2 border-[#D7C69C] bg-[#F5EFDC] px-4 text-sm font-extrabold text-[#1F3322] transition active:scale-95"
            >
              Κλείσιμο
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
