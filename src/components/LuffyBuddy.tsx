"use client";

import React, { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, X } from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import {
  getDefaultLuffyPose,
  getLuffyHint,
  getLuffyReactionBubble,
  getLuffyReactionMeta,
  getNextLuffyReaction,
  LuffyPose,
  LuffyReactionType,
  LuffyScreen,
} from "@/lib/luffy";
import { playLuffySound } from "@/lib/luffy-sound";

interface LuffyBuddyProps {
  screen: LuffyScreen;
  pose?: LuffyPose;
  variant?: "light" | "on-hero";
  compact?: boolean;
  className?: string;
}

export function LuffyBuddy({
  screen,
  pose,
  variant = "light",
  compact = false,
  className = "",
}: LuffyBuddyProps) {
  const { luffyMuted, toggleLuffyMuted, luffyVisible } = useAppContext();

  const [bubbleOpen, setBubbleOpen] = useState(true);
  const [hintIndex, setHintIndex] = useState(0);
  const [lastReaction, setLastReaction] = useState<LuffyReactionType | null>(null);
  const [activeReaction, setActiveReaction] = useState<LuffyReactionType | null>(null);
  const [reactionBubble, setReactionBubble] = useState<string | null>(null);
  const [tapCount, setTapCount] = useState(0);

  const reactionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bubbleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = () => {
    if (reactionTimerRef.current) {
      clearTimeout(reactionTimerRef.current);
      reactionTimerRef.current = null;
    }
    if (bubbleTimerRef.current) {
      clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = null;
    }
  };

  useEffect(() => {
    clearTimers();
    setBubbleOpen(true);
    setActiveReaction(null);
    setReactionBubble(null);
    setHintIndex(0);
  }, [screen]);

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, []);

  if (!luffyVisible) {
    return null;
  }

  const activePose = pose ?? getDefaultLuffyPose(screen);
  const isLeft = activePose === "perch-left" || activePose === "peek-left";
  const entranceClass =
    activePose === "peek-left"
      ? "animate-luffy-peek-left"
      : activePose === "peek-right"
        ? "animate-luffy-peek-right"
        : "animate-luffy-peek-up";

  const reactionMeta = activeReaction ? getLuffyReactionMeta(activeReaction) : null;
  const displayText = reactionBubble ?? getLuffyHint(screen, hintIndex);

  const handleTapLuffy = () => {
    clearTimers();
    const nextReaction = getNextLuffyReaction(lastReaction);
    const meta = getLuffyReactionMeta(nextReaction);
    const nextTapCount = tapCount + 1;

    setLastReaction(nextReaction);
    setActiveReaction(nextReaction);
    setTapCount(nextTapCount);
    setBubbleOpen(true);
    setReactionBubble(getLuffyReactionBubble(nextReaction, nextTapCount));

    playLuffySound(nextReaction, luffyMuted);

    reactionTimerRef.current = setTimeout(() => {
      setActiveReaction(null);
    }, meta.durationMs);

    bubbleTimerRef.current = setTimeout(() => {
      setReactionBubble(null);
      setHintIndex((prev) => prev + 1);
    }, 2600);
  };

  const spriteSizeClass = compact ? "h-16 w-16" : "h-20 w-20";
  const overlapMarginClass = compact ? "-mb-3" : "-mb-3.5";

  const bubbleColors =
    variant === "on-hero"
      ? "border-black/25 bg-[#FFFDF6]/95 text-[#1F3322] shadow-[0_3px_0_rgba(0,0,0,0.2)]"
      : "border-[var(--ink-border)]/45 bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-[0_3px_0_var(--shadow-hard)]";

  const tailColors =
    variant === "on-hero"
      ? "border-black/25 bg-[#FFFDF6]"
      : "border-[var(--ink-border)]/45 bg-[var(--surface-card)]";

  const badgeColors = reactionMeta
    ? "bg-[#E86A42] text-white"
    : variant === "on-hero"
      ? "bg-[#349B5F] text-white"
      : "bg-[var(--surface-tinted)] text-[var(--ink-primary)] border border-[var(--btn-primary-border)]/35";

  return (
    <div
      className={`pointer-events-none relative z-20 flex items-end gap-2 px-1 ${overlapMarginClass} ${
        isLeft ? "justify-start" : "justify-end"
      } ${className}`}
    >
      {/* Συννεφάκι συμβουλής / αντίδρασης */}
      {bubbleOpen && (
        <div
          role="status"
          aria-live="polite"
          className={`pointer-events-auto relative mb-3.5 max-w-[235px] rounded-2xl border-2 px-3 py-2 ${bubbleColors} ${
            isLeft ? "order-2" : "order-1"
          }`}
        >
          {/* Τριγωνική ουρίτσα προς τον Luffy */}
          <span
            aria-hidden="true"
            className={`absolute bottom-2.5 h-2.5 w-2.5 rotate-45 ${tailColors} ${
              isLeft
                ? "-left-[6px] border-b-2 border-l-2"
                : "-right-[6px] border-r-2 border-t-2"
            }`}
          />

          <div className="mb-1 flex items-center justify-between gap-1.5">
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-extrabold leading-none ${badgeColors}`}
            >
              {reactionMeta ? reactionMeta.badge : "Luffy"}
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleLuffyMuted}
                aria-label={
                  luffyMuted ? "Ενεργοποίηση ήχου Luffy" : "Σίγαση ήχου Luffy"
                }
                title={luffyMuted ? "Ενεργοποίηση ήχου" : "Σίγαση ήχου"}
                className="flex h-5 w-5 items-center justify-center rounded-full opacity-75 transition hover:opacity-100 active:scale-90"
              >
                {luffyMuted ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setBubbleOpen(false)}
                aria-label="Απόκρυψη συμβουλής"
                title="Απόκρυψη συμβουλής"
                className="flex h-5 w-5 items-center justify-center rounded-full opacity-70 transition hover:opacity-100 active:scale-90"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <p className="text-[11px] font-bold leading-snug sm:text-xs">
            {displayText}
          </p>
        </div>
      )}

      {/* Το σκυλάκι Luffy */}
      <div
        className={`pointer-events-auto relative shrink-0 ${
          isLeft ? "order-1" : "order-2"
        }`}
      >
        {reactionMeta && (
          <div
            key={`particles-${tapCount}`}
            aria-hidden="true"
            className="pointer-events-none absolute -top-3 inset-x-0 z-30 flex items-center justify-between px-0.5"
          >
            <span className="animate-luffy-particle rounded-full border border-black/15 bg-[#FFFDF6] px-1.5 py-0.5 text-[11px] font-extrabold text-[#1F3322] shadow-xs">
              {reactionMeta.particles[0]}
            </span>
            <span
              className="animate-luffy-particle rounded-full border border-black/15 bg-[#FFFDF6] px-1.5 py-0.5 text-[11px] font-extrabold text-[#1F3322] shadow-xs"
              style={{ animationDelay: "70ms" }}
            >
              {reactionMeta.particles[1]}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={handleTapLuffy}
          aria-label="Ακούμπησε τον Luffy"
          title="Ακούμπησε τον Luffy!"
          className={`relative block origin-bottom cursor-pointer rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--btn-primary-bg)] ${spriteSizeClass}`}
        >
          <span
            key={activeReaction ? `react-${tapCount}` : `enter-${screen}`}
            className={`block h-full w-full origin-bottom ${
              reactionMeta ? reactionMeta.animationClass : entranceClass
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/luffy/luffy.png"
              alt="Luffy"
              draggable={false}
              className="pointer-events-none h-full w-full select-none object-contain object-bottom drop-shadow-[0_3px_4px_rgba(0,0,0,0.28)]"
            />
          </span>
        </button>
      </div>
    </div>
  );
}
