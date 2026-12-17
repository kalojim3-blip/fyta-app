"use client";

import React from "react";
import { Loader2, Undo2, X } from "lucide-react";

export interface UndoToastProps {
  message: string | null;
  canUndo?: boolean;
  undoBusy?: boolean;
  onUndo?: () => void;
  onDismiss?: () => void;
}

export function UndoToast({
  message,
  canUndo = false,
  undoBusy = false,
  onUndo,
  onDismiss,
}: UndoToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[82px] left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-[444px] -translate-x-1/2"
    >
      <div className="ghibli-card-strong flex items-center justify-between gap-2.5 px-3.5 py-2.5">
        <p className="min-w-0 flex-1 text-xs font-extrabold leading-snug text-[var(--ink-primary)] sm:text-sm">
          {message}
        </p>

        <div className="flex shrink-0 items-center gap-1.5">
          {canUndo && onUndo && (
            <button
              type="button"
              disabled={undoBusy}
              onClick={onUndo}
              className="ghibli-btn-primary inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold disabled:opacity-60"
            >
              {undoBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Undo2 className="h-3.5 w-3.5" />
              )}
              <span>Αναίρεση</span>
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Κλείσιμο ειδοποίησης"
              className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--ink-secondary)] transition active:bg-[var(--surface-soft)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
