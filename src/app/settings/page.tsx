"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  Send,
  Smartphone,
} from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { formatGreekDate } from "@/lib/dates";

interface NotificationStatusResponse {
  emailConfigured: boolean;
  notificationEmail: string;
  pushConfigured: boolean;
  vapidPublicKey: string;
  pushSubscriptionCount: number;
  lastReminderSentDate: string | null;
  schemaReady: boolean;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function SettingsPage() {
  const { lockApp } = useAppContext();

  const [notifStatus, setNotifStatus] = useState<NotificationStatusResponse | null>(null);
  const [notifLoading, setNotifLoading] = useState(true);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushPermission, setPushPermission] = useState<NotificationPermission>("default");
  const [deviceSubscribed, setDeviceSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [testingNotif, setTestingNotif] = useState(false);
  const [notifMessage, setNotifMessage] = useState<string | null>(null);
  const [notifError, setNotifError] = useState<string | null>(null);

  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadNotificationState = useCallback(async () => {
    setNotifLoading(true);
    try {
      const res = await fetch("/api/notifications/status", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as NotificationStatusResponse;
        setNotifStatus(data);
      }
    } catch {
      // Αγνοούμε σιωπηλά αν αποτύχει προσωρινά
    } finally {
      setNotifLoading(false);
    }

    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      "serviceWorker" in navigator &&
      "PushManager" in window
    ) {
      setPushSupported(true);
      setPushPermission(Notification.permission);
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        setDeviceSubscribed(Boolean(sub));
      } catch {
        setDeviceSubscribed(false);
      }
    } else {
      setPushSupported(false);
    }
  }, []);

  useEffect(() => {
    void loadNotificationState();
  }, [loadNotificationState]);

  const handleEnablePush = async () => {
    setNotifMessage(null);
    setNotifError(null);

    if (!pushSupported) {
      setNotifError(
        "Αυτό το πρόγραμμα περιήγησης δεν υποστηρίζει ειδοποιήσεις οθόνης. Δοκιμάστε από τον Chrome στο Android."
      );
      return;
    }

    if (!notifStatus?.vapidPublicKey) {
      setNotifError("Δεν έχουν ρυθμιστεί ακόμη τα κλειδιά ειδοποιήσεων στον διακομιστή.");
      return;
    }

    setPushBusy(true);
    try {
      const permission = await Notification.requestPermission();
      setPushPermission(permission);

      if (permission !== "granted") {
        setNotifError(
          "Δεν δόθηκε άδεια ειδοποιήσεων. Μπορείτε να την ενεργοποιήσετε από τις ρυθμίσεις του Chrome."
        );
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(notifStatus.vapidPublicKey),
        });
      }

      const res = await fetch("/api/notifications/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setNotifError(data.error || "Δεν ήταν δυνατή η αποθήκευση της συσκευής.");
        return;
      }

      setDeviceSubscribed(true);
      setNotifMessage("Οι ειδοποιήσεις στην οθόνη αυτού του κινητού ενεργοποιήθηκαν!");
      await loadNotificationState();
    } catch {
      setNotifError("Δεν ήταν δυνατή η ενεργοποίηση ειδοποιήσεων σε αυτή τη συσκευή.");
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    setNotifMessage(null);
    setNotifError(null);
    setPushBusy(true);

    try {
      let endpoint = "";
      if ("serviceWorker" in navigator) {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          endpoint = subscription.endpoint;
          await subscription.unsubscribe();
        }
      }

      await fetch("/api/notifications/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });

      setDeviceSubscribed(false);
      setNotifMessage("Οι ειδοποιήσεις οθόνης απενεργοποιήθηκαν για αυτή τη συσκευή.");
      await loadNotificationState();
    } catch {
      setNotifError("Δεν ήταν δυνατή η απενεργοποίηση ειδοποιήσεων.");
    } finally {
      setPushBusy(false);
    }
  };

  const handleSendTestNotification = async () => {
    setNotifMessage(null);
    setNotifError(null);
    setTestingNotif(true);

    try {
      const res = await fetch("/api/notifications/test", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        emailSent?: boolean;
        pushSent?: number;
      };

      if (!res.ok) {
        setNotifError(data.error || "Αποτυχία αποστολής δοκιμαστικής ειδοποίησης.");
        return;
      }

      const parts: string[] = [];
      if (data.emailSent) parts.push("email");
      if ((data.pushSent ?? 0) > 0) parts.push("ειδοποίηση οθόνης");

      setNotifMessage(
        `Στάλθηκε δοκιμαστική ειδοποίηση (${parts.join(" & ")}). Την πρώτη φορά ελέγξτε και τον φάκελο «Ανεπιθύμητη αλληλογραφία» (Junk).`
      );
    } catch {
      setNotifError("Πρόβλημα σύνδεσης κατά την αποστολή δοκιμής.");
    } finally {
      setTestingNotif(false);
    }
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);

    if (!/^\d{4}$/.test(currentPin) || !/^\d{4}$/.test(newPin)) {
      setError("Και οι δύο κωδικοί πρέπει να αποτελούνται από 4 ψηφία.");
      return;
    }

    if (newPin !== confirmPin) {
      setError("Ο νέος κωδικός και η επιβεβαίωση δεν ταιριάζουν.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth/change-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPin, newPin }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Δεν ήταν δυνατή η αλλαγή του PIN.");
        return;
      }

      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
      setMessage("Ο κωδικός PIN άλλαξε επιτυχώς.");
    } catch {
      setError("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="px-4 pt-5 pb-6 space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-[#1F2923]">Ρυθμίσεις</h1>
        <p className="text-xs text-[#5F6F65]">
          Ειδοποιήσεις, ασφάλεια εφαρμογής και εγκατάσταση στο κινητό
        </p>
      </header>

      {/* Καθημερινές ειδοποιήσεις */}
      <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-[#059669]" />
          <h2 className="text-base font-bold text-[#1F2923]">
            Καθημερινές ειδοποιήσεις (09:00)
          </h2>
        </div>

        <div className="rounded-2xl border border-[#E4E0D6] bg-[#FAF9F5] p-3 text-xs space-y-1.5">
          <div className="flex items-center gap-2 font-semibold text-[#1F2923]">
            <Mail className="h-4 w-4 text-[#059669]" />
            <span>
              {notifLoading
                ? "Έλεγχος ρύθμισης email..."
                : notifStatus?.emailConfigured
                  ? `Email: ${notifStatus.notificationEmail}`
                  : "Το email ειδοποιήσεων δεν έχει ρυθμιστεί ακόμη"}
            </span>
          </div>
          <p className="text-[#5F6F65] leading-relaxed">
            Αυτόματος έλεγχος κάθε πρωί γύρω στις 09:00 (ώρα Ελλάδας). Θα λαμβάνετε
            ειδοποίηση <strong>μόνο</strong> τις ημέρες που κάποιο φυτό χρειάζεται
            έλεγχο.
          </p>
          {notifStatus?.lastReminderSentDate && (
            <p className="text-[11px] font-medium text-[#065F46]">
              Τελευταίος έλεγχος: {formatGreekDate(notifStatus.lastReminderSentDate)}
            </p>
          )}
        </div>

        {notifStatus && !notifStatus.schemaReady && (
          <p className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
            Για να αποθηκεύονται οι ειδοποιήσεις κινητού, χρειάζεται να εκτελεστεί η
            σύντομη ενημέρωση βάσης στη Supabase.
          </p>
        )}

        {/* Ειδοποιήσεις στην οθόνη του κινητού */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#1F2923]">
              Ειδοποιήσεις στην οθόνη του κινητού
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 font-semibold ${
                deviceSubscribed
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-stone-100 text-stone-600"
              }`}
            >
              {deviceSubscribed ? "Ενεργές" : "Ανενεργές"}
            </span>
          </div>

          {!pushSupported ? (
            <p className="text-xs text-[#5F6F65]">
              Σε αυτό το πρόγραμμα περιήγησης δεν υποστηρίζονται ειδοποιήσεις οθόνης.
              Ανοίξτε την εφαρμογή από τον Chrome στο κινητό Android.
            </p>
          ) : pushPermission === "denied" ? (
            <p className="text-xs font-medium text-[#C2410C]">
              Οι ειδοποιήσεις είναι μπλοκαρισμένες από το πρόγραμμα περιήγησης. Πατήστε
              το εικονίδιο ρυθμίσεων δίπλα στη διεύθυνση (Chrome) και επιτρέψτε τις
              «Ειδοποιήσεις».
            </p>
          ) : deviceSubscribed ? (
            <button
              type="button"
              disabled={pushBusy}
              onClick={() => void handleDisablePush()}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-[#D7D2C5] bg-[#FAF9F5] text-sm font-semibold text-[#1F2923] transition active:scale-95 disabled:opacity-60"
            >
              <BellOff className="h-4 w-4" />
              {pushBusy ? "Ενημέρωση..." : "Απενεργοποίηση ειδοποιήσεων σε αυτή τη συσκευή"}
            </button>
          ) : (
            <button
              type="button"
              disabled={pushBusy || !notifStatus?.pushConfigured}
              onClick={() => void handleEnablePush()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#059669] to-[#0D9488] text-sm font-bold text-white shadow-sm shadow-emerald-700/20 transition active:scale-95 disabled:opacity-60"
            >
              <Bell className="h-4 w-4" />
              {pushBusy
                ? "Ενεργοποίηση..."
                : "Ενεργοποίηση ειδοποιήσεων σε αυτό το κινητό"}
            </button>
          )}
        </div>

        <button
          type="button"
          disabled={testingNotif || notifLoading}
          onClick={() => void handleSendTestNotification()}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-[#059669]/30 bg-emerald-50 text-sm font-bold text-[#065F46] transition active:scale-95 disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          {testingNotif ? "Αποστολή δοκιμής..." : "Αποστολή δοκιμαστικής ειδοποίησης"}
        </button>

        {notifError && (
          <p className="text-xs font-semibold text-[#C2410C]">{notifError}</p>
        )}
        {notifMessage && (
          <p className="flex items-start gap-1.5 text-xs font-semibold text-[#2D6A4F]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{notifMessage}</span>
          </p>
        )}
      </section>

      {/* Αλλαγή κωδικού PIN */}
      <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-[#2D6A4F]" />
          <h2 className="text-base font-bold text-[#1F2923]">Αλλαγή κωδικού PIN</h2>
        </div>

        <form onSubmit={handleChangePin} className="space-y-3">
          <div>
            <label
              htmlFor="current-pin"
              className="block text-xs font-semibold text-[#5F6F65]"
            >
              Τρέχων κωδικός PIN (4 ψηφία)
            </label>
            <input
              id="current-pin"
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ""))}
              placeholder="••••"
              className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#D7D2C5] bg-[#FAF9F5] px-4 text-base tracking-widest focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="new-pin"
              className="block text-xs font-semibold text-[#5F6F65]"
            >
              Νέος κωδικός PIN (4 ψηφία)
            </label>
            <input
              id="new-pin"
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ""))}
              placeholder="••••"
              className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#D7D2C5] bg-[#FAF9F5] px-4 text-base tracking-widest focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="confirm-pin"
              className="block text-xs font-semibold text-[#5F6F65]"
            >
              Επιβεβαίωση νέου PIN
            </label>
            <input
              id="confirm-pin"
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ""))}
              placeholder="••••"
              className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#D7D2C5] bg-[#FAF9F5] px-4 text-base tracking-widest focus:border-[#2D6A4F] focus:bg-white focus:outline-none"
            />
          </div>

          {error && (
            <p className="text-xs font-semibold text-[#C2410C]">{error}</p>
          )}
          {message && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#2D6A4F]">
              <CheckCircle2 className="h-4 w-4" />
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="min-h-[48px] w-full rounded-2xl bg-gradient-to-r from-[#059669] to-[#0D9488] text-sm font-bold text-white shadow-sm shadow-emerald-700/20 transition active:scale-95 disabled:opacity-60"
          >
            {saving ? "Αποθήκευση..." : "Αλλαγή PIN"}
          </button>
        </form>
      </section>

      {/* Κλείδωμα εφαρμογής */}
      <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 shadow-xs">
        <h2 className="text-base font-bold text-[#1F2923]">Αποσύνδεση / Κλείδωμα</h2>
        <p className="mt-1 text-xs text-[#5F6F65]">
          Η συσκευή παραμένει συνδεδεμένη αυτόματα. Αν θέλετε να ζητηθεί ξανά το PIN,
          πατήστε παρακάτω.
        </p>
        <button
          type="button"
          onClick={() => void lockApp()}
          className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#D7D2C5] bg-[#FAF9F5] text-sm font-semibold text-[#1F2923] transition active:scale-95"
        >
          <Lock className="h-4 w-4" />
          Κλείδωμα εφαρμογής
        </button>
      </section>

      {/* Οδηγίες εγκατάστασης στο Android */}
      <section className="rounded-3xl bg-gradient-to-br from-[#065F46] via-[#047857] to-[#0891B2] p-5 text-white shadow-lg">
        <div className="flex items-center gap-2 text-white">
          <Smartphone className="h-5 w-5" />
          <h2 className="text-base font-extrabold">Εγκατάσταση στο κινητό Android</h2>
        </div>
        <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-white/95">
          <li>Ανοίξτε την εφαρμογή από τον Chrome στο κινητό σας.</li>
          <li>Πατήστε τις 3 τελείες (μενού) επάνω δεξιά.</li>
          <li>
            Επιλέξτε <strong>«Προσθήκη στην αρχική οθόνη»</strong> ή{" "}
            <strong>«Εγκατάσταση εφαρμογής»</strong>.
          </li>
          <li>Θα ανοίγει σαν κανονική εφαρμογή σε πλήρη οθόνη!</li>
        </ol>
      </section>
    </div>
  );
}
