"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  Plus,
  Send,
  Smartphone,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { formatGreekDate } from "@/lib/dates";
import {
  MAX_PROFILES,
  PROFILE_AVATAR_OPTIONS,
  ProfileAvatarColor,
  PublicProfile,
} from "@/lib/types";

interface NotificationStatusResponse {
  emailProvider?: "gmail" | "resend" | "none";
  multiEmailReady?: boolean;
  emailConfigured: boolean;
  notificationEmail: string;
  pushConfigured: boolean;
  vapidPublicKey: string;
  pushSubscriptionCount: number;
  lastReminderSentDate: string | null;
  schemaReady: boolean;
}

interface ProfilesListResponse {
  schemaReady: boolean;
  maxProfiles: number;
  currentProfile: PublicProfile | null;
  profiles: PublicProfile[];
}

function getAvatarGradient(color: ProfileAvatarColor): string {
  return (
    PROFILE_AVATAR_OPTIONS.find((o) => o.value === color)?.gradient ||
    "from-[#059669] to-[#0D9488]"
  );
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
  const { auth, refreshAuth, lockApp } = useAppContext();

  // Προφίλ
  const [profilesSchemaReady, setProfilesSchemaReady] = useState(true);
  const [profilesList, setProfilesList] = useState<PublicProfile[]>([]);
  const [activeProfile, setActiveProfile] = useState<PublicProfile | null>(null);
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profileColor, setProfileColor] = useState<ProfileAvatarColor>("emerald");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  // Νέο προφίλ
  const [showAddProfile, setShowAddProfile] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newProfilePin, setNewProfilePin] = useState("");
  const [newColor, setNewColor] = useState<ProfileAvatarColor>("amber");
  const [addingProfile, setAddingProfile] = useState(false);
  const [manageMsg, setManageMsg] = useState<string | null>(null);
  const [manageErr, setManageErr] = useState<string | null>(null);

  // Επαναφορά PIN / διαγραφή άλλου προφίλ (από κύριο προφίλ)
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPinValue, setResetPinValue] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [manageBusyId, setManageBusyId] = useState<string | null>(null);

  // Ειδοποιήσεις
  const [notifStatus, setNotifStatus] = useState<NotificationStatusResponse | null>(null);
  const [notifLoading, setNotifLoading] = useState(true);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushPermission, setPushPermission] = useState<NotificationPermission>("default");
  const [deviceSubscribed, setDeviceSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [testingNotif, setTestingNotif] = useState(false);
  const [notifMessage, setNotifMessage] = useState<string | null>(null);
  const [notifError, setNotifError] = useState<string | null>(null);

  // Αλλαγή προσωπικού PIN
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [savingPin, setSavingPin] = useState(false);
  const [pinMessage, setPinMessage] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);

  const loadProfiles = useCallback(async () => {
    try {
      const res = await fetch("/api/profiles", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as ProfilesListResponse;
      setProfilesSchemaReady(Boolean(data.schemaReady));
      setProfilesList(Array.isArray(data.profiles) ? data.profiles : []);
      if (data.currentProfile) {
        setActiveProfile(data.currentProfile);
        setProfileName(data.currentProfile.name);
        setProfileEmail(data.currentProfile.email || "");
        setProfileColor(data.currentProfile.avatar_color);
      }
    } catch {
      // Αγνοούμε σιωπηλά
    }
  }, []);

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
    void loadProfiles();
    void loadNotificationState();
  }, [loadProfiles, loadNotificationState]);

  const handleSaveMyProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProfile) return;
    setProfileMsg(null);
    setProfileErr(null);

    if (!profileName.trim()) {
      setProfileErr("Γράψτε ένα όνομα για το προφίλ σας.");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch(`/api/profiles/${activeProfile.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profileName.trim(),
          email: profileEmail.trim(),
          avatar_color: profileColor,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        profile?: PublicProfile;
        error?: string;
      };
      if (!res.ok || !data.profile) {
        setProfileErr(data.error || "Δεν ήταν δυνατή η αποθήκευση του προφίλ.");
        return;
      }

      setProfileMsg("Τα στοιχεία του προφίλ αποθηκεύτηκαν!");
      await Promise.all([loadProfiles(), loadNotificationState(), refreshAuth()]);
    } catch {
      setProfileErr("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setManageMsg(null);
    setManageErr(null);

    if (!newName.trim()) {
      setManageErr("Γράψτε όνομα για το νέο προφίλ.");
      return;
    }
    if (!/^\d{4}$/.test(newProfilePin)) {
      setManageErr("Το PIN του νέου προφίλ πρέπει να έχει 4 ψηφία.");
      return;
    }

    setAddingProfile(true);
    try {
      const res = await fetch("/api/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          email: newEmail.trim(),
          pin: newProfilePin,
          avatar_color: newColor,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        profile?: PublicProfile;
        error?: string;
      };
      if (!res.ok || !data.profile) {
        setManageErr(data.error || "Δεν ήταν δυνατή η προσθήκη προφίλ.");
        return;
      }

      setNewName("");
      setNewEmail("");
      setNewProfilePin("");
      setShowAddProfile(false);
      setManageMsg(`Προστέθηκε το προφίλ «${data.profile.name}»!`);
      await Promise.all([loadProfiles(), refreshAuth()]);
    } catch {
      setManageErr("Πρόβλημα σύνδεσης.");
    } finally {
      setAddingProfile(false);
    }
  };

  const handleResetOtherPin = async (targetId: string) => {
    setManageMsg(null);
    setManageErr(null);

    if (!/^\d{4}$/.test(resetPinValue)) {
      setManageErr("Το νέο PIN πρέπει να αποτελείται από 4 ψηφία.");
      return;
    }

    setManageBusyId(targetId);
    try {
      const res = await fetch(`/api/profiles/${targetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPin: resetPinValue }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setManageErr(data.error || "Δεν ήταν δυνατή η αλλαγή του PIN.");
        return;
      }

      setResetTargetId(null);
      setResetPinValue("");
      setManageMsg("Το PIN του προφίλ ενημερώθηκε!");
    } catch {
      setManageErr("Πρόβλημα σύνδεσης.");
    } finally {
      setManageBusyId(null);
    }
  };

  const handleDeleteProfile = async (targetId: string) => {
    setManageMsg(null);
    setManageErr(null);
    setManageBusyId(targetId);
    try {
      const res = await fetch(`/api/profiles/${targetId}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setManageErr(data.error || "Δεν ήταν δυνατή η διαγραφή του προφίλ.");
        return;
      }

      setConfirmDeleteId(null);
      setManageMsg("Το προφίλ και τα φυτά του διαγράφηκαν.");
      await Promise.all([loadProfiles(), refreshAuth()]);
    } catch {
      setManageErr("Πρόβλημα σύνδεσης.");
    } finally {
      setManageBusyId(null);
    }
  };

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
        emailError?: string;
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
        `Στάλθηκε δοκιμαστική ειδοποίηση (${parts.join(" & ")}).${
          data.emailError ? ` (${data.emailError})` : ""
        }`
      );
    } catch {
      setNotifError("Πρόβλημα σύνδεσης κατά την αποστολή δοκιμής.");
    } finally {
      setTestingNotif(false);
    }
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMessage(null);
    setPinError(null);

    if (!/^\d{4}$/.test(currentPin) || !/^\d{4}$/.test(newPin)) {
      setPinError("Και οι δύο κωδικοί πρέπει να αποτελούνται από 4 ψηφία.");
      return;
    }

    if (newPin !== confirmPin) {
      setPinError("Ο νέος κωδικός και η επιβεβαίωση δεν ταιριάζουν.");
      return;
    }

    setSavingPin(true);
    try {
      const res = await fetch("/api/auth/change-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPin, newPin }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPinError(data.error || "Δεν ήταν δυνατή η αλλαγή του PIN.");
        return;
      }

      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
      setPinMessage("Ο κωδικός PIN άλλαξε επιτυχώς.");
    } catch {
      setPinError("Πρόβλημα σύνδεσης. Δοκιμάστε ξανά.");
    } finally {
      setSavingPin(false);
    }
  };

  const maxProfiles = auth.maxProfiles || MAX_PROFILES;

  return (
    <div className="px-4 pt-5 pb-6 space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-[#1F2923]">Ρυθμίσεις</h1>
        <p className="text-xs text-[#5F6F65]">
          Προφίλ, προσωπικό email, ειδοποιήσεις και ασφάλεια
        </p>
      </header>

      {!profilesSchemaReady && (
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          Για να ενεργοποιηθούν τα πολλαπλά προφίλ και τα προσωπικά email, χρειάζεται η
          σύντομη ενημέρωση βάσης στη Supabase.
        </div>
      )}

      {/* 1. Το Προφίλ μου */}
      {profilesSchemaReady && activeProfile && (
        <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <User className="h-5 w-5 text-[#059669]" />
              <h2 className="text-base font-bold text-[#1F2923]">Το προφίλ μου</h2>
            </div>
            <span className="rounded-full bg-[#E6F7F1] px-2.5 py-0.5 text-[11px] font-bold text-[#065F46]">
              {activeProfile.is_owner ? "Κύριο προφίλ" : "Ενεργό προφίλ"}
            </span>
          </div>

          <form onSubmit={handleSaveMyProfile} className="space-y-3">
            <div>
              <label
                htmlFor="my-profile-name"
                className="block text-xs font-semibold text-[#5F6F65]"
              >
                Όνομα προφίλ
              </label>
              <input
                id="my-profile-name"
                type="text"
                maxLength={40}
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                placeholder="π.χ. Δημήτρης"
                className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#D7D2C5] bg-[#FAF9F5] px-3.5 text-sm font-semibold text-[#1F2923] focus:border-[#059669] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="my-profile-email"
                className="block text-xs font-semibold text-[#5F6F65]"
              >
                Προσωπικό email ειδοποιήσεων
              </label>
              <input
                id="my-profile-email"
                type="email"
                maxLength={160}
                value={profileEmail}
                onChange={(e) => setProfileEmail(e.target.value)}
                placeholder="π.χ. name@gmail.com"
                className="mt-1 min-h-[46px] w-full rounded-2xl border border-[#D7D2C5] bg-[#FAF9F5] px-3.5 text-sm text-[#1F2923] focus:border-[#059669] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#5F6F65]">
                Χρώμα εικονιδίου
              </span>
              <div className="mt-1.5 flex items-center gap-2">
                {PROFILE_AVATAR_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-label={opt.label}
                    onClick={() => setProfileColor(opt.value)}
                    className={`h-9 w-9 rounded-full bg-gradient-to-br ${opt.gradient} transition ${
                      profileColor === opt.value
                        ? "ring-2 ring-[#1F2923] ring-offset-2 scale-105"
                        : "opacity-75"
                    }`}
                  />
                ))}
              </div>
            </div>

            {profileErr && (
              <p className="text-xs font-semibold text-[#C2410C]">{profileErr}</p>
            )}
            {profileMsg && (
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#2D6A4F]">
                <CheckCircle2 className="h-4 w-4" />
                {profileMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="min-h-[46px] w-full rounded-2xl bg-gradient-to-r from-[#059669] to-[#0D9488] text-sm font-bold text-white shadow-sm shadow-emerald-700/20 transition active:scale-95 disabled:opacity-60"
            >
              {savingProfile ? "Αποθήκευση..." : "Αποθήκευση προφίλ"}
            </button>
          </form>
        </section>
      )}

      {/* 2. Καθημερινές ειδοποιήσεις */}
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
                : notifStatus?.notificationEmail
                  ? `Email προφίλ: ${notifStatus.notificationEmail}`
                  : "Δεν έχει οριστεί email σε αυτό το προφίλ"}
            </span>
          </div>
          {!notifLoading && notifStatus && !notifStatus.multiEmailReady && (
            <p className="rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-2 text-[11px] text-amber-900">
              Για να στέλνονται email δωρεάν σε όλα τα προφίλ, χρειάζεται η σύντομη
              ρύθμιση αποστολής Gmail στον διακομιστή.
            </p>
          )}
          <p className="text-[#5F6F65] leading-relaxed">
            Αυτόματος έλεγχος κάθε πρωί γύρω στις 09:00 (ώρα Ελλάδας). Λαμβάνετε email{" "}
            <strong>μόνο</strong> τις ημέρες που κάποιο δικό σας φυτό χρειάζεται έλεγχο.
          </p>
          {notifStatus?.lastReminderSentDate && (
            <p className="text-[11px] font-medium text-[#065F46]">
              Τελευταίος έλεγχος: {formatGreekDate(notifStatus.lastReminderSentDate)}
            </p>
          )}
        </div>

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

      {/* 3. Προφίλ Χρηστών (έως 5) */}
      {profilesSchemaReady && activeProfile && (
        <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#059669]" />
              <h2 className="text-base font-bold text-[#1F2923]">
                Προφίλ χρηστών ({profilesList.length} / {maxProfiles})
              </h2>
            </div>
            {profilesList.length < maxProfiles && (
              <button
                type="button"
                onClick={() => {
                  setShowAddProfile((v) => !v);
                  setManageErr(null);
                  setManageMsg(null);
                }}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#E6F7F1] px-3 text-xs font-bold text-[#065F46]"
              >
                <Plus className="h-3.5 w-3.5" />
                Νέο προφίλ
              </button>
            )}
          </div>

          <p className="text-xs text-[#5F6F65]">
            Κάθε χρήστης έχει τα δικά του φυτά, προσωπικό PIN και δικό του email
            ειδοποιήσεων.
          </p>

          {showAddProfile && profilesList.length < maxProfiles && (
            <form
              onSubmit={handleCreateProfile}
              className="rounded-2xl border border-[#DCE5E0] bg-[#FAF9F5] p-3.5 space-y-2.5"
            >
              <p className="text-xs font-bold text-[#1F2923]">Προσθήκη νέου προφίλ</p>
              <input
                type="text"
                maxLength={40}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Όνομα (π.χ. Μαρία)"
                className="min-h-[44px] w-full rounded-xl border border-[#D7D2C5] bg-white px-3 text-sm text-[#1F2923] focus:border-[#059669] focus:outline-none"
              />
              <input
                type="email"
                maxLength={160}
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Email ειδοποιήσεων (προαιρετικό)"
                className="min-h-[44px] w-full rounded-xl border border-[#D7D2C5] bg-white px-3 text-sm text-[#1F2923] focus:border-[#059669] focus:outline-none"
              />
              <input
                type="password"
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                value={newProfilePin}
                onChange={(e) => setNewProfilePin(e.target.value.replace(/\D/g, ""))}
                placeholder="Κωδικός PIN (4 ψηφία)"
                className="min-h-[44px] w-full rounded-xl border border-[#D7D2C5] bg-white px-3 text-sm tracking-widest text-[#1F2923] focus:border-[#059669] focus:outline-none"
              />
              <div className="flex items-center gap-2 pt-0.5">
                <span className="text-xs text-[#5F6F65]">Χρώμα:</span>
                {PROFILE_AVATAR_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-label={opt.label}
                    onClick={() => setNewColor(opt.value)}
                    className={`h-7 w-7 rounded-full bg-gradient-to-br ${opt.gradient} ${
                      newColor === opt.value
                        ? "ring-2 ring-[#1F2923] ring-offset-1"
                        : "opacity-70"
                    }`}
                  />
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddProfile(false)}
                  className="min-h-[42px] rounded-xl border border-[#D7D2C5] bg-white px-3.5 text-xs font-semibold text-[#1F2923]"
                >
                  Ακύρωση
                </button>
                <button
                  type="submit"
                  disabled={addingProfile}
                  className="min-h-[42px] flex-1 rounded-xl bg-gradient-to-r from-[#059669] to-[#0D9488] text-xs font-bold text-white disabled:opacity-60"
                >
                  {addingProfile ? "Δημιουργία..." : "Δημιουργία προφίλ"}
                </button>
              </div>
            </form>
          )}

          <div className="space-y-2">
            {profilesList.map((p) => {
              const isMe = p.id === activeProfile.id;
              const isBusy = manageBusyId === p.id;
              return (
                <div
                  key={p.id}
                  className="rounded-2xl border border-[#E4E0D6] bg-[#FAF9F5] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${getAvatarGradient(
                          p.avatar_color
                        )} text-xs font-extrabold text-white`}
                      >
                        {p.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#1F2923]">
                          {p.name} {isMe ? "(Εσείς)" : ""}
                        </p>
                        <p className="truncate text-[11px] text-[#5F6F65]">
                          {p.email || "Χωρίς email"}
                        </p>
                      </div>
                    </div>

                    {activeProfile.is_owner && !p.is_owner && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setResetTargetId(resetTargetId === p.id ? null : p.id);
                            setResetPinValue("");
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-xl border border-[#D7D2C5] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1F2923]"
                        >
                          Αλλαγή PIN
                        </button>
                        <button
                          type="button"
                          aria-label={`Διαγραφή ${p.name}`}
                          onClick={() => {
                            setConfirmDeleteId(confirmDeleteId === p.id ? null : p.id);
                            setResetTargetId(null);
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-[#C2410C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {resetTargetId === p.id && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="password"
                        inputMode="numeric"
                        pattern="\d{4}"
                        maxLength={4}
                        value={resetPinValue}
                        onChange={(e) =>
                          setResetPinValue(e.target.value.replace(/\D/g, ""))
                        }
                        placeholder="Νέο 4ψήφιο PIN"
                        className="min-h-[40px] flex-1 rounded-xl border border-[#D7D2C5] bg-white px-3 text-xs tracking-widest focus:border-[#059669] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleResetOtherPin(p.id)}
                        className="min-h-[40px] rounded-xl bg-[#059669] px-3 text-xs font-bold text-white disabled:opacity-60"
                      >
                        Αποθήκευση
                      </button>
                    </div>
                  )}

                  {confirmDeleteId === p.id && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 space-y-2">
                      <p className="text-[11px] font-semibold text-[#9A3412]">
                        Να διαγραφεί το προφίλ «{p.name}» και όλα τα φυτά του;
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[36px] flex-1 rounded-lg border border-[#D7D2C5] bg-white text-xs font-semibold text-[#1F2923]"
                        >
                          Ακύρωση
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDeleteProfile(p.id)}
                          className="min-h-[36px] flex-1 rounded-lg bg-[#C2410C] text-xs font-bold text-white"
                        >
                          Ναι, διαγραφή
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {manageErr && (
            <p className="text-xs font-semibold text-[#C2410C]">{manageErr}</p>
          )}
          {manageMsg && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#2D6A4F]">
              <CheckCircle2 className="h-4 w-4" />
              {manageMsg}
            </p>
          )}
        </section>
      )}

      {/* 4. Αλλαγή προσωπικού PIN */}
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

          {pinError && (
            <p className="text-xs font-semibold text-[#C2410C]">{pinError}</p>
          )}
          {pinMessage && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#2D6A4F]">
              <CheckCircle2 className="h-4 w-4" />
              {pinMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={savingPin}
            className="min-h-[48px] w-full rounded-2xl bg-gradient-to-r from-[#059669] to-[#0D9488] text-sm font-bold text-white shadow-sm shadow-emerald-700/20 transition active:scale-95 disabled:opacity-60"
          >
            {savingPin ? "Αποθήκευση..." : "Αλλαγή PIN"}
          </button>
        </form>
      </section>

      {/* 5. Αλλαγή προφίλ / Κλείδωμα */}
      <section className="rounded-3xl border border-[#E4E0D6] bg-white p-4 shadow-xs">
        <h2 className="text-base font-bold text-[#1F2923]">Αλλαγή προφίλ / Κλείδωμα</h2>
        <p className="mt-1 text-xs text-[#5F6F65]">
          Η συσκευή παραμένει συνδεδεμένη στο προφίλ σας. Πατήστε παρακάτω για να
          κλειδώσετε ή να μπείτε σε άλλο προφίλ.
        </p>
        <button
          type="button"
          onClick={() => void lockApp()}
          className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#D7D2C5] bg-[#FAF9F5] text-sm font-semibold text-[#1F2923] transition active:scale-95"
        >
          <Lock className="h-4 w-4" />
          Αλλαγή προφίλ / Κλείδωμα
        </button>
      </section>

      {/* 6. Οδηγίες εγκατάστασης στο Android */}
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
