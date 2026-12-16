"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { MAX_PROFILES, ProfileLoginOption, PublicProfile } from "@/lib/types";

interface AuthStatus {
  loading: boolean;
  configured: boolean;
  schemaReady: boolean;
  hasPin: boolean;
  authenticated: boolean;
  maxProfiles: number;
  profiles: ProfileLoginOption[];
  currentProfile: PublicProfile | null;
}

interface AppContextValue {
  auth: AuthStatus;
  dueCount: number;
  setDueCount: React.Dispatch<React.SetStateAction<number>>;
  refreshAuth: () => Promise<void>;
  refreshDueCount: () => Promise<void>;
  lockApp: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [auth, setAuth] = useState<AuthStatus>({
    loading: true,
    configured: true,
    schemaReady: false,
    hasPin: false,
    authenticated: false,
    maxProfiles: MAX_PROFILES,
    profiles: [],
    currentProfile: null,
  });
  const [dueCount, setDueCount] = useState(0);

  const refreshDueCount = useCallback(async () => {
    try {
      const res = await fetch("/api/plants", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        plants?: Array<{ is_due_today: boolean }>;
      };
      if (Array.isArray(json.plants)) {
        setDueCount(json.plants.filter((p) => p.is_due_today).length);
      }
    } catch {
      // Αγνοούμε σιωπηλά αν αποτύχει η ενημέρωση μετρητή
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/status", { cache: "no-store" });
      const data = (await res.json()) as {
        configured?: boolean;
        schemaReady?: boolean;
        hasPin?: boolean;
        authenticated?: boolean;
        maxProfiles?: number;
        profiles?: ProfileLoginOption[];
        currentProfile?: PublicProfile | null;
      };
      const nextAuth: AuthStatus = {
        loading: false,
        configured: Boolean(data.configured),
        schemaReady: Boolean(data.schemaReady),
        hasPin: Boolean(data.hasPin),
        authenticated: Boolean(data.authenticated),
        maxProfiles: data.maxProfiles ?? MAX_PROFILES,
        profiles: Array.isArray(data.profiles) ? data.profiles : [],
        currentProfile: data.currentProfile ?? null,
      };
      setAuth(nextAuth);
      if (nextAuth.authenticated) {
        void refreshDueCount();
      }
    } catch {
      setAuth({
        loading: false,
        configured: false,
        schemaReady: false,
        hasPin: false,
        authenticated: false,
        maxProfiles: MAX_PROFILES,
        profiles: [],
        currentProfile: null,
      });
    }
  }, [refreshDueCount]);

  const lockApp = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    setDueCount(0);
    await refreshAuth();
  }, [refreshAuth]);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  return (
    <AppContext.Provider
      value={{
        auth,
        dueCount,
        setDueCount,
        refreshAuth,
        refreshDueCount,
        lockApp,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppContext must be used inside AppProvider");
  }
  return ctx;
}
