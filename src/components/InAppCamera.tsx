"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, X } from "lucide-react";

const MAX_CAPTURE_DIM = 1280;

export function isInAppCameraSupported(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  return Boolean(navigator.mediaDevices?.getUserMedia) && window.isSecureContext;
}

interface InAppCameraProps {
  onCapture: (file: File) => void;
  onClose: () => void;
  /** Καλείται όταν η κάμερα δεν μπορεί να ανοίξει (άρνηση άδειας, παλιό κινητό κ.λπ.) */
  onUnavailable: () => void;
}

export function InAppCamera({ onCapture, onClose, onUnavailable }: InAppCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const unavailableRef = useRef(onUnavailable);
  unavailableRef.current = onUnavailable;

  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const stopStream = () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };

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
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => undefined);
          if (!cancelled) setReady(true);
        }
      } catch {
        if (!cancelled) unavailableRef.current();
      }
    };

    void start();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, []);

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
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85)
      );
      if (!blob) throw new Error("no-blob");
      const file = new File([blob], `plant-${Date.now()}.jpg`, { type: "image/jpeg" });
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      onCapture(file);
    } catch {
      setCapturing(false);
      unavailableRef.current();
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
      aria-label="Κάμερα"
    >
      <div className="relative flex-1 overflow-hidden">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className="h-full w-full object-contain"
        />
        {!ready && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white">
            <Loader2 className="h-8 w-8 animate-spin" />
            <p className="text-sm font-bold">Άνοιγμα κάμερας...</p>
            <p className="max-w-[260px] text-center text-xs font-medium text-white/80">
              Αν ρωτήσει το κινητό, πατήστε «Να επιτρέπεται».
            </p>
          </div>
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
    </div>,
    document.body
  );
}
