"use client";

import { useEffect } from "react";

export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Αγνοούμε σιωπηλά αν δεν υποστηρίζεται στο περιβάλλον δοκιμών
    });
  }, []);

  return null;
}
