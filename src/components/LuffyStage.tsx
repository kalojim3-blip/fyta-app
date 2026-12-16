"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Volume2, VolumeX, X } from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import {
  LuffyDisneyCanvas,
  LuffyDisneyCanvasHandle,
} from "@/components/LuffyDisneyCanvas";
import {
  detectBrowserDevicePerf,
  DevicePerfProfile,
  evaluateDevicePerf,
} from "@/lib/device-perf";
import {
  getLuffyHint,
  getLuffyReactionBubble,
  getLuffyReactionMeta,
  getNextLuffyReaction,
  inferLuffyScreenFromPath,
  LUFFY_AWAY_MAX_MS,
  LUFFY_AWAY_MIN_MS,
  LuffyActionType,
} from "@/lib/luffy";
import {
  chooseNextLuffyState,
  computeTargetJoints,
  createNeutralJoints,
  lerpJoints,
  LuffyJoints,
  LuffyState,
} from "@/lib/luffy-brain";
import { playLuffySound } from "@/lib/luffy-sound";

interface CardTarget {
  xMin: number;
  xMax: number;
  y: number;
}

interface WorldPropItem {
  id: number;
  x: number;
  y: number;
  facing: 1 | -1;
}

interface ParticleBurstItem {
  id: number;
  x: number;
  y: number;
  leftText: string;
  rightText: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function findSniffTargets(
  stageLeft: number,
  stageWidth: number,
  floorY: number
): CardTarget[] {
  if (typeof document === "undefined") return [];
  const main = document.querySelector("main");
  if (!main) return [];

  const nodes = main.querySelectorAll(
    ".ghibli-card, .ghibli-hero, article, section"
  );
  const targets: CardTarget[] = [];

  nodes.forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (
      rect.width > 160 &&
      rect.height > 70 &&
      rect.top > 135 &&
      rect.top < floorY - 125
    ) {
      const xMin = clamp(rect.left - stageLeft + 58, 58, stageWidth - 58);
      const xMax = clamp(rect.right - stageLeft - 58, xMin, stageWidth - 58);
      if (xMax >= xMin) {
        targets.push({ xMin, xMax, y: rect.top + 8 });
      }
    }
  });

  return targets;
}

function getFloorY(stageHeight: number): number {
  if (typeof document === "undefined") return stageHeight - 76;
  const nav = document.querySelector('nav[aria-label="Κύρια πλοήγηση"]');
  if (nav) {
    const rect = nav.getBoundingClientRect();
    if (rect.top > 200) {
      return rect.top - 2;
    }
  }
  return stageHeight - 14;
}

export function LuffyStage() {
  const {
    luffyVisible,
    luffyMuted,
    toggleLuffyMuted,
    luffyScreenOverride,
  } = useAppContext();
  const pathname = usePathname() || "/";
  const activeScreen =
    luffyScreenOverride ?? inferLuffyScreenFromPath(pathname);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const actorRef = useRef<HTMLDivElement | null>(null);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<LuffyDisneyCanvasHandle | null>(null);
  const [perfProfile, setPerfProfile] = useState<DevicePerfProfile>(() =>
    evaluateDevicePerf({})
  );
  const perfRef = useRef(perfProfile);
  perfRef.current = perfProfile;

  const metricsRef = useRef({
    stageLeft: 0,
    stageWidth: 360,
    stageHeight: 740,
    floorY: 660,
  });

  const measureStage = useCallback(() => {
    if (typeof window === "undefined") return;
    const rect = stageRef.current?.getBoundingClientRect();
    const stageLeft = rect?.left ?? 0;
    const stageWidth = rect?.width || Math.min(window.innerWidth, 460);
    const stageHeight = rect?.height || window.innerHeight;
    metricsRef.current = {
      stageLeft,
      stageWidth,
      stageHeight,
      floorY: getFloorY(stageHeight),
    };
  }, []);

  useEffect(() => {
    setPerfProfile(detectBrowserDevicePerf());
  }, []);

  const [bubbleOpen, setBubbleOpen] = useState(true);
  const [hintIndex, setHintIndex] = useState(0);
  const [reactionBadge, setReactionBadge] = useState<string | null>(null);
  const [reactionBubble, setReactionBubble] = useState<string | null>(null);
  const [fartClouds, setFartClouds] = useState<WorldPropItem[]>([]);
  const [poops, setPoops] = useState<WorldPropItem[]>([]);
  const [dusts, setDusts] = useState<WorldPropItem[]>([]);
  const [sniffWisps, setSniffWisps] = useState<WorldPropItem[]>([]);
  const [particles, setParticles] = useState<ParticleBurstItem[]>([]);

  const lastTapActionRef = useRef<LuffyActionType | null>(null);
  const tapCountRef = useRef(0);
  const propIdRef = useRef(1);
  const bubbleHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reactionClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const simRef = useRef<{
    x: number;
    y: number;
    facing: 1 | -1;
    state: LuffyState;
    stateElapsed: number;
    stateDuration: number;
    globalTime: number;
    walkTargetX: number;
    jumpStartX: number;
    jumpStartY: number;
    jumpEndX: number;
    jumpEndY: number;
    pendingAfterJump: LuffyState;
    actionsSinceExit: number;
    lastAutoAction: LuffyState | null;
    nextBlinkAt: number;
    sniffFlipped: boolean;
    fartSpawned: boolean;
    poopSpawned: boolean;
    kick1Spawned: boolean;
    kick2Spawned: boolean;
    sniffWisp1Spawned: boolean;
    sniffWisp2Spawned: boolean;
    joints: LuffyJoints;
    reducedMotion: boolean;
  }>({
    x: -90,
    y: 620,
    facing: 1,
    state: "entering",
    stateElapsed: 0,
    stateDuration: 4,
    globalTime: 0,
    walkTargetX: 220,
    jumpStartX: 220,
    jumpStartY: 620,
    jumpEndX: 220,
    jumpEndY: 620,
    pendingAfterJump: "sitting",
    actionsSinceExit: 0,
    lastAutoAction: null,
    nextBlinkAt: 2.3,
    sniffFlipped: false,
    fartSpawned: false,
    poopSpawned: false,
    kick1Spawned: false,
    kick2Spawned: false,
    sniffWisp1Spawned: false,
    sniffWisp2Spawned: false,
    joints: createNeutralJoints(),
    reducedMotion: false,
  });

  const scheduleBubbleAutoHide = useCallback((ms: number) => {
    if (bubbleHideTimerRef.current) {
      clearTimeout(bubbleHideTimerRef.current);
    }
    bubbleHideTimerRef.current = setTimeout(() => {
      setBubbleOpen(false);
    }, ms);
  }, []);

  const spawnTempProp = useCallback(
    (
      setter: React.Dispatch<React.SetStateAction<WorldPropItem[]>>,
      x: number,
      y: number,
      facing: 1 | -1,
      ttlMs: number
    ) => {
      const id = propIdRef.current++;
      setter((prev) => [...prev.slice(-3), { id, x, y, facing }]);
      setTimeout(() => {
        setter((prev) => prev.filter((item) => item.id !== id));
      }, ttlMs);
    },
    []
  );

  const spawnParticles = useCallback(
    (x: number, y: number, leftText: string, rightText: string) => {
      const id = propIdRef.current++;
      setParticles((prev) => [
        ...prev.slice(-2),
        { id, x, y, leftText, rightText },
      ]);
      setTimeout(() => {
        setParticles((prev) => prev.filter((p) => p.id !== id));
      }, 1900);
    },
    []
  );

  const enterState = useCallback(
    (next: LuffyState, stageWidth: number, floorY: number, stageLeft: number) => {
      const sim = simRef.current;
      sim.state = next;
      sim.stateElapsed = 0;
      sim.sniffFlipped = false;
      sim.fartSpawned = false;
      sim.poopSpawned = false;
      sim.kick1Spawned = false;
      sim.kick2Spawned = false;
      sim.sniffWisp1Spawned = false;
      sim.sniffWisp2Spawned = false;

      if (next === "entering") {
        const fromLeft = Math.random() < 0.5;
        sim.x = fromLeft ? -95 : stageWidth + 95;
        sim.y = floorY;
        sim.facing = fromLeft ? 1 : -1;
        sim.walkTargetX = fromLeft
          ? clamp(80 + Math.random() * 110, 68, stageWidth - 68)
          : clamp(stageWidth - 80 - Math.random() * 110, 68, stageWidth - 68);
        sim.actionsSinceExit = 0;
        sim.stateDuration = 6;
        return;
      }

      if (next === "away") {
        sim.stateDuration =
          (LUFFY_AWAY_MIN_MS +
            Math.random() * (LUFFY_AWAY_MAX_MS - LUFFY_AWAY_MIN_MS)) /
          1000;
        return;
      }

      if (next === "exiting") {
        if (sim.y < floorY - 12) {
          sim.state = "jumping";
          sim.jumpStartX = sim.x;
          sim.jumpStartY = sim.y;
          sim.jumpEndX = sim.x;
          sim.jumpEndY = floorY;
          sim.pendingAfterJump = "exiting";
          sim.stateDuration = 0.65;
          return;
        }
        const goLeft = sim.x < stageWidth / 2;
        sim.walkTargetX = goLeft ? -110 : stageWidth + 110;
        sim.facing = goLeft ? -1 : 1;
        sim.stateDuration = 6;
        return;
      }

      if (next === "walking") {
        const onCard = sim.y < floorY - 12;
        if (onCard) {
          // Jump smoothly back down to floor before roaming elsewhere
          sim.state = "jumping";
          sim.jumpStartX = sim.x;
          sim.jumpStartY = sim.y;
          sim.jumpEndX = clamp(
            sim.x + (Math.random() < 0.5 ? -40 : 40),
            64,
            stageWidth - 64
          );
          sim.jumpEndY = floorY;
          sim.facing = sim.jumpEndX >= sim.x ? 1 : -1;
          sim.pendingAfterJump = "sniffing";
          sim.stateDuration = 0.65;
          return;
        }

        const targets = perfRef.current.luffyAllowCardJump
          ? findSniffTargets(stageLeft, stageWidth, floorY)
          : [];
        if (targets.length > 0 && Math.random() < 0.36) {
          const card = targets[Math.floor(Math.random() * targets.length)];
          const destX = clamp(
            card.xMin + Math.random() * (card.xMax - card.xMin),
            64,
            stageWidth - 64
          );
          sim.state = "jumping";
          sim.jumpStartX = sim.x;
          sim.jumpStartY = sim.y;
          sim.jumpEndX = destX;
          sim.jumpEndY = card.y;
          sim.facing = destX >= sim.x ? 1 : -1;
          sim.pendingAfterJump = "sniffing";
          sim.stateDuration = 0.65;
          return;
        }

        let targetX = clamp(
          64 + Math.random() * (stageWidth - 128),
          64,
          stageWidth - 64
        );
        if (Math.abs(targetX - sim.x) < 75) {
          targetX = sim.x < stageWidth / 2 ? stageWidth - 78 : 78;
        }
        sim.walkTargetX = targetX;
        sim.facing = targetX >= sim.x ? 1 : -1;
        sim.stateDuration = 6;
        return;
      }

      if (next === "sitting") {
        sim.stateDuration = 3.2 + Math.random() * 1.8;
        sim.actionsSinceExit += 1;
        return;
      }

      if (next === "sniffing") {
        sim.stateDuration = 2.8;
        sim.actionsSinceExit += 1;
        sim.lastAutoAction = "sniffing";
        return;
      }

      if (next === "licking") {
        sim.stateDuration = 3.0;
        sim.actionsSinceExit += 1;
        sim.lastAutoAction = "licking";
        return;
      }

      if (next === "scratching") {
        sim.stateDuration = 3.2;
        sim.actionsSinceExit += 1;
        sim.lastAutoAction = "scratching";
        return;
      }

      if (next === "farting") {
        sim.stateDuration = 3.0;
        sim.actionsSinceExit += 1;
        sim.lastAutoAction = "farting";
        return;
      }

      if (next === "pooping") {
        sim.stateDuration = 4.2;
        sim.actionsSinceExit += 1;
        sim.lastAutoAction = "pooping";
        return;
      }

      if (next === "barking") {
        sim.stateDuration = 2.5;
        sim.actionsSinceExit += 1;
      }
    },
    []
  );

  // Screen change: reset hint bubble, re-measure stage & bring Luffy back promptly if away
  useEffect(() => {
    if (!luffyVisible) return;

    measureStage();
    const navTimer = setTimeout(measureStage, 150);

    setHintIndex(0);
    setReactionBadge(null);
    setReactionBubble(null);
    setBubbleOpen(true);
    scheduleBubbleAutoHide(5500);

    const sim = simRef.current;
    if (sim.state === "away") {
      const { stageWidth, floorY, stageLeft } = metricsRef.current;
      enterState("entering", stageWidth, floorY, stageLeft);
    }

    return () => clearTimeout(navTimer);
  }, [activeScreen, pathname, luffyVisible, enterState, scheduleBubbleAutoHide, measureStage]);

  // Main animation loop (adapts cleanly on low-end phones without layout thrashing)
  useEffect(() => {
    if (!luffyVisible) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const sim = simRef.current;
    sim.reducedMotion = Boolean(reducedMotion);

    measureStage();
    const initMetrics = metricsRef.current;
    const initWidth = initMetrics.stageWidth;
    const initFloorY = initMetrics.floorY;

    if (reducedMotion) {
      sim.x = initWidth - 78;
      sim.y = initFloorY;
      sim.facing = -1;
      sim.state = "sitting";
    } else if (sim.state === "entering" && sim.x < -80) {
      sim.y = initFloorY;
      sim.walkTargetX = clamp(initWidth * 0.65, 76, initWidth - 76);
    }

    const handleResize = () => {
      measureStage();
    };
    window.addEventListener("resize", handleResize, { passive: true });

    const handleScroll = () => {
      if (!perfRef.current.luffyAllowCardJump || sim.reducedMotion) return;
      const fl = metricsRef.current.floorY;
      if (sim.y < fl - 14 && sim.state !== "jumping" && sim.state !== "away") {
        sim.state = "jumping";
        sim.stateElapsed = 0;
        sim.jumpStartX = sim.x;
        sim.jumpStartY = sim.y;
        sim.jumpEndX = sim.x;
        sim.jumpEndY = fl;
        sim.pendingAfterJump = "sitting";
        sim.stateDuration = 0.65;
      }
    };
    if (perfProfile.luffyAllowCardJump) {
      window.addEventListener("scroll", handleScroll, { passive: true });
    }

    const MIN_FRAME_MS = perfProfile.luffyFrameIntervalMs;
    let raf = 0;
    let lastTs = performance.now();

    const frame = (now: number) => {
      if (typeof document !== "undefined" && document.hidden) {
        lastTs = now;
        raf = requestAnimationFrame(frame);
        return;
      }
      if (now - lastTs < MIN_FRAME_MS) {
        raf = requestAnimationFrame(frame);
        return;
      }

      const dt = Math.min(0.08, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      sim.globalTime += dt;
      sim.stateElapsed += dt;

      const { stageLeft, stageWidth, floorY } = metricsRef.current;

      if (!sim.reducedMotion) {
        if (sim.state === "entering" || sim.state === "walking") {
          const dx = sim.walkTargetX - sim.x;
          const speed = sim.state === "entering" ? 120 : 105;
          if (Math.abs(dx) <= speed * dt + 2) {
            sim.x = sim.walkTargetX;
            const next = chooseNextLuffyState(
              sim.state,
              sim.actionsSinceExit,
              sim.lastAutoAction
            );
            enterState(next, stageWidth, floorY, stageLeft);
          } else {
            sim.x += Math.sign(dx) * speed * dt;
            sim.facing = dx >= 0 ? 1 : -1;
          }
        } else if (sim.state === "exiting") {
          const dx = sim.walkTargetX - sim.x;
          const speed = 132;
          if (Math.abs(dx) <= speed * dt + 2) {
            sim.x = sim.walkTargetX;
            enterState("away", stageWidth, floorY, stageLeft);
          } else {
            sim.x += Math.sign(dx) * speed * dt;
            sim.facing = dx >= 0 ? 1 : -1;
          }
        } else if (sim.state === "jumping") {
          const p = clamp(sim.stateElapsed / 0.65, 0, 1);
          sim.x = sim.jumpStartX + (sim.jumpEndX - sim.jumpStartX) * p;
          sim.y =
            sim.jumpStartY +
            (sim.jumpEndY - sim.jumpStartY) * p -
            Math.sin(p * Math.PI) * 56;
          if (p >= 1) {
            sim.x = sim.jumpEndX;
            sim.y = sim.jumpEndY;
            enterState(sim.pendingAfterJump, stageWidth, floorY, stageLeft);
          }
        } else if (sim.state === "away") {
          if (sim.stateElapsed >= sim.stateDuration) {
            enterState("entering", stageWidth, floorY, stageLeft);
          }
        } else {
          // Keep floor-bound actions synced if BottomNav height changed
          if (sim.y > floorY) {
            sim.y = floorY;
          }

          // Sniffing mid-action turn & sniff wisps
          if (sim.state === "sniffing") {
            if (!sim.sniffWisp1Spawned && sim.stateElapsed >= 0.15) {
              sim.sniffWisp1Spawned = true;
              spawnTempProp(
                setSniffWisps,
                sim.x + sim.facing * 50,
                sim.y - 34,
                sim.facing,
                1100
              );
            }
            if (!sim.sniffFlipped && sim.stateElapsed >= 1.35) {
              sim.sniffFlipped = true;
              sim.facing = sim.facing === 1 ? -1 : 1;
              sim.x = clamp(sim.x + sim.facing * 16, 62, stageWidth - 62);
            }
            if (!sim.sniffWisp2Spawned && sim.stateElapsed >= 1.45) {
              sim.sniffWisp2Spawned = true;
              spawnTempProp(
                setSniffWisps,
                sim.x + sim.facing * 50,
                sim.y - 34,
                sim.facing,
                1100
              );
            }
          }

          // Farting prop cue
          if (
            sim.state === "farting" &&
            !sim.fartSpawned &&
            sim.stateElapsed >= 0.62
          ) {
            sim.fartSpawned = true;
            spawnTempProp(
              setFartClouds,
              sim.x - sim.facing * 44,
              sim.y - 36,
              sim.facing,
              2400
            );
          }

          // Pooping prop & kick dust cues
          if (sim.state === "pooping") {
            if (!sim.poopSpawned && sim.stateElapsed >= 2.35) {
              sim.poopSpawned = true;
              spawnTempProp(
                setPoops,
                sim.x - sim.facing * 30,
                sim.y - 10,
                sim.facing,
                6000
              );
            }
            if (!sim.kick1Spawned && sim.stateElapsed >= 2.95) {
              sim.kick1Spawned = true;
              spawnTempProp(
                setDusts,
                sim.x - sim.facing * 42,
                sim.y - 12,
                sim.facing,
                950
              );
            }
            if (!sim.kick2Spawned && sim.stateElapsed >= 3.45) {
              sim.kick2Spawned = true;
              spawnTempProp(
                setDusts,
                sim.x - sim.facing * 44,
                sim.y - 12,
                sim.facing,
                950
              );
            }
          }

          if (sim.stateElapsed >= sim.stateDuration) {
            const next = chooseNextLuffyState(
              sim.state,
              sim.actionsSinceExit,
              sim.lastAutoAction
            );
            enterState(next, stageWidth, floorY, stageLeft);
          }
        }
      }

      // Natural blinking
      let blink = 0;
      if (sim.globalTime >= sim.nextBlinkAt) {
        const bElapsed = sim.globalTime - sim.nextBlinkAt;
        if (bElapsed < 0.16) {
          blink = Math.sin((bElapsed / 0.16) * Math.PI);
        } else {
          sim.nextBlinkAt = sim.globalTime + 2.2 + Math.random() * 2.8;
        }
      }

      const targetJoints = computeTargetJoints(
        sim.state === "away" ? "sitting" : sim.state,
        sim.stateElapsed,
        sim.globalTime,
        blink
      );
      sim.joints = lerpJoints(
        sim.joints,
        targetJoints,
        1 - Math.exp(-13 * dt)
      );
      canvasRef.current?.renderFrame(
        sim.state === "away" ? "sitting" : sim.state,
        sim.joints,
        sim.stateElapsed,
        sim.globalTime,
        sim.facing
      );

      if (actorRef.current) {
        if (sim.state === "away") {
          actorRef.current.style.opacity = "0";
          actorRef.current.style.pointerEvents = "none";
        } else {
          actorRef.current.style.opacity = "1";
          actorRef.current.style.pointerEvents = "auto";
          actorRef.current.style.transform = `translate3d(${(sim.x - 78).toFixed(1)}px, ${(sim.y - 156).toFixed(1)}px, 0)`;
        }
      }

      if (bubbleRef.current) {
        if (sim.state === "away") {
          bubbleRef.current.style.opacity = "0";
          bubbleRef.current.style.pointerEvents = "none";
        } else {
          bubbleRef.current.style.opacity = "1";
          bubbleRef.current.style.pointerEvents = "auto";
          const bx = clamp(sim.x - 110, 12, Math.max(12, stageWidth - 236));
          const by = Math.max(12, sim.y - 224);
          bubbleRef.current.style.transform = `translate3d(${bx.toFixed(1)}px, ${by.toFixed(1)}px, 0)`;
        }
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", handleResize);
      if (perfProfile.luffyAllowCardJump) {
        window.removeEventListener("scroll", handleScroll);
      }
    };
  }, [luffyVisible, enterState, spawnTempProp, measureStage, perfProfile]);

  useEffect(() => {
    return () => {
      if (bubbleHideTimerRef.current) clearTimeout(bubbleHideTimerRef.current);
      if (reactionClearTimerRef.current)
        clearTimeout(reactionClearTimerRef.current);
    };
  }, []);

  if (!luffyVisible) {
    return null;
  }

  const handleTapLuffy = () => {
    const sim = simRef.current;
    measureStage();
    const { stageWidth, floorY, stageLeft } = metricsRef.current;

    const nextAction = getNextLuffyReaction(lastTapActionRef.current);
    lastTapActionRef.current = nextAction;
    tapCountRef.current += 1;

    const meta = getLuffyReactionMeta(nextAction);
    const stateMap: Record<LuffyActionType, LuffyState> = {
      sniff: "sniffing",
      lick: "licking",
      scratch: "scratching",
      fart: "farting",
      poop: "pooping",
      bark: "barking",
    };

    if (sim.x < 50 || sim.x > stageWidth - 50) {
      sim.x = clamp(sim.x, 68, stageWidth - 68);
      sim.y = floorY;
    }

    enterState(
      stateMap[nextAction],
      stageWidth,
      floorY,
      stageLeft
    );
    playLuffySound(nextAction, luffyMuted);

    setReactionBadge(meta.badge);
    setReactionBubble(getLuffyReactionBubble(nextAction, tapCountRef.current));
    setBubbleOpen(true);

    spawnParticles(sim.x, sim.y - 122, meta.particles[0], meta.particles[1]);

    if (reactionClearTimerRef.current) {
      clearTimeout(reactionClearTimerRef.current);
    }
    reactionClearTimerRef.current = setTimeout(() => {
      setReactionBadge(null);
      setReactionBubble(null);
      setHintIndex((i) => i + 1);
    }, meta.durationMs + 800);

    scheduleBubbleAutoHide(meta.durationMs + 1400);
  };

  const displayText = reactionBubble ?? getLuffyHint(activeScreen, hintIndex);

  return (
    <div
      ref={stageRef}
      className="pointer-events-none fixed inset-y-0 left-1/2 z-50 w-full max-w-[460px] -translate-x-1/2 overflow-hidden"
    >
      {/* World-anchored poop props (stay behind on spot while Luffy walks away) */}
      {poops.map((p) => (
        <div
          key={`poop-${p.id}`}
          aria-hidden="true"
          style={{
            transform: `translate3d(${(p.x - 16).toFixed(1)}px, ${(p.y - 26).toFixed(1)}px, 0)`,
          }}
          className="pointer-events-none absolute left-0 top-0"
        >
          <div className="animate-luffy-poop-drop flex items-center gap-0.5">
            <span className="text-2xl leading-none drop-shadow-[0_2px_2px_rgba(0,0,0,0.3)]">
              💩
            </span>
            <span className="text-xs font-extrabold text-amber-500">✨</span>
          </div>
        </div>
      ))}

      {/* World-anchored 3D Disney volumetric fart clouds */}
      {fartClouds.map((c) => (
        <div
          key={`fart-${c.id}`}
          aria-hidden="true"
          style={{
            transform: `translate3d(${(c.x - 32).toFixed(1)}px, ${(c.y - 28).toFixed(1)}px, 0)`,
          }}
          className="pointer-events-none absolute left-0 top-0"
        >
          <div className="animate-luffy-fart-cloud">
            <svg viewBox="0 0 80 64" className="h-16 w-18 drop-shadow-md">
              <defs>
                <radialGradient id={`fartGrad-${c.id}`} cx="40%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#D7FFB8" />
                  <stop offset="55%" stopColor="#8DE063" />
                  <stop offset="100%" stopColor="#489E34" />
                </radialGradient>
              </defs>
              <g fill={`url(#fartGrad-${c.id})`}>
                <circle cx="24" cy="36" r="15" />
                <circle cx="38" cy="24" r="17" />
                <circle cx="53" cy="34" r="14" />
                <circle cx="40" cy="41" r="15" />
              </g>
              <circle cx="33" cy="20" r="6" fill="#EEFFD9" opacity="0.7" />
              <circle cx="50" cy="29" r="4" fill="#EEFFD9" opacity="0.55" />
              <text
                x="40"
                y="39"
                textAnchor="middle"
                fontSize="11"
                fontWeight="900"
                fill="#1D4A18"
              >
                ΠΡΡΤ!
              </text>
            </svg>
          </div>
        </div>
      ))}

      {/* World-anchored post-poop kick dust puffs */}
      {dusts.map((d) => (
        <div
          key={`dust-${d.id}`}
          aria-hidden="true"
          style={{
            transform: `translate3d(${(d.x - 16).toFixed(1)}px, ${(d.y - 18).toFixed(1)}px, 0)`,
          }}
          className="pointer-events-none absolute left-0 top-0"
        >
          <div className="animate-luffy-dust text-lg">💨</div>
        </div>
      ))}

      {/* World-anchored sniff wisps */}
      {sniffWisps.map((w) => (
        <div
          key={`sniff-${w.id}`}
          aria-hidden="true"
          style={{
            transform: `translate3d(${(w.x - 14).toFixed(1)}px, ${(w.y - 14).toFixed(1)}px, 0)`,
          }}
          className="pointer-events-none absolute left-0 top-0"
        >
          <div className="animate-luffy-sniff-wisp rounded-full border border-[var(--ink-border)]/30 bg-[var(--surface-card)]/90 px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--ink-primary)] shadow-2xs">
            σνιφ!
          </div>
        </div>
      ))}

      {/* Comic particle bursts */}
      {particles.map((pt) => (
        <div
          key={`part-${pt.id}`}
          aria-hidden="true"
          style={{
            transform: `translate3d(${(pt.x - 56).toFixed(1)}px, ${pt.y.toFixed(1)}px, 0)`,
          }}
          className="pointer-events-none absolute left-0 top-0 flex w-28 items-center justify-between"
        >
          <span className="animate-luffy-particle rounded-full border border-black/15 bg-[#FFFDF6] px-2 py-0.5 text-xs font-extrabold text-[#1F3322] shadow-xs">
            {pt.leftText}
          </span>
          <span
            className="animate-luffy-particle rounded-full border border-black/15 bg-[#FFFDF6] px-2 py-0.5 text-xs font-extrabold text-[#1F3322] shadow-xs"
            style={{ animationDelay: "120ms" }}
          >
            {pt.rightText}
          </span>
        </div>
      ))}

      {/* Smart clamped speech bubble following Luffy */}
      {bubbleOpen && (
        <div
          ref={bubbleRef}
          role="status"
          aria-live="polite"
          className="pointer-events-auto absolute left-0 top-0 w-[224px] rounded-2xl border-2 border-[var(--ink-border)]/50 bg-[var(--surface-card)] px-3 py-2 text-[var(--ink-primary)] shadow-[0_4px_0_var(--shadow-hard)] transition-opacity duration-200"
        >
          <div className="mb-1 flex items-center justify-between gap-1.5">
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-extrabold leading-none ${
                reactionBadge
                  ? "bg-[#E86A42] text-white"
                  : "border border-[var(--btn-primary-border)]/35 bg-[var(--surface-tinted)] text-[var(--ink-primary)]"
              }`}
            >
              {reactionBadge ?? "Luffy"}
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

      {/* Roaming 60fps 3D Disney Luffy actor */}
      <div
        ref={actorRef}
        className="pointer-events-auto absolute left-0 top-0 h-[168px] w-[156px] transition-opacity duration-200"
      >
        <button
          type="button"
          onClick={handleTapLuffy}
          aria-label="Ακούμπησε τον Luffy"
          title="Ακούμπησε τον Luffy!"
          className="block h-full w-full cursor-pointer rounded-3xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--btn-primary-bg)]"
        >
          <LuffyDisneyCanvas
            ref={canvasRef}
            maxDpr={perfProfile.luffyMaxDpr}
            className="h-full w-full"
          />
        </button>
      </div>
    </div>
  );
}
