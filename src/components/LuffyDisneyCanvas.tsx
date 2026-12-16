"use client";

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import {
  computeTargetJoints,
  createNeutralJoints,
  lerpJoints,
  LuffyJoints,
  LuffyState,
} from "@/lib/luffy-brain";
import {
  getRigModeForState,
  LUFFY_RIG_PARTS,
  LUFFY_RIG_URLS,
  LuffyRigMode,
  LuffyRigPartKey,
  RIG_FOOT_Y,
  RIG_W,
} from "@/lib/luffy-rig";

export interface LuffyDisneyCanvasHandle {
  renderFrame: (
    state: LuffyState,
    joints: LuffyJoints,
    stateElapsedSec: number,
    globalTimeSec: number,
    facing: 1 | -1
  ) => void;
}

interface LuffyDisneyCanvasProps {
  className?: string;
  autoIdle?: boolean;
  maxDpr?: number;
}

const imageCache = new Map<string, HTMLImageElement>();
let wave1Started = false;
let wave2Started = false;

function preloadUrl(url: string) {
  if (typeof window === "undefined" || imageCache.has(url)) return;
  const img = new window.Image();
  img.src = url;
  imageCache.set(url, img);
}

function ensurePreloaded() {
  if (typeof window === "undefined") return;
  if (!wave1Started) {
    wave1Started = true;
    for (const url of LUFFY_RIG_URLS) {
      if (url.includes("/side-") || url.includes("/sit-")) {
        preloadUrl(url);
      }
    }
  }
  if (!wave2Started) {
    wave2Started = true;
    const loadWave2 = () => {
      for (const url of LUFFY_RIG_URLS) {
        preloadUrl(url);
      }
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof w.requestIdleCallback === "function") {
      w.requestIdleCallback(loadWave2, { timeout: 2000 });
    } else {
      window.setTimeout(loadWave2, 1500);
    }
  }
}

function getReadyImage(src: string): HTMLImageElement | null {
  ensurePreloaded();
  if (!imageCache.has(src)) {
    preloadUrl(src);
  }
  const img = imageCache.get(src);
  if (!img || !img.complete || img.naturalWidth === 0) return null;
  return img;
}

function drawPart(
  ctx: CanvasRenderingContext2D,
  key: LuffyRigPartKey,
  dx = 0,
  dy = 0,
  angleDeg = 0,
  sx = 1,
  sy = 1,
  alpha = 1
) {
  const part = LUFFY_RIG_PARTS[key];
  const img = getReadyImage(part.src);
  if (!img || alpha <= 0.01) return;

  ctx.save();
  if (alpha < 0.995) {
    ctx.globalAlpha *= alpha;
  }
  ctx.translate(part.pivotX + dx, part.pivotY + dy);
  if (angleDeg !== 0) {
    ctx.rotate((angleDeg * Math.PI) / 180);
  }
  if (sx !== 1 || sy !== 1) {
    ctx.scale(sx, sy);
  }
  ctx.drawImage(
    img,
    part.x - part.pivotX,
    part.y - part.pivotY,
    part.w,
    part.h
  );
  ctx.restore();
}

function drawBlinkEyelid(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  blink: number
) {
  if (blink <= 0.05) return;
  const openH = ry * 2 * Math.min(1, blink);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  const grad = ctx.createLinearGradient(cx, cy - ry, cx, cy - ry + openH);
  grad.addColorStop(0, "#B87234");
  grad.addColorStop(0.6, "#DC9752");
  grad.addColorStop(1, "#8A4D1E");
  ctx.fillStyle = grad;
  ctx.fillRect(cx - rx - 2, cy - ry - 2, rx * 2 + 4, openH + 2);

  ctx.strokeStyle = "#3E210C";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - rx, cy - ry + openH);
  ctx.quadraticCurveTo(cx, cy - ry + openH + 2.5, cx + rx, cy - ry + openH);
  ctx.stroke();
  ctx.restore();
}

function drawRigMode(
  ctx: CanvasRenderingContext2D,
  mode: LuffyRigMode,
  j: LuffyJoints,
  stateElapsedSec: number,
  globalTimeSec: number,
  facing: 1 | -1,
  cssW: number,
  cssH: number,
  modeAlpha: number
) {
  if (modeAlpha <= 0.01) return;

  const baseFootY = RIG_FOOT_Y[mode];
  const scale = Math.min(cssW / 276, cssH / 348);
  const footScreenY = cssH - 12;

  ctx.save();
  ctx.globalAlpha = modeAlpha;
  ctx.translate(cssW * 0.5, footScreenY);

  // Flip only for 3/4 side profile so front-facing behaviors stay natural
  if (mode === "side" && facing === -1) {
    ctx.scale(-1, 1);
  }
  ctx.scale(scale, scale);
  ctx.translate(-RIG_W * 0.5, -baseFootY);

  const d = (
    key: LuffyRigPartKey,
    dx = 0,
    dy = 0,
    angleDeg = 0,
    sx = 1,
    sy = 1,
    alpha = 1
  ) => drawPart(ctx, key, dx, dy, angleDeg, sx, sy, alpha);

  if (mode === "side") {
    const by = j.bodyY * 1.45;
    d("side-tail", 0, by, -j.tailAngle);
    d("side-hind-far", 0, by, j.hindFarAngle);
    d("side-front-far", 0, by, j.frontFarAngle);
    d("side-torso", 0, by, j.bodyTilt * 0.8, j.bodyScaleX, j.bodyScaleY);
    d(
      "side-hind-near",
      j.hindNearLiftX * 1.1,
      by + j.hindNearLiftY * 1.1,
      j.hindNearAngle
    );
    d(
      "side-front-near",
      0,
      by + j.frontNearLiftY * 1.1,
      j.frontNearAngle
    );

    // Head group so ears & eyelids move cleanly with head rotation/sniffing
    const headPart = LUFFY_RIG_PARTS["side-head"];
    ctx.save();
    ctx.translate(
      headPart.pivotX + j.headX * 1.35,
      headPart.pivotY + j.headY * 1.15 + by
    );
    ctx.rotate((j.headAngle * Math.PI) / 180);
    ctx.translate(-headPart.pivotX, -headPart.pivotY);

    d("side-ear-l", 0, 0, j.earLeftAngle);
    d("side-ear-r", 0, 0, j.earRightAngle);
    d("side-head", 0, 0, 0);
    drawBlinkEyelid(ctx, 200, 165, 13, 14, j.eyeBlink);
    drawBlinkEyelid(ctx, 245, 152, 12, 13, j.eyeBlink);
    ctx.restore();
  } else if (mode === "sit") {
    const by = (j.bodyY - 5) * 1.1;
    d("sit-tail", 26, 6 + by * 0.4, -j.tailAngle * 1.15);
    d("sit-body", 0, by * 0.5, j.bodyTilt * 0.12, j.bodyScaleX, j.bodyScaleY);

    const headPart = LUFFY_RIG_PARTS["sit-head-main"];
    ctx.save();
    ctx.translate(
      headPart.pivotX + j.headX + Math.sin(globalTimeSec * 0.7) * 2.5,
      headPart.pivotY + j.headY * 0.6 + by * 0.4
    );
    ctx.rotate((j.headAngle * Math.PI) / 180);
    ctx.translate(-headPart.pivotX, -headPart.pivotY);

    d("sit-head-main", 0, 0, 0);

    const perkAlpha = Math.max(
      0,
      Math.min(1, (Math.sin(globalTimeSec * 0.55) - 0.3) * 1.45)
    );
    const squintAlpha = Math.max(
      0,
      Math.min(1, (Math.sin(globalTimeSec * 0.38 + 2.1) - 0.48) * 1.6)
    );

    if (perkAlpha > 0.02) {
      d("sit-head-perked", 0, 0, 0, 1, 1, perkAlpha);
    }
    if (squintAlpha > 0.02) {
      d("sit-head-squint", 0, 0, 0, 1, 1, squintAlpha);
    }

    const pantBob = Math.sin(globalTimeSec * 6.5);
    d(
      "sit-tongue",
      0,
      pantBob * 2.2,
      j.tongueWag * 6,
      1,
      0.96 + pantBob * 0.08
    );

    if (squintAlpha < 0.6) {
      drawBlinkEyelid(ctx, 139, 161, 16, 17, j.eyeBlink);
      drawBlinkEyelid(ctx, 201, 161, 16, 17, j.eyeBlink);
    }
    ctx.restore();
  } else if (mode === "lick") {
    const wave = Math.sin(stateElapsedSec * 7.5);
    d("sit-tail", 26, 6, -j.tailAngle * 1.1);
    d("lick-body", 0, (j.bodyY - 5) * 0.5, 0, j.bodyScaleX, j.bodyScaleY);
    d("lick-head", 0, wave * 2.5, 4 + wave * 4);
    d("lick-paw", 0, -4 + wave * 5, -6 + wave * 6);
    d("lick-tongue", 0, -3 + wave * 4, -8 + wave * 10, 1, 0.9 + wave * 0.14);
  } else if (mode === "scratch") {
    const isShaking = stateElapsedSec > 2.65;
    const pumping = stateElapsedSec >= 0.25 && stateElapsedSec <= 2.55;
    const pump = pumping ? Math.sin(stateElapsedSec * 58) : 0;
    const shake = isShaking ? Math.sin(stateElapsedSec * 42) : 0;

    d("scratch-tail", 0, 0, j.tailAngle * 0.8);
    d("scratch-body", 0, 0, shake * 3.5);
    d(
      "scratch-head",
      shake * 4.5 + pump * 1.4,
      0,
      isShaking ? shake * 14 : -4 + pump * 2.4
    );
    d(
      "scratch-tongue",
      shake * 4,
      2 + Math.sin(stateElapsedSec * 12) * 2,
      -4 + Math.sin(stateElapsedSec * 14) * 6 + shake * 10
    );
    d(
      "scratch-leg",
      0,
      pumping ? -5 + pump * 7 : 4,
      pumping ? -12 + pump * 11 : 8
    );
  } else if (mode === "squat") {
    const strain = Math.sin(stateElapsedSec * 28);
    d("squat-tail", 0, 0, -18 + Math.sin(stateElapsedSec * 18) * 5);
    d(
      "squat-body",
      0,
      4 + strain * 1.2,
      0,
      1.04 + strain * 0.02,
      0.94 - strain * 0.015
    );
    d(
      "squat-head",
      strain * 1.5,
      5 + strain * 1.2,
      Math.sin(stateElapsedSec * 14) * 2
    );
  }

  ctx.restore();
}

export const LuffyDisneyCanvas = forwardRef<
  LuffyDisneyCanvasHandle,
  LuffyDisneyCanvasProps
>(function LuffyDisneyCanvas(
  { className = "h-full w-full", autoIdle = false, maxDpr = 2 },
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const maxDprRef = useRef(maxDpr);
  maxDprRef.current = maxDpr;
  const modeRef = useRef<{
    current: LuffyRigMode;
    prev: LuffyRigMode | null;
    blendStartMs: number;
  }>({
    current: "side",
    prev: null,
    blendStartMs: 0,
  });

  const renderFrame = (
    state: LuffyState,
    joints: LuffyJoints,
    stateElapsedSec: number,
    globalTimeSec: number,
    facing: 1 | -1
  ) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    ensurePreloaded();

    const cssW = canvas.clientWidth || 156;
    const cssH = canvas.clientHeight || 168;
    const dpr =
      typeof window !== "undefined"
        ? Math.min(window.devicePixelRatio || 1, maxDprRef.current)
        : 1;
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    // Smooth ground shadow under Luffy's paws
    const shadowRx = Math.max(12, cssW * 0.34 * joints.shadowScale);
    const shadowGrad = ctx.createRadialGradient(
      cssW * 0.5,
      cssH - 12,
      2,
      cssW * 0.5,
      cssH - 12,
      shadowRx
    );
    shadowGrad.addColorStop(
      0,
      `rgba(24, 34, 24, ${(joints.shadowOpacity * 0.85).toFixed(3)})`
    );
    shadowGrad.addColorStop(1, "rgba(24, 34, 24, 0)");
    ctx.save();
    ctx.translate(cssW * 0.5, cssH - 12);
    ctx.scale(1, 0.24);
    ctx.beginPath();
    ctx.arc(0, 0, shadowRx, 0, Math.PI * 2);
    ctx.fillStyle = shadowGrad;
    ctx.fill();
    ctx.restore();

    // Smooth cross-fade between rig modes (~160ms)
    const nextMode = getRigModeForState(state, stateElapsedSec);
    const nowMs = performance.now();
    const m = modeRef.current;
    if (nextMode !== m.current) {
      m.prev = m.current;
      m.current = nextMode;
      m.blendStartMs = nowMs;
    }

    const blendP = m.prev ? Math.min(1, (nowMs - m.blendStartMs) / 160) : 1;
    if (m.prev && blendP < 1) {
      drawRigMode(
        ctx,
        m.prev,
        joints,
        stateElapsedSec,
        globalTimeSec,
        facing,
        cssW,
        cssH,
        1 - blendP
      );
    } else if (blendP >= 1) {
      m.prev = null;
    }

    drawRigMode(
      ctx,
      m.current,
      joints,
      stateElapsedSec,
      globalTimeSec,
      facing,
      cssW,
      cssH,
      blendP
    );
  };

  useImperativeHandle(ref, () => ({ renderFrame }), []);

  useEffect(() => {
    ensurePreloaded();
    if (!autoIdle) return;

    const MIN_FRAME_MS = 32;
    let raf = 0;
    let lastTs = performance.now();
    let globalTime = 0;
    let nextBlinkAt = 2.1;
    let current = createNeutralJoints();

    const tick = (now: number) => {
      if (typeof document !== "undefined" && document.hidden) {
        lastTs = now;
        raf = requestAnimationFrame(tick);
        return;
      }
      if (now - lastTs < MIN_FRAME_MS) {
        raf = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(0.08, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      globalTime += dt;

      let blink = 0;
      if (globalTime >= nextBlinkAt) {
        const bElapsed = globalTime - nextBlinkAt;
        if (bElapsed < 0.16) {
          blink = Math.sin((bElapsed / 0.16) * Math.PI);
        } else {
          nextBlinkAt = globalTime + 2.2 + Math.random() * 2.5;
        }
      }

      const target = computeTargetJoints("sitting", globalTime, globalTime, blink);
      current = lerpJoints(current, target, 1 - Math.exp(-12 * dt));
      renderFrame("sitting", current, globalTime, globalTime, 1);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [autoIdle]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
    />
  );
});
