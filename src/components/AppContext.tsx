"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  LUFFY_MUTED_KEY,
  LUFFY_VISIBLE_KEY,
  LuffyScreen,
} from "@/lib/luffy";
import { THEME_MUSIC_MUTED_KEY } from "@/lib/theme-music";
import {
  DEFAULT_PROFILE_THEME,
  MAX_PROFILES,
  PROFILE_AVATAR_OPTIONS,
  ProfileAvatarColor,
  ProfileLoginOption,
  PublicProfile,
  resolveProfileTheme,
} from "@/lib/types";

interface AuthStatus {
  loading: boolean;
  configured: boolean;
  schemaReady: boolean;
  hasPin: boolean;
  authenticated: boolean;
  maxProfiles: number;
  pushConfigured: boolean;
  vapidPublicKey: string;
  profiles: ProfileLoginOption[];
  currentProfile: PublicProfile | null;
}

export type MusicPlaybackState = "idle" | "playing" | "waiting_tap";

interface AppContextValue {
  auth: AuthStatus;
  dueCount: number;
  setDueCount: React.Dispatch<React.SetStateAction<number>>;
  theme: ProfileAvatarColor;
  setTheme: (next: ProfileAvatarColor) => void;
  musicMuted: boolean;
  setMusicMuted: (muted: boolean) => void;
  toggleMusicMuted: () => void;
  musicPlaybackState: MusicPlaybackState;
  setMusicPlaybackState: (state: MusicPlaybackState) => void;
  luffyMuted: boolean;
  setLuffyMuted: (muted: boolean) => void;
  toggleLuffyMuted: () => void;
  luffyVisible: boolean;
  setLuffyVisible: (visible: boolean) => void;
  toggleLuffyVisible: () => void;
  luffyScreenOverride: LuffyScreen | null;
  setLuffyScreenOverride: (screen: LuffyScreen | null) => void;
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
    pushConfigured: false,
    vapidPublicKey: "",
    profiles: [],
    currentProfile: null,
  });
  const [dueCount, setDueCount] = useState(0);
  const [theme, setThemeState] = useState<ProfileAvatarColor>(DEFAULT_PROFILE_THEME);
  const [musicMuted, setMusicMutedState] = useState(false);
  const [musicPlaybackState, setMusicPlaybackState] =
    useState<MusicPlaybackState>("idle");
  const [luffyMuted, setLuffyMutedState] = useState(false);
  const [luffyVisible, setLuffyVisibleState] = useState(true);
  const [luffyScreenOverride, setLuffyScreenOverride] =
    useState<LuffyScreen | null>(null);

  const setTheme = useCallback((next: ProfileAvatarColor) => {
    setThemeState(resolveProfileTheme(next));
  }, []);

  const setMusicMuted = useCallback((muted: boolean) => {
    setMusicMutedState(muted);
    try {
      localStorage.setItem(THEME_MUSIC_MUTED_KEY, muted ? "1" : "0");
    } catch {
      // Αγνοούμε σιωπηλά
    }
  }, []);

  const toggleMusicMuted = useCallback(() => {
    setMusicMutedState((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(THEME_MUSIC_MUTED_KEY, next ? "1" : "0");
      } catch {
        // Αγνοούμε σιωπηλά
      }
      return next;
    });
  }, []);

  const setLuffyMuted = useCallback((muted: boolean) => {
    setLuffyMutedState(muted);
    try {
      localStorage.setItem(LUFFY_MUTED_KEY, muted ? "1" : "0");
    } catch {
      // Αγνοούμε σιωπηλά
    }
  }, []);

  const toggleLuffyMuted = useCallback(() => {
    setLuffyMutedState((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(LUFFY_MUTED_KEY, next ? "1" : "0");
      } catch {
        // Αγνοούμε σιωπηλά
      }
      return next;
    });
  }, []);

  const setLuffyVisible = useCallback((visible: boolean) => {
    setLuffyVisibleState(visible);
    try {
      localStorage.setItem(LUFFY_VISIBLE_KEY, visible ? "1" : "0");
    } catch {
      // Αγνοούμε σιωπηλά
    }
  }, []);

  const toggleLuffyVisible = useCallback(() => {
    setLuffyVisibleState((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(LUFFY_VISIBLE_KEY, next ? "1" : "0");
      } catch {
        // Αγνοούμε σιωπηλά
      }
      return next;
    });
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("fyta_theme");
      if (saved) {
        setThemeState(resolveProfileTheme(saved));
      }
      const savedMuted = localStorage.getItem(LUFFY_MUTED_KEY);
      if (savedMuted === "1") {
        setLuffyMutedState(true);
      }
      const savedMusicMuted = localStorage.getItem(THEME_MUSIC_MUTED_KEY);
      if (savedMusicMuted === "1") {
        setMusicMutedState(true);
      }
      const savedVisible = localStorage.getItem(LUFFY_VISIBLE_KEY);
      if (savedVisible === "0") {
        setLuffyVisibleState(false);
      }
    } catch {
      // Αγνοούμε σιωπηλά αν δεν υπάρχει πρόσβαση στο localStorage
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("fyta_theme", theme);
    } catch {
      // Αγνοούμε σιωπηλά
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    const themeOpt = PROFILE_AVATAR_OPTIONS.find((o) => o.value === theme);
    if (meta && themeOpt) {
      meta.setAttribute("content", themeOpt.themeColor);
    }
  }, [theme]);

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
        pushConfigured?: boolean;
        vapidPublicKey?: string;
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
        pushConfigured: Boolean(data.pushConfigured),
        vapidPublicKey: typeof data.vapidPublicKey === "string" ? data.vapidPublicKey : "",
        profiles: Array.isArray(data.profiles) ? data.profiles : [],
        currentProfile: data.currentProfile ?? null,
      };
      setAuth(nextAuth);
      if (nextAuth.currentProfile) {
        setThemeState(resolveProfileTheme(nextAuth.currentProfile.avatar_color));
      }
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
        pushConfigured: false,
        vapidPublicKey: "",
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
        theme,
        setTheme,
        musicMuted,
        setMusicMuted,
        toggleMusicMuted,
        musicPlaybackState,
        setMusicPlaybackState,
        luffyMuted,
        setLuffyMuted,
        toggleLuffyMuted,
        luffyVisible,
        setLuffyVisible,
        toggleLuffyVisible,
        luffyScreenOverride,
        setLuffyScreenOverride,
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

export function useLuffyScreen(screen: LuffyScreen | null) {
  const { setLuffyScreenOverride } = useAppContext();
  useEffect(() => {
    setLuffyScreenOverride(screen);
    return () => {
      setLuffyScreenOverride(null);
    };
  }, [screen, setLuffyScreenOverride]);
}
