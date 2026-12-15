"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

interface AuthStatus {
  loading: boolean;
  configured: boolean;
  hasPin: boolean;
  authenticated: boolean;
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
    hasPin: false,
    authenticated: false,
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
        hasPin?: boolean;
        authenticated?: boolean;
      };
      const nextAuth: AuthStatus = {
        loading: false,
        configured: Boolean(data.configured),
        hasPin: Boolean(data.hasPin),
        authenticated: Boolean(data.authenticated),
      };
      setAuth(nextAuth);
      if (nextAuth.authenticated) {
        void refreshDueCount();
      }
    } catch {
      setAuth({
        loading: false,
        configured: false,
        hasPin: false,
        authenticated: false,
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
