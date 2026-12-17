"use client";

import React, { useEffect } from "react";
import { Music, Play, Volume2, VolumeX } from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import {
  onThemeAudioRunning,
  pauseThemeMusic,
  resumeThemeMusic,
  startThemeMusic,
  stopThemeMusic,
  THEME_TRACK_META,
} from "@/lib/theme-music";
import { isMusicalTheme } from "@/lib/types";

export function ThemeMusicPlayer() {
  const {
    theme,
    musicMuted,
    toggleMusicMuted,
    musicPlaybackState,
    setMusicPlaybackState,
  } = useAppContext();

  const musical = isMusicalTheme(theme);

  useEffect(() => {
    if (!musical || musicMuted) {
      stopThemeMusic();
      setMusicPlaybackState("idle");
      return;
    }

    let unlockDone = false;
    const unsubscribeAudio = onThemeAudioRunning(() => {
      unlockDone = true;
      setMusicPlaybackState("playing");
    });

    const res = startThemeMusic(theme);
    if (res === "playing") {
      unlockDone = true;
      setMusicPlaybackState("playing");
    } else if (res === "blocked") {
      setMusicPlaybackState("waiting_tap");
    } else {
      setMusicPlaybackState("idle");
    }

    const handleUnlock = () => {
      if (unlockDone) return;
      const unlocked = resumeThemeMusic(theme);
      if (unlocked === "playing") {
        unlockDone = true;
        setMusicPlaybackState("playing");
      }
    };

    window.addEventListener("pointerdown", handleUnlock, { passive: true });
    window.addEventListener("keydown", handleUnlock);

    const handleVisibility = () => {
      if (document.hidden) {
        unlockDone = false;
        pauseThemeMusic();
      } else if (!musicMuted) {
        const resumed = resumeThemeMusic(theme);
        if (resumed === "playing") {
          unlockDone = true;
          setMusicPlaybackState("playing");
        } else if (resumed === "blocked") {
          setMusicPlaybackState("waiting_tap");
        }
      }
    };

    const handlePageHide = () => {
      pauseThemeMusic();
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      unsubscribeAudio();
      window.removeEventListener("pointerdown", handleUnlock);
      window.removeEventListener("keydown", handleUnlock);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [theme, musical, musicMuted, setMusicPlaybackState]);

  useEffect(() => {
    return () => {
      stopThemeMusic();
    };
  }, []);

  if (!musical) {
    return null;
  }

  const meta = THEME_TRACK_META[theme];
  const isWaiting = !musicMuted && musicPlaybackState === "waiting_tap";
  const isActivelyPlaying = !musicMuted && musicPlaybackState === "playing";

  const handleBarAction = () => {
    if (isWaiting) {
      const res = resumeThemeMusic(theme);
      if (res === "playing") {
        setMusicPlaybackState("playing");
      }
      return;
    }
    toggleMusicMuted();
  };

  return (
    <div
      role="region"
      aria-label="Έλεγχος μουσικής θέματος"
      className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b-2 border-[var(--ink-border)]/40 bg-[var(--nav-bg)] px-3.5 py-1.5"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--ink-border)]/40 bg-[var(--surface-tinted)] text-[var(--btn-primary-bg)]">
          <Music className="h-3.5 w-3.5" />
        </span>

        {isActivelyPlaying && (
          <span
            aria-hidden="true"
            className="flex h-3.5 items-end gap-0.5 px-0.5"
          >
            <span className="animate-music-bar h-3 w-0.5 rounded-full bg-[var(--btn-primary-bg)]" />
            <span
              className="animate-music-bar h-3 w-0.5 rounded-full bg-[var(--accent-sun)]"
              style={{ animationDelay: "180ms" }}
            />
            <span
              className="animate-music-bar h-3 w-0.5 rounded-full bg-[var(--btn-primary-bg)]"
              style={{ animationDelay: "340ms" }}
            />
          </span>
        )}

        <span className="truncate text-[11px] font-bold text-[var(--ink-primary)]">
          {isWaiting
            ? "Πάτησε για μουσική"
            : musicMuted
              ? `${meta.title} (σίγαση)`
              : meta.title}
        </span>
      </div>

      <button
        type="button"
        onClick={handleBarAction}
        aria-label={
          isWaiting
            ? "Αναπαραγωγή μουσικής θέματος"
            : musicMuted
              ? "Ενεργοποίηση μουσικής θέματος"
              : "Σίγαση μουσικής θέματος"
        }
        className={`inline-flex min-h-[28px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-[11px] font-extrabold transition ${
          isWaiting || !musicMuted
            ? "ghibli-btn-primary"
            : "ghibli-btn-surface text-[var(--ink-secondary)]"
        }`}
      >
        {isWaiting ? (
          <>
            <Play className="h-3 w-3 fill-current" />
            <span>Αναπαραγωγή</span>
          </>
        ) : musicMuted ? (
          <>
            <VolumeX className="h-3 w-3" />
            <span>Ήχος κλειστός</span>
          </>
        ) : (
          <>
            <Volume2 className="h-3 w-3" />
            <span>Σίγαση</span>
          </>
        )}
      </button>
    </div>
  );
}
