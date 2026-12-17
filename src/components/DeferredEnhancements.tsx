"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useAppContext } from "@/components/AppContext";
import { detectBrowserDevicePerf } from "@/lib/device-perf";
import { isMusicalTheme } from "@/lib/types";

const LazyThemeMusicPlayer = dynamic(
  () => import("./ThemeMusicPlayer").then((m) => m.ThemeMusicPlayer),
  { ssr: false }
);

const LazyLuffyStage = dynamic(
  () => import("./LuffyStage").then((m) => m.LuffyStage),
  { ssr: false }
);

export function DeferredThemeMusicPlayer() {
  const { auth, theme } = useAppContext();
  if (!auth.authenticated || !isMusicalTheme(theme)) {
    return null;
  }
  return <LazyThemeMusicPlayer />;
}

export function DeferredLuffyStage() {
  const { auth, luffyVisible } = useAppContext();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!auth.authenticated || !luffyVisible || auth.loading) return;
    if (ready) return;

    const perf = detectBrowserDevicePerf();
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let idleId: number | null = null;

    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    const activate = () => setReady(true);

    if (typeof w.requestIdleCallback === "function") {
      idleId = w.requestIdleCallback(
        () => {
          timeoutId = setTimeout(activate, perf.luffyMountDelayMs);
        },
        { timeout: perf.luffyMountDelayMs + 300 }
      );
    } else {
      timeoutId = setTimeout(activate, perf.luffyMountDelayMs);
    }

    return () => {
      if (idleId !== null && typeof w.cancelIdleCallback === "function") {
        w.cancelIdleCallback(idleId);
      }
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
    };
  }, [auth.authenticated, luffyVisible, auth.loading, ready]);

  if (!auth.authenticated || !luffyVisible || auth.loading || !ready) {
    return null;
  }

  return <LazyLuffyStage />;
}
