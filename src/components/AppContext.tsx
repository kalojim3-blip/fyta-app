"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  LUFFY_MUTED_KEY,
  LUFFY_VISIBLE_KEY,
  LuffyScreen,
} from "@/lib/luffy";
import {
  BeforeInstallPromptEvent,
  BrowserInstallEnvironment,
  buildAndroidChromeIntentUrl,
  detectBrowserInstallEnvironment,
  InAppBrowserName,
  isAppInstalledStandalone,
} from "@/lib/pwa-install";
import { THEME_MUSIC_MUTED_KEY } from "@/lib/theme-music";
import {
  DEFAULT_PROFILE_THEME,
  MAX_PROFILES,
  PlantWithMeta,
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

interface AppCachePayload {
  savedAt: number;
  maxProfiles: number;
  pushConfigured: boolean;
  vapidPublicKey: string;
  profiles: ProfileLoginOption[];
  currentProfile: PublicProfile;
  plants: PlantWithMeta[];
}

const APP_CACHE_KEY = "fyta_app_cache_v1";
const APP_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MEDIA_CACHE_NAME = "fyta-media-v1";

function sortPlantsList(list: PlantWithMeta[]): PlantWithMeta[] {
  return [...list].sort((a, b) => {
    const dateDiff = a.next_check_date.localeCompare(b.next_check_date);
    if (dateDiff !== 0) return dateDiff;
    return b.created_at.localeCompare(a.created_at);
  });
}

function readAppCache(): AppCachePayload | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(APP_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppCachePayload>;
    if (
      !parsed ||
      typeof parsed.savedAt !== "number" ||
      Date.now() - parsed.savedAt > APP_CACHE_TTL_MS ||
      !parsed.currentProfile ||
      !Array.isArray(parsed.plants)
    ) {
      return null;
    }
    return {
      savedAt: parsed.savedAt,
      maxProfiles:
        typeof parsed.maxProfiles === "number" ? parsed.maxProfiles : MAX_PROFILES,
      pushConfigured: Boolean(parsed.pushConfigured),
      vapidPublicKey:
        typeof parsed.vapidPublicKey === "string" ? parsed.vapidPublicKey : "",
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
      currentProfile: parsed.currentProfile,
      plants: parsed.plants,
    };
  } catch {
    return null;
  }
}

function writeAppCache(payload: Omit<AppCachePayload, "savedAt">): void {
  if (typeof window === "undefined") return;
  try {
    const full: AppCachePayload = {
      ...payload,
      savedAt: Date.now(),
    };
    localStorage.setItem(APP_CACHE_KEY, JSON.stringify(full));
  } catch {
    // Αγνοούμε σιωπηλά αν ο χώρος αποθήκευσης είναι γεμάτος
  }
}

function clearAppCache(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(APP_CACHE_KEY);
  } catch {
    // Αγνοούμε σιωπηλά
  }
}

export interface PwaInstallContextValue {
  isInstalled: boolean;
  canPromptInstall: boolean;
  isIos: boolean;
  isAndroid: boolean;
  isAndroidInApp: boolean;
  inAppName: InAppBrowserName;
  promptInstall: () => Promise<"accepted" | "dismissed" | "unavailable">;
  getChromeIntentUrl: (targetUrl?: string) => string | null;
}

interface AppContextValue {
  auth: AuthStatus;
  dueCount: number;
  setDueCount: React.Dispatch<React.SetStateAction<number>>;
  plants: PlantWithMeta[];
  plantsLoading: boolean;
  plantsLoaded: boolean;
  plantsError: string | null;
  refreshPlants: (options?: { silent?: boolean }) => Promise<void>;
  upsertPlant: (plant: PlantWithMeta) => void;
  upsertPlants: (updatedPlants: PlantWithMeta[]) => void;
  removePlant: (plantId: string) => void;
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
  pwaInstall: PwaInstallContextValue;
  refreshAuth: (options?: { withPlants?: boolean }) => Promise<void>;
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
  const [plants, setPlants] = useState<PlantWithMeta[]>([]);
  const [plantsLoading, setPlantsLoading] = useState(false);
  const [plantsLoaded, setPlantsLoaded] = useState(false);
  const [plantsError, setPlantsError] = useState<string | null>(null);

  const [theme, setThemeState] = useState<ProfileAvatarColor>(DEFAULT_PROFILE_THEME);
  const [musicMuted, setMusicMutedState] = useState(false);
  const [musicPlaybackState, setMusicPlaybackState] =
    useState<MusicPlaybackState>("idle");
  const [luffyMuted, setLuffyMutedState] = useState(false);
  const [luffyVisible, setLuffyVisibleState] = useState(true);
  const [luffyScreenOverride, setLuffyScreenOverride] =
    useState<LuffyScreen | null>(null);

  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [canPromptInstall, setCanPromptInstall] = useState(false);
  const [browserEnv, setBrowserEnv] = useState<BrowserInstallEnvironment>({
    isAndroid: false,
    isIos: false,
    isInApp: false,
    isAndroidInApp: false,
    inAppName: null,
  });

  const authRef = useRef(auth);
  authRef.current = auth;
  const plantsLoadedRef = useRef(plantsLoaded);
  plantsLoadedRef.current = plantsLoaded;
  const plantsRef = useRef(plants);
  plantsRef.current = plants;

  const syncCacheSnapshot = useCallback(
    (nextAuth: AuthStatus, nextPlants: PlantWithMeta[]) => {
      if (nextAuth.authenticated && nextAuth.currentProfile) {
        writeAppCache({
          maxProfiles: nextAuth.maxProfiles,
          pushConfigured: nextAuth.pushConfigured,
          vapidPublicKey: nextAuth.vapidPublicKey,
          profiles: nextAuth.profiles,
          currentProfile: nextAuth.currentProfile,
          plants: nextPlants,
        });
      }
    },
    []
  );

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

  const upsertPlant = useCallback(
    (plant: PlantWithMeta) => {
      setPlants((prev) => {
        const exists = prev.some((p) => p.id === plant.id);
        const updated = exists
          ? prev.map((p) => (p.id === plant.id ? plant : p))
          : [...prev, plant];
        const sorted = sortPlantsList(updated);
        setDueCount(sorted.filter((p) => p.is_due_today).length);
        syncCacheSnapshot(authRef.current, sorted);
        return sorted;
      });
      setPlantsLoaded(true);
      setPlantsError(null);
    },
    [syncCacheSnapshot]
  );

  const upsertPlants = useCallback(
    (updatedPlants: PlantWithMeta[]) => {
      if (updatedPlants.length === 0) return;
      setPlants((prev) => {
        const byId = new Map(updatedPlants.map((p) => [p.id, p]));
        const nextList = prev.map((p) => byId.get(p.id) ?? p);
        const existingIds = new Set(prev.map((p) => p.id));
        for (const p of updatedPlants) {
          if (!existingIds.has(p.id)) {
            nextList.push(p);
          }
        }
        const sorted = sortPlantsList(nextList);
        setDueCount(sorted.filter((p) => p.is_due_today).length);
        syncCacheSnapshot(authRef.current, sorted);
        return sorted;
      });
      setPlantsLoaded(true);
      setPlantsError(null);
    },
    [syncCacheSnapshot]
  );

  const removePlant = useCallback(
    (plantId: string) => {
      setPlants((prev) => {
        const filtered = prev.filter((p) => p.id !== plantId);
        setDueCount(filtered.filter((p) => p.is_due_today).length);
        syncCacheSnapshot(authRef.current, filtered);
        return filtered;
      });
    },
    [syncCacheSnapshot]
  );

  const refreshPlants = useCallback(
    async (options?: { silent?: boolean }) => {
      const silent = options?.silent ?? plantsLoadedRef.current;
      if (!silent) {
        setPlantsLoading(true);
      }
      setPlantsError(null);

      try {
        const res = await fetch("/api/plants", { cache: "no-store" });
        const data = (await res.json().catch(() => ({}))) as {
          plants?: PlantWithMeta[];
          error?: string;
        };

        if (!res.ok) {
          if (!plantsLoadedRef.current) {
            setPlantsError(data.error || "Δεν ήταν δυνατή η φόρτωση των φυτών.");
          }
          return;
        }

        if (Array.isArray(data.plants)) {
          const sorted = sortPlantsList(data.plants);
          setPlants(sorted);
          setPlantsLoaded(true);
          setDueCount(sorted.filter((p) => p.is_due_today).length);
          syncCacheSnapshot(authRef.current, sorted);
        }
      } catch {
        if (!plantsLoadedRef.current) {
          setPlantsError("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά.");
        }
      } finally {
        setPlantsLoading(false);
      }
    },
    [syncCacheSnapshot]
  );

  const refreshDueCount = useCallback(async () => {
    await refreshPlants({ silent: true });
  }, [refreshPlants]);

  const refreshAuth = useCallback(
    async (options?: { withPlants?: boolean }) => {
      const shouldFetchPlants =
        options?.withPlants ?? !authRef.current.authenticated;
      try {
        const url = shouldFetchPlants
          ? "/api/auth/status?withPlants=1"
          : "/api/auth/status";
        const res = await fetch(url, { cache: "no-store" });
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
          plants?: PlantWithMeta[];
        };

        const nextAuth: AuthStatus = {
          loading: false,
          configured: Boolean(data.configured),
          schemaReady: Boolean(data.schemaReady),
          hasPin: Boolean(data.hasPin),
          authenticated: Boolean(data.authenticated),
          maxProfiles: data.maxProfiles ?? MAX_PROFILES,
          pushConfigured: Boolean(data.pushConfigured),
          vapidPublicKey:
            typeof data.vapidPublicKey === "string" ? data.vapidPublicKey : "",
          profiles: Array.isArray(data.profiles) ? data.profiles : [],
          currentProfile: data.currentProfile ?? null,
        };

        const prevProfileId = authRef.current.currentProfile?.id ?? null;
        const nextProfileId = nextAuth.currentProfile?.id ?? null;
        const profileSwitched =
          Boolean(prevProfileId && nextProfileId && prevProfileId !== nextProfileId);

        setAuth(nextAuth);

        if (nextAuth.currentProfile) {
          setThemeState(resolveProfileTheme(nextAuth.currentProfile.avatar_color));
        }

        if (!nextAuth.authenticated) {
          clearAppCache();
          setPlants([]);
          setPlantsLoaded(false);
          setPlantsLoading(false);
          setPlantsError(null);
          setDueCount(0);
          return;
        }

        if (Array.isArray(data.plants)) {
          const sorted = sortPlantsList(data.plants);
          setPlants(sorted);
          setPlantsLoaded(true);
          setPlantsLoading(false);
          setPlantsError(null);
          setDueCount(sorted.filter((p) => p.is_due_today).length);
          syncCacheSnapshot(nextAuth, sorted);
        } else if (profileSwitched || !plantsLoadedRef.current) {
          await refreshPlants({ silent: !profileSwitched && plantsLoadedRef.current });
        } else {
          syncCacheSnapshot(nextAuth, plantsRef.current);
        }
      } catch {
        // Αν έχουμε ήδη έγκυρο cache στη μνήμη, δεν σβήνουμε την οθόνη σε προσωρινή διακοπή
        if (authRef.current.authenticated && plantsLoadedRef.current) {
          setAuth((prev) => ({ ...prev, loading: false }));
          return;
        }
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
    },
    [refreshPlants, syncCacheSnapshot]
  );

  const lockApp = useCallback(async () => {
    clearAppCache();
    if (typeof window !== "undefined" && "caches" in window) {
      try {
        await window.caches.delete(MEDIA_CACHE_NAME);
      } catch {
        // Αγνοούμε σιωπηλά
      }
    }
    setPlants([]);
    setPlantsLoaded(false);
    setPlantsLoading(false);
    setPlantsError(null);
    setDueCount(0);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    await refreshAuth({ withPlants: false });
  }, [refreshAuth]);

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

    const cached = readAppCache();
    if (cached) {
      const sorted = sortPlantsList(cached.plants);
      setAuth({
        loading: false,
        configured: true,
        schemaReady: true,
        hasPin: true,
        authenticated: true,
        maxProfiles: cached.maxProfiles,
        pushConfigured: cached.pushConfigured,
        vapidPublicKey: cached.vapidPublicKey,
        profiles: cached.profiles,
        currentProfile: cached.currentProfile,
      });
      setThemeState(resolveProfileTheme(cached.currentProfile.avatar_color));
      setPlants(sorted);
      setPlantsLoaded(true);
      setPlantsLoading(false);
      setDueCount(sorted.filter((p) => p.is_due_today).length);
    }

    void refreshAuth({ withPlants: true });
  }, [refreshAuth]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const installed = isAppInstalledStandalone();
    setIsInstalled(installed);
    setBrowserEnv(
      detectBrowserInstallEnvironment(
        navigator.userAgent || "",
        navigator.maxTouchPoints
      )
    );

    if (window.__fytaDeferredInstallPrompt && !installed) {
      deferredPromptRef.current = window.__fytaDeferredInstallPrompt;
      setCanPromptInstall(true);
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      const installEvent = event as BeforeInstallPromptEvent;
      deferredPromptRef.current = installEvent;
      window.__fytaDeferredInstallPrompt = installEvent;
      setCanPromptInstall(true);
    };

    const handleEarlyPromptReady = () => {
      if (window.__fytaDeferredInstallPrompt) {
        deferredPromptRef.current = window.__fytaDeferredInstallPrompt;
        setCanPromptInstall(true);
      }
    };

    const handleAppInstalled = () => {
      deferredPromptRef.current = null;
      window.__fytaDeferredInstallPrompt = null;
      setCanPromptInstall(false);
      setIsInstalled(true);
    };

    const mediaQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(display-mode: standalone)")
        : null;
    const handleDisplayModeChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        handleAppInstalled();
      }
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("fyta:install-prompt-ready", handleEarlyPromptReady);
    window.addEventListener("appinstalled", handleAppInstalled);
    window.addEventListener("fyta:app-installed", handleAppInstalled);
    mediaQuery?.addEventListener?.("change", handleDisplayModeChange);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("fyta:install-prompt-ready", handleEarlyPromptReady);
      window.removeEventListener("appinstalled", handleAppInstalled);
      window.removeEventListener("fyta:app-installed", handleAppInstalled);
      mediaQuery?.removeEventListener?.("change", handleDisplayModeChange);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<
    "accepted" | "dismissed" | "unavailable"
  > => {
    const evt =
      deferredPromptRef.current ??
      (typeof window !== "undefined" ? window.__fytaDeferredInstallPrompt : null);
    if (!evt) return "unavailable";

    try {
      await evt.prompt();
      const choice = await evt.userChoice;
      deferredPromptRef.current = null;
      if (typeof window !== "undefined") {
        window.__fytaDeferredInstallPrompt = null;
      }
      setCanPromptInstall(false);
      if (choice?.outcome === "accepted") {
        setIsInstalled(true);
        return "accepted";
      }
      return "dismissed";
    } catch {
      deferredPromptRef.current = null;
      if (typeof window !== "undefined") {
        window.__fytaDeferredInstallPrompt = null;
      }
      setCanPromptInstall(false);
      return "unavailable";
    }
  }, []);

  const getChromeIntentUrl = useCallback((targetUrl?: string): string | null => {
    const raw =
      targetUrl || (typeof window !== "undefined" ? window.location.href : "");
    return buildAndroidChromeIntentUrl(raw);
  }, []);

  const pwaInstall = useMemo<PwaInstallContextValue>(
    () => ({
      isInstalled,
      canPromptInstall,
      isIos: browserEnv.isIos,
      isAndroid: browserEnv.isAndroid,
      isAndroidInApp: browserEnv.isAndroidInApp,
      inAppName: browserEnv.inAppName,
      promptInstall,
      getChromeIntentUrl,
    }),
    [
      isInstalled,
      canPromptInstall,
      browserEnv.isIos,
      browserEnv.isAndroid,
      browserEnv.isAndroidInApp,
      browserEnv.inAppName,
      promptInstall,
      getChromeIntentUrl,
    ]
  );

  return (
    <AppContext.Provider
      value={{
        auth,
        dueCount,
        setDueCount,
        plants,
        plantsLoading,
        plantsLoaded,
        plantsError,
        refreshPlants,
        upsertPlant,
        upsertPlants,
        removePlant,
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
        pwaInstall,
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
