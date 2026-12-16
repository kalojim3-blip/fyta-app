"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, X } from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import {
  getDefaultLuffyPose,
  getLuffyHint,
  getLuffyReactionBubble,
  getLuffyReactionMeta,
  getNextAutonomousAction,
  getNextLuffyReaction,
  LUFFY_ALL_SPRITE_URLS,
  LUFFY_SPRITES,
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

let spritesPreloaded = false;

function FartCloudProp({ propKey }: { propKey: string }) {
  return (
    <div
      key={propKey}
      aria-hidden="true"
      className="animate-luffy-fart-cloud pointer-events-none absolute bottom-3 -left-5 z-30"
    >
      <svg viewBox="0 0 72 56" className="h-14 w-16 drop-shadow-sm">
        <path
          d="M18,40 C10,40 6,33 9,26 C6,18 14,10 23,13 C28,5 43,5 48,14 C57,12 65,20 62,29 C67,35 61,44 52,43 L22,43 Z"
          fill="#8CE37D"
          stroke="#274E2B"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <circle cx="23" cy="27" r="4" fill="#B7F4AA" />
        <circle cx="44" cy="21" r="5" fill="#B7F4AA" />
        <text
          x="36"
          y="33"
          textAnchor="middle"
          fontSize="11"
          fontWeight="900"
          fill="#1D3E21"
        >
          ΠΡΡΤ!
        </text>
      </svg>
    </div>
  );
}

function PoopDropProp({ propKey }: { propKey: string }) {
  return (
    <div
      key={propKey}
      aria-hidden="true"
      className="animate-luffy-poop-drop pointer-events-none absolute bottom-0 left-1 z-30 flex items-center gap-0.5"
    >
      <span className="text-2xl leading-none drop-shadow-[0_2px_2px_rgba(0,0,0,0.3)]">
        💩
      </span>
      <span className="text-xs font-extrabold text-amber-500">✨</span>
    </div>
  );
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
  const [idleFrame, setIdleFrame] = useState<0 | 1>(0);
  const [lastTapReaction, setLastTapReaction] = useState<LuffyReactionType | null>(null);
  const [lastAutoReaction, setLastAutoReaction] = useState<LuffyReactionType | null>(null);
  const [activeReaction, setActiveReaction] = useState<LuffyReactionType | null>(null);
  const [reactionSprite, setReactionSprite] = useState<string | null>(null);
  const [reactionBubble, setReactionBubble] = useState<string | null>(null);
  const [showFartCloud, setShowFartCloud] = useState(false);
  const [showPoopDrop, setShowPoopDrop] = useState(false);
  const [actionTick, setActionTick] = useState(0);

  const reactionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const propTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bubbleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAutoRef = useRef<LuffyReactionType | null>(null);

  const clearActionTimers = useCallback(() => {
    if (reactionTimerRef.current) {
      clearTimeout(reactionTimerRef.current);
      reactionTimerRef.current = null;
    }
    if (stageTimerRef.current) {
      clearTimeout(stageTimerRef.current);
      stageTimerRef.current = null;
    }
    if (propTimerRef.current) {
      clearTimeout(propTimerRef.current);
      propTimerRef.current = null;
    }
    if (bubbleTimerRef.current) {
      clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = null;
    }
  }, []);

  // Preload all 6 WebP sprites once so swaps are instant
  useEffect(() => {
    if (spritesPreloaded || typeof window === "undefined") return;
    spritesPreloaded = true;
    for (const url of LUFFY_ALL_SPRITE_URLS) {
      const img = new window.Image();
      img.src = url;
    }
  }, []);

  // Living idle panting/blinking loop while no reaction is active
  useEffect(() => {
    if (!luffyVisible || activeReaction !== null) return;

    let cancelled = false;
    const scheduleNext = (current: 0 | 1) => {
      const delay = current === 0 ? 1450 : 550;
      idleTimerRef.current = setTimeout(() => {
        if (cancelled) return;
        const next: 0 | 1 = current === 0 ? 1 : 0;
        setIdleFrame(next);
        scheduleNext(next);
      }, delay);
    };

    scheduleNext(idleFrame);

    return () => {
      cancelled = true;
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    };
  }, [luffyVisible, activeReaction, idleFrame]);

  const triggerReaction = useCallback(
    (
      nextReaction: LuffyReactionType,
      options: { withSound: boolean; openBubble: boolean; nextCount: number }
    ) => {
      clearActionTimers();
      const meta = getLuffyReactionMeta(nextReaction);

      setActiveReaction(nextReaction);
      setReactionSprite(meta.sprite);
      setShowFartCloud(false);
      setShowPoopDrop(false);
      setActionTick(options.nextCount);

      if (options.openBubble) {
        setBubbleOpen(true);
        setReactionBubble(getLuffyReactionBubble(nextReaction, options.nextCount));
      }

      if (options.withSound) {
        playLuffySound(nextReaction, luffyMuted);
      }

      // Multi-stage sprite & animated prop cues
      if (nextReaction === "fart") {
        propTimerRef.current = setTimeout(() => {
          setShowFartCloud(true);
        }, 250);
        if (meta.endSprite) {
          stageTimerRef.current = setTimeout(() => {
            setReactionSprite(meta.endSprite!);
          }, 1950);
        }
      } else if (nextReaction === "poop") {
        propTimerRef.current = setTimeout(() => {
          setShowPoopDrop(true);
        }, 1150);
        if (meta.endSprite) {
          stageTimerRef.current = setTimeout(() => {
            setReactionSprite(meta.endSprite!);
          }, 2100);
        }
      } else if (nextReaction === "bark" && meta.endSprite) {
        stageTimerRef.current = setTimeout(() => {
          setReactionSprite(meta.endSprite!);
        }, 1200);
      } else if (nextReaction === "play" && meta.endSprite) {
        stageTimerRef.current = setTimeout(() => {
          setReactionSprite(meta.endSprite!);
        }, 1350);
      }

      reactionTimerRef.current = setTimeout(() => {
        setActiveReaction(null);
        setReactionSprite(null);
        setShowFartCloud(false);
        setShowPoopDrop(false);
      }, meta.durationMs);

      if (options.openBubble) {
        bubbleTimerRef.current = setTimeout(() => {
          setReactionBubble(null);
          setHintIndex((prev) => prev + 1);
        }, meta.durationMs + 1000);
      }
    },
    [clearActionTimers, luffyMuted]
  );

  // Reset on screen change
  useEffect(() => {
    clearActionTimers();
    setBubbleOpen(true);
    setActiveReaction(null);
    setReactionSprite(null);
    setReactionBubble(null);
    setShowFartCloud(false);
    setShowPoopDrop(false);
    setHintIndex(0);
  }, [screen, clearActionTimers]);

  // Spontaneous silent autonomous living dog behaviors every ~15s while idle
  useEffect(() => {
    if (!luffyVisible || activeReaction !== null) return;

    autoTimerRef.current = setTimeout(() => {
      const nextAuto = getNextAutonomousAction(lastAutoRef.current);
      lastAutoRef.current = nextAuto;
      setLastAutoReaction(nextAuto);
      triggerReaction(nextAuto, {
        withSound: false,
        openBubble: false,
        nextCount: actionTick + 1,
      });
    }, 15000);

    return () => {
      if (autoTimerRef.current) {
        clearTimeout(autoTimerRef.current);
        autoTimerRef.current = null;
      }
    };
  }, [luffyVisible, activeReaction, actionTick, triggerReaction]);

  useEffect(() => {
    return () => {
      clearActionTimers();
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
    };
  }, [clearActionTimers]);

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

  const activeSpriteUrl =
    reactionSprite ?? (idleFrame === 1 ? LUFFY_SPRITES.idle2 : LUFFY_SPRITES.idle1);

  const handleTapLuffy = () => {
    const nextReaction = getNextLuffyReaction(lastTapReaction ?? lastAutoReaction);
    setLastTapReaction(nextReaction);
    triggerReaction(nextReaction, {
      withSound: true,
      openBubble: true,
      nextCount: actionTick + 1,
    });
  };

  const spriteSizeClass = compact
    ? "h-24 w-24 sm:h-28 sm:w-28"
    : "h-32 w-32 sm:h-36 sm:w-36";
  const overlapMarginClass = compact ? "-mb-4" : "-mb-5";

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
          className={`pointer-events-auto relative mb-5 min-w-0 flex-1 max-w-[225px] rounded-2xl border-2 px-3 py-2 ${bubbleColors} ${
            isLeft ? "order-2" : "order-1"
          }`}
        >
          {/* Τριγωνική ουρίτσα προς τον Luffy */}
          <span
            aria-hidden="true"
            className={`absolute bottom-3 h-2.5 w-2.5 rotate-45 ${tailColors} ${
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
            key={`particles-${actionTick}`}
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 inset-x-1 z-30 flex items-center justify-between"
          >
            <span className="animate-luffy-particle rounded-full border border-black/15 bg-[#FFFDF6] px-2 py-0.5 text-xs font-extrabold text-[#1F3322] shadow-xs">
              {reactionMeta.particles[0]}
            </span>
            <span
              className="animate-luffy-particle rounded-full border border-black/15 bg-[#FFFDF6] px-2 py-0.5 text-xs font-extrabold text-[#1F3322] shadow-xs"
              style={{ animationDelay: "120ms" }}
            >
              {reactionMeta.particles[1]}
            </span>
          </div>
        )}

        {showFartCloud && <FartCloudProp propKey={`fart-${actionTick}`} />}
        {showPoopDrop && <PoopDropProp propKey={`poop-${actionTick}`} />}

        <button
          type="button"
          onClick={handleTapLuffy}
          aria-label="Ακούμπησε τον Luffy"
          title="Ακούμπησε τον Luffy!"
          className={`relative block origin-bottom cursor-pointer rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--btn-primary-bg)] ${spriteSizeClass}`}
        >
          <span
            key={`enter-${screen}`}
            className={`block h-full w-full origin-bottom ${entranceClass}`}
          >
            <span
              key={reactionMeta ? `react-${actionTick}` : "alive-idle"}
              className={`block h-full w-full origin-bottom ${
                reactionMeta ? reactionMeta.animationClass : "animate-luffy-alive"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeSpriteUrl}
                alt="Luffy"
                draggable={false}
                className="pointer-events-none h-full w-full select-none object-contain object-bottom drop-shadow-[0_4px_5px_rgba(0,0,0,0.28)]"
              />
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
