"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, Loader2, X } from "lucide-react";
import { dataUrlToBlob } from "@/lib/image-compress";

const MAX_CAPTURE_DIM = 1280;
const METADATA_TIMEOUT_MS = 4000;

export function isInAppCameraSupported(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  return Boolean(navigator.mediaDevices?.getUserMedia) && window.isSecureContext;
}

interface InAppCameraProps {
  onCapture: (file: File) => void;
  onClose: () => void;
  /** Καλείται σύγχρονα από πάτημα κουμπιού ώστε Chrome/Safari να διατηρούν το user gesture */
  onFallbackNativeCamera: () => void;
}

export function InAppCamera({
  onCapture,
  onClose,
  onFallbackNativeCamera,
}: InAppCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Κλείδωμα κύλισης φόντου και κλείσιμο με Escape όσο είναι ανοιχτή η κάμερα
  useEffect(() => {
    if (!mounted) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mounted]);

  // Άνοιγμα κάμερας μόνο αφού μπει το <video> στο DOM (αποφυγή race condition)
  useEffect(() => {
    if (!mounted) return;
    let cancelled = false;
    let metadataCleanup: (() => void) | null = null;

    const stopStream = () => {
      metadataCleanup?.();
      metadataCleanup = null;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };

    const waitForVideoReady = (video: HTMLVideoElement): Promise<void> =>
      new Promise((resolve) => {
        if (video.videoWidth > 0 && video.videoHeight > 0) {
          resolve();
          return;
        }
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          video.removeEventListener("loadedmetadata", done);
          video.removeEventListener("canplay", done);
          metadataCleanup = null;
          resolve();
        };
        const timer = window.setTimeout(done, METADATA_TIMEOUT_MS);
        video.addEventListener("loadedmetadata", done, { once: true });
        video.addEventListener("canplay", done, { once: true });
        metadataCleanup = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          video.removeEventListener("loadedmetadata", done);
          video.removeEventListener("canplay", done);
        };
      });

    const start = async () => {
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: "environment" },
              width: { ideal: 1280 },
              height: { ideal: 960 },
            },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) {
          stopStream();
          if (!cancelled) setCameraError(true);
          return;
        }

        video.srcObject = stream;
        const playPromise = video.play().catch(() => undefined);
        await Promise.all([playPromise, waitForVideoReady(video)]);
        if (!cancelled) {
          if (video.videoWidth > 0 && video.videoHeight > 0) {
            setReady(true);
          } else {
            stopStream();
            setCameraError(true);
          }
        }
      } catch {
        stopStream();
        if (!cancelled) setCameraError(true);
      }
    };

    void start();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [mounted]);

  const handleCapture = async () => {
    const video = videoRef.current;
    if (!video || !ready || capturing) return;
    const srcW = video.videoWidth;
    const srcH = video.videoHeight;
    if (!srcW || !srcH) return;

    setCapturing(true);
    const ratio = Math.min(1, MAX_CAPTURE_DIM / Math.max(srcW, srcH));
    const width = Math.max(1, Math.round(srcW * ratio));
    const height = Math.max(1, Math.round(srcH * ratio));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    try {
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no-canvas");
      ctx.drawImage(video, 0, 0, width, height);

      let blob = await new Promise<Blob | null>((resolve) => {
        try {
          canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85);
        } catch {
          resolve(null);
        }
      });

      // Fallback για παλαιότερα Android WebView όπου canvas.toBlob επιστρέφει null
      if (!blob) {
        try {
          blob = dataUrlToBlob(canvas.toDataURL("image/jpeg", 0.85));
        } catch {
          blob = null;
        }
      }

      if (!blob) throw new Error("no-blob");
      const file = new File([blob], `plant-${Date.now()}.jpg`, {
        type: "image/jpeg",
      });
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      onCapture(file);
    } catch {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setCapturing(false);
      setReady(false);
      setCameraError(true);
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  };

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[300] flex flex-col bg-black"
      role="dialog"
      aria-modal="true"
      aria-label="Κάμερα"
    >
      <div className="relative flex-1 overflow-hidden">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`h-full w-full object-contain ${cameraError ? "hidden" : ""}`}
        />

        {cameraError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center text-white">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-white/35 bg-white/15">
              <Camera className="h-7 w-7" />
            </div>
            <h2 className="font-display mt-4 text-xl font-extrabold">
              Δεν ήταν δυνατό το άνοιγμα της κάμερας
            </h2>
            <p className="mt-2 max-w-[290px] text-sm font-medium leading-relaxed text-white/85">
              Αν δεν δόθηκε άδεια ή η κάμερα δεν ανταποκρίνεται, μπορείτε να
              ανοίξετε την κάμερα του κινητού σας.
            </p>
            <div className="mt-6 flex w-full max-w-[290px] flex-col gap-2.5">
              <button
                type="button"
                onClick={onFallbackNativeCamera}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-black/20 bg-[#FFFDF6] px-4 text-sm font-extrabold text-[#1F3322] shadow-[0_4px_0_rgba(0,0,0,0.3)] transition active:translate-y-0.5"
              >
                <Camera className="h-4 w-4" />
                <span>Χρήση κάμερας κινητού</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex min-h-[46px] w-full items-center justify-center rounded-2xl border-2 border-white/35 bg-white/10 px-4 text-sm font-bold text-white transition active:scale-[0.98]"
              >
                Κλείσιμο
              </button>
            </div>
          </div>
        ) : (
          <>
            {!ready && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white">
                <Loader2 className="h-8 w-8 animate-spin" />
                <p className="text-sm font-bold">Άνοιγμα κάμερας...</p>
                <p className="max-w-[260px] text-center text-xs font-medium text-white/80">
                  Αν ρωτήσει το κινητό, πατήστε «Να επιτρέπεται».
                </p>
              </div>
            )}

            {ready && (
              <div className="pointer-events-none absolute inset-x-16 top-[max(1.15rem,env(safe-area-inset-top))] flex justify-center">
                <span className="rounded-full bg-black/55 px-3.5 py-1.5 text-center text-xs font-bold text-white/95">
                  Βάλτε και τη γλάστρα στο κάδρο
                </span>
              </div>
            )}
          </>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Κλείσιμο κάμερας"
          className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/60 bg-black/50 text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {!cameraError && (
        <div className="flex items-center justify-center bg-black pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5">
          <button
            type="button"
            onClick={() => void handleCapture()}
            disabled={!ready || capturing}
            aria-label="Λήψη φωτογραφίας"
            className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-transparent transition active:scale-95 disabled:opacity-40"
          >
            <span className="h-14 w-14 rounded-full bg-white" />
          </button>
        </div>
      )}
    </div>,
    document.body
  );
}
