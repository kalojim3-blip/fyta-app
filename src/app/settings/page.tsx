"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  BellOff,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Luggage,
  Mail,
  MapPin,
  Music,
  Palette,
  Plus,
  Send,
  Smartphone,
  Trash2,
  User,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useAppContext } from "@/components/AppContext";
import { AppGuideModal } from "@/components/AppGuideModal";
import { GhibliHeaderBackdrop, ThemePreviewSwatch } from "@/components/GhibliScene";
import { InstallAppCard } from "@/components/InstallAppCard";
import { InviteFriendCard } from "@/components/InviteFriendCard";
import { LuffyDisneyCanvas } from "@/components/LuffyDisneyCanvas";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { formatGreekDate } from "@/lib/dates";
import {
  getLuffyReactionMeta,
  LUFFY_REACTION_ORDER,
  LuffyActionType,
} from "@/lib/luffy";
import { playLuffySound } from "@/lib/luffy-sound";
import { playThemeSelectCue, THEME_TRACK_META } from "@/lib/theme-music";
import {
  DEFAULT_PROFILE_AVATAR,
  DEFAULT_PROFILE_THEME,
  DEFAULT_REMINDER_HOUR,
  DEFAULT_WEATHER_CITY,
  formatReminderHourLabel,
  getWeatherCityOption,
  isMusicalTheme,
  MAX_PROFILES,
  PROFILE_AVATAR_ICON_OPTIONS,
  PROFILE_AVATAR_OPTIONS,
  ProfileAvatarColor,
  ProfileAvatarIcon,
  PublicProfile,
  REMINDER_HOUR_OPTIONS,
  resolveProfileAvatar,
  resolveProfileTheme,
  resolveReminderHour,
  resolveWeatherCity,
  WEATHER_CITY_OPTIONS,
  WeatherCity,
} from "@/lib/types";

interface NotificationStatusResponse {
  emailProvider?: "gmail" | "resend" | "none";
  multiEmailReady?: boolean;
  emailConfigured: boolean;
  notificationEmail: string;
  pushConfigured: boolean;
  vapidPublicKey: string;
  pushSubscriptionCount: number;
  endpointRegistered?: boolean;
  reminderHour?: number;
  weatherCity?: WeatherCity;
  lastReminderSentDate: string | null;
  schemaReady: boolean;
}

function isEmailValidFormat(email: string): boolean {
  const clean = email.trim();
  if (!clean) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
}

interface ProfilesListResponse {
  schemaReady: boolean;
  maxProfiles: number;
  currentProfile: PublicProfile | null;
  profiles: PublicProfile[];
}

function getThemeOption(color: ProfileAvatarColor) {
  const normalized = resolveProfileTheme(color);
  return (
    PROFILE_AVATAR_OPTIONS.find((o) => o.value === normalized) ??
    PROFILE_AVATAR_OPTIONS[0]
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
  const {
    auth,
    theme,
    setTheme,
    musicMuted,
    toggleMusicMuted,
    luffyMuted,
    toggleLuffyMuted,
    luffyVisible,
    toggleLuffyVisible,
    refreshAuth,
    lockApp,
  } = useAppContext();

  // Προφίλ
  const [profilesSchemaReady, setProfilesSchemaReady] = useState(true);
  const [profilesList, setProfilesList] = useState<PublicProfile[]>([]);
  const [activeProfile, setActiveProfile] = useState<PublicProfile | null>(null);
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profileColor, setProfileColor] =
    useState<ProfileAvatarColor>(DEFAULT_PROFILE_THEME);
  const [profileAvatar, setProfileAvatar] =
    useState<ProfileAvatarIcon>(DEFAULT_PROFILE_AVATAR);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [savingTheme, setSavingTheme] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  // Νέο προφίλ
  const [showAddProfile, setShowAddProfile] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newProfilePin, setNewProfilePin] = useState("");
  const [newColor, setNewColor] = useState<ProfileAvatarColor>(DEFAULT_PROFILE_THEME);
  const [newAvatar, setNewAvatar] = useState<ProfileAvatarIcon>(DEFAULT_PROFILE_AVATAR);
  const [newWeatherCity, setNewWeatherCity] = useState<WeatherCity | "">("");
  const [addingProfile, setAddingProfile] = useState(false);
  const [manageMsg, setManageMsg] = useState<string | null>(null);
  const [manageErr, setManageErr] = useState<string | null>(null);

  // Επαναφορά PIN / διαγραφή άλλου προφίλ (από κύριο προφίλ)
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPinValue, setResetPinValue] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [manageBusyId, setManageBusyId] = useState<string | null>(null);

  // Προεπισκόπηση ήχου Luffy στις Ρυθμίσεις
  const [soundTestIndex, setSoundTestIndex] = useState(0);
  const [soundTestLabel, setSoundTestLabel] = useState<string | null>(null);

  // Ειδοποιήσεις
  const [notifStatus, setNotifStatus] = useState<NotificationStatusResponse | null>(null);
  const [notifLoading, setNotifLoading] = useState(true);
  const [reminderHour, setReminderHour] = useState<number>(DEFAULT_REMINDER_HOUR);
  const [savingReminderHour, setSavingReminderHour] = useState(false);
  const [weatherCity, setWeatherCity] = useState<WeatherCity>(DEFAULT_WEATHER_CITY);
  const [savingWeatherCity, setSavingWeatherCity] = useState(false);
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
  const [locking, setLocking] = useState(false);
  const [guideModalOpen, setGuideModalOpen] = useState(false);

  const loadProfiles = useCallback(async () => {
    try {
      const res = await fetch("/api/profiles", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json().catch(() => null)) as ProfilesListResponse | null;
      if (!data) return;
      setProfilesSchemaReady(Boolean(data.schemaReady));
      setProfilesList(Array.isArray(data.profiles) ? data.profiles : []);
      if (data.currentProfile) {
        const resolved = resolveProfileTheme(data.currentProfile.avatar_color);
        setActiveProfile(data.currentProfile);
        setProfileName(data.currentProfile.name);
        setProfileEmail(data.currentProfile.email || "");
        setProfileColor(resolved);
        setProfileAvatar(resolveProfileAvatar(data.currentProfile.avatar_icon));
        setReminderHour(resolveReminderHour(data.currentProfile.reminder_hour));
        setWeatherCity(resolveWeatherCity(data.currentProfile.weather_city));
      }
    } catch {
      // Αγνοούμε σιωπηλά
    }
  }, []);

  const loadNotificationState = useCallback(async () => {
    setNotifLoading(true);
    let currentEndpoint = "";
    let hasBrowserSubscription = false;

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
        if (sub) {
          hasBrowserSubscription = true;
          currentEndpoint = sub.endpoint;
        }
      } catch {
        hasBrowserSubscription = false;
      }
    } else {
      setPushSupported(false);
    }

    try {
      const statusUrl = currentEndpoint
        ? `/api/notifications/status?endpoint=${encodeURIComponent(currentEndpoint)}`
        : "/api/notifications/status";
      const res = await fetch(statusUrl, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json().catch(() => null)) as NotificationStatusResponse | null;
        if (data) {
          setNotifStatus(data);
          if (typeof data.reminderHour === "number") {
            setReminderHour(resolveReminderHour(data.reminderHour));
          }
          if (data.weatherCity) {
            setWeatherCity(resolveWeatherCity(data.weatherCity));
          }
          setDeviceSubscribed(
            Boolean(hasBrowserSubscription && data.endpointRegistered)
          );
          return;
        }
      }
      setDeviceSubscribed(false);
    } catch {
      setDeviceSubscribed(false);
    } finally {
      setNotifLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfiles();
    void loadNotificationState();
  }, [loadProfiles, loadNotificationState]);

  const handleSelectTheme = async (nextTheme: ProfileAvatarColor) => {
    if (!activeProfile) return;
    const prevColor = resolveProfileTheme(activeProfile.avatar_color);
    const opt = getThemeOption(nextTheme);
    setProfileMsg(null);
    setProfileErr(null);
    setProfileColor(nextTheme);
    setTheme(nextTheme);
    if (!musicMuted) {
      playThemeSelectCue(nextTheme);
    }
    setSavingTheme(true);

    try {
      const res = await fetch(`/api/profiles/${activeProfile.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar_color: nextTheme }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        profile?: PublicProfile;
        error?: string;
      };
      if (!res.ok || !data.profile) {
        setProfileColor(prevColor);
        setTheme(prevColor);
        setProfileErr(data.error || "Δεν ήταν δυνατή η αποθήκευση του θέματος.");
        return;
      }

      setActiveProfile(data.profile);
      setProfilesList((prev) =>
        prev.map((item) => (item.id === data.profile!.id ? data.profile! : item))
      );
      setProfileMsg(`Το θέμα «${opt.label}» ενεργοποιήθηκε!`);
      await refreshAuth();
    } catch {
      setProfileColor(prevColor);
      setTheme(prevColor);
      setProfileErr("Πρόβλημα σύνδεσης κατά την αποθήκευση του θέματος.");
    } finally {
      setSavingTheme(false);
    }
  };

  const handleSelectAvatar = async (nextAvatar: ProfileAvatarIcon) => {
    if (!activeProfile) return;
    const prevAvatar = resolveProfileAvatar(activeProfile.avatar_icon);
    const opt = PROFILE_AVATAR_ICON_OPTIONS.find((a) => a.value === nextAvatar);
    setProfileMsg(null);
    setProfileErr(null);
    setProfileAvatar(nextAvatar);
    setSavingAvatar(true);

    try {
      const res = await fetch(`/api/profiles/${activeProfile.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar_icon: nextAvatar }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        profile?: PublicProfile;
        error?: string;
      };
      if (!res.ok || !data.profile) {
        setProfileAvatar(prevAvatar);
        setProfileErr(data.error || "Δεν ήταν δυνατή η αποθήκευση του avatar.");
        return;
      }

      setActiveProfile(data.profile);
      setProfilesList((prev) =>
        prev.map((item) => (item.id === data.profile!.id ? data.profile! : item))
      );
      setProfileMsg(`Το avatar «${opt?.label ?? nextAvatar}» αποθηκεύτηκε!`);
      await refreshAuth();
    } catch {
      setProfileAvatar(prevAvatar);
      setProfileErr("Πρόβλημα σύνδεσης κατά την αποθήκευση του avatar.");
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleSaveMyProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProfile) return;
    setProfileMsg(null);
    setProfileErr(null);

    if (!profileName.trim()) {
      setProfileErr("Γράψτε ένα όνομα για το προφίλ σας.");
      return;
    }
    if (!isEmailValidFormat(profileEmail)) {
      setProfileErr("Γράψτε ένα έγκυρο email ή αφήστε το πεδίο κενό.");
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
          avatar_icon: profileAvatar,
          weather_city: weatherCity,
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

      setTheme(profileColor);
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
    if (!isEmailValidFormat(newEmail)) {
      setManageErr("Γράψτε ένα έγκυρο email ή αφήστε το πεδίο κενό.");
      return;
    }
    if (!/^\d{4}$/.test(newProfilePin)) {
      setManageErr("Το PIN του νέου προφίλ πρέπει να έχει 4 ψηφία.");
      return;
    }
    if (!newWeatherCity) {
      setManageErr("Διάλεξε πόλη για το νέο προφίλ.");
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
          avatar_icon: newAvatar,
          weather_city: newWeatherCity,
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
      setNewColor(DEFAULT_PROFILE_THEME);
      setNewAvatar(DEFAULT_PROFILE_AVATAR);
      setNewWeatherCity("");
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

  const handleChangeReminderHour = async (nextHour: number) => {
    const safeHour = resolveReminderHour(nextHour);
    const prevHour = activeProfile
      ? resolveReminderHour(activeProfile.reminder_hour)
      : reminderHour;
    setReminderHour(safeHour);
    if (!activeProfile) return;

    setNotifMessage(null);
    setNotifError(null);
    setSavingReminderHour(true);

    try {
      const res = await fetch(`/api/profiles/${activeProfile.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reminder_hour: safeHour }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        profile?: PublicProfile;
        error?: string;
      };
      if (!res.ok || !data.profile) {
        setReminderHour(prevHour);
        setNotifError(data.error || "Δεν ήταν δυνατή η αποθήκευση της ώρας ειδοποίησης.");
        return;
      }

      setActiveProfile(data.profile);
      setProfilesList((prev) =>
        prev.map((item) => (item.id === data.profile!.id ? data.profile! : item))
      );
      setNotifMessage(
        `Η καθημερινή ώρα ειδοποιήσεων ορίστηκε στις ${formatReminderHourLabel(safeHour)}!`
      );
      await refreshAuth();
    } catch {
      setReminderHour(prevHour);
      setNotifError("Πρόβλημα σύνδεσης κατά την αποθήκευση της ώρας.");
    } finally {
      setSavingReminderHour(false);
    }
  };

  const handleChangeWeatherCity = async (nextCity: WeatherCity) => {
    const safeCity = resolveWeatherCity(nextCity);
    const prevCity = activeProfile
      ? resolveWeatherCity(activeProfile.weather_city)
      : weatherCity;
    const cityLabel = getWeatherCityOption(safeCity).label;
    setWeatherCity(safeCity);
    if (!activeProfile) return;

    setNotifMessage(null);
    setNotifError(null);
    setSavingWeatherCity(true);

    try {
      const res = await fetch(`/api/profiles/${activeProfile.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weather_city: safeCity }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        profile?: PublicProfile;
        error?: string;
      };
      if (!res.ok || !data.profile) {
        setWeatherCity(prevCity);
        setNotifError(
          data.error || "Δεν ήταν δυνατή η αποθήκευση της πόλης καιρού."
        );
        return;
      }

      try {
        for (const opt of WEATHER_CITY_OPTIONS) {
          sessionStorage.removeItem(`fyta_weather_v1:${opt.value}`);
        }
      } catch {
        // Αγνοούμε σιωπηλά
      }

      setActiveProfile(data.profile);
      setProfilesList((prev) =>
        prev.map((item) => (item.id === data.profile!.id ? data.profile! : item))
      );
      setNotifMessage(`Η πόλη για ειδοποιήσεις καιρού ορίστηκε σε «${cityLabel}»!`);
      await refreshAuth();
    } catch {
      setWeatherCity(prevCity);
      setNotifError("Πρόβλημα σύνδεσης κατά την αποθήκευση της πόλης καιρού.");
    } finally {
      setSavingWeatherCity(false);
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
        }
      }

      const res = await fetch("/api/notifications/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(endpoint ? { endpoint } : { all: true }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setNotifError(data.error || "Δεν ήταν δυνατή η απενεργοποίηση ειδοποιήσεων.");
        return;
      }

      setDeviceSubscribed(false);
      setNotifMessage("Οι ειδοποιήσεις οθόνης απενεργοποιήθηκαν για αυτό το προφίλ.");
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
      const data = (await res.json().catch(() => ({}))) as { error?: string };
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
    <div className="space-y-4 px-4 pt-5 pb-6">
      <header>
        <h1 className="font-display text-2xl font-extrabold text-[var(--ink-primary)]">
          Ρυθμίσεις
        </h1>
        <p className="text-xs font-medium text-[var(--ink-secondary)]">
          Προφίλ, θέμα εμφάνισης, email, ειδοποιήσεις και ασφάλεια
        </p>
      </header>

      {!profilesSchemaReady && (
        <div className="ghibli-soft-box border-2 border-[var(--accent-warm)]/40 bg-[var(--accent-warm-soft)] p-4 text-xs font-bold text-[var(--accent-warm-text)]">
          Για να ενεργοποιηθούν τα πολλαπλά προφίλ και τα προσωπικά email, χρειάζεται η
          σύντομη ενημέρωση βάσης στη Supabase.
        </div>
      )}

      {/* 0. Προσκάλεσε έναν φίλο (πάνω-πάνω για άμεση πρόσβαση) */}
      {profilesSchemaReady && activeProfile && (
        <InviteFriendCard
          inviterName={activeProfile.name}
          profilesCount={profilesList.length}
          maxProfiles={maxProfiles}
        />
      )}

      {/* 0β. Τι μπορεί να κάνει η εφαρμογή */}
      <section className="ghibli-card p-4">
        <button
          type="button"
          onClick={() => setGuideModalOpen(true)}
          className="flex w-full items-center justify-between gap-3 text-left transition active:translate-y-0.5"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-[var(--btn-primary-border)]/45 bg-[var(--surface-tinted)] text-[var(--btn-primary-bg)]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
                Τι μπορεί να κάνει η εφαρμογή
              </h2>
              <p className="text-xs font-medium text-[var(--ink-secondary)]">
                Σύντομος οδηγός με τις βασικές λειτουργίες του FytaApp
              </p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-[var(--btn-primary-bg)]" />
        </button>
      </section>

      {/* 1. Το Προφίλ μου & Θέμα εμφάνισης */}
      {profilesSchemaReady && activeProfile && (
        <section className="ghibli-card space-y-3.5 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <ProfileAvatar icon={profileAvatar} themeColor={profileColor} size="md" />
              <div>
                <div className="flex items-center gap-1.5">
                  <User className="h-4 w-4 text-[var(--btn-primary-bg)]" />
                  <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
                    Το προφίλ μου
                  </h2>
                </div>
                <span className="mt-1 inline-block rounded-full border border-[var(--btn-primary-border)]/35 bg-[var(--surface-tinted)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--ink-primary)]">
                  {activeProfile.is_owner ? "Κύριο προφίλ" : "Ενεργό προφίλ"}
                </span>
              </div>
            </div>
          </div>

          <form noValidate onSubmit={handleSaveMyProfile} className="space-y-3.5">
            {/* Επιλογέας Avatar */}
            <div>
              <span className="font-display block text-xs font-extrabold text-[var(--ink-primary)]">
                Avatar προφίλ
              </span>
              <p className="mt-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                Φαίνεται στην αρχική οθόνη και δίπλα στο όνομά σας.
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {PROFILE_AVATAR_ICON_OPTIONS.map((opt) => {
                  const selected = profileAvatar === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={savingAvatar}
                      onClick={() => void handleSelectAvatar(opt.value)}
                      className={`flex flex-col items-center rounded-2xl border-2 px-2 py-2 text-center transition active:scale-95 disabled:opacity-75 ${
                        selected
                          ? "border-[var(--btn-primary-border)] bg-[var(--surface-tinted)] shadow-[0_3px_0_var(--shadow-hard)]"
                          : "border-[var(--border-soft)] bg-[var(--surface-soft)]"
                      }`}
                    >
                      <ProfileAvatar icon={opt.value} size="sm" />
                      <span className="mt-1 text-[11px] font-extrabold text-[var(--ink-primary)]">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label
                htmlFor="my-profile-name"
                className="block text-xs font-bold text-[var(--ink-secondary)]"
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
                className="ghibli-input mt-1 min-h-[46px] w-full px-3.5 text-sm font-bold"
              />
            </div>

            <div>
              <label
                htmlFor="my-profile-email"
                className="block text-xs font-bold text-[var(--ink-secondary)]"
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
                className="ghibli-input mt-1 min-h-[46px] w-full px-3.5 text-sm font-medium"
              />
            </div>

            {/* Επιλογέας 6 θεμάτων σε συμπαγές πλέγμα 3×2 (όπως τα avatars) */}
            <div>
              <div className="flex items-center gap-1.5">
                <Palette className="h-4 w-4 text-[var(--btn-primary-bg)]" />
                <span className="font-display text-xs font-extrabold text-[var(--ink-primary)]">
                  Θέμα εμφάνισης εφαρμογής
                </span>
              </div>
              <p className="mt-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                Αλλάζει όλα τα χρώματα, τα κουμπιά και τα σχέδια για το προφίλ σας.
              </p>

              <div className="mt-2 grid grid-cols-3 gap-2">
                {PROFILE_AVATAR_OPTIONS.map((opt) => {
                  const selected = profileColor === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={savingTheme}
                      onClick={() => void handleSelectTheme(opt.value)}
                      className={`relative flex flex-col items-center rounded-2xl border-2 px-1.5 py-2 text-center transition active:scale-95 disabled:opacity-75 ${
                        selected
                          ? "border-[var(--btn-primary-border)] bg-[var(--surface-tinted)] shadow-[0_3px_0_var(--shadow-hard)]"
                          : "border-[var(--border-soft)] bg-[var(--surface-soft)]"
                      }`}
                    >
                      {selected && (
                        <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] shadow-2xs">
                          <Check className="h-2.5 w-2.5" strokeWidth={3} />
                        </span>
                      )}
                      <ThemePreviewSwatch themeKey={opt.value} size="sm" />
                      <span className="mt-1.5 text-[11px] font-extrabold leading-tight text-[var(--ink-primary)]">
                        {opt.label}
                      </span>
                      {opt.isDefault && (
                        <span className="mt-0.5 text-[9px] font-bold text-[var(--ink-secondary)]">
                          Προεπιλογή
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <p className="mt-2 text-center text-[11px] font-semibold text-[var(--ink-secondary)]">
                {getThemeOption(profileColor).label}: {getThemeOption(profileColor).subtitle}
              </p>

              {isMusicalTheme(profileColor) && (
                <div className="ghibli-soft-box mt-3 space-y-2 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Music className="h-4 w-4 shrink-0 text-[var(--btn-primary-bg)]" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-extrabold text-[var(--ink-primary)]">
                          Μουσική θέματος: {THEME_TRACK_META[profileColor].title}
                        </p>
                        <p className="truncate text-[11px] font-medium text-[var(--ink-secondary)]">
                          {THEME_TRACK_META[profileColor].subtitle}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => playThemeSelectCue(profileColor)}
                      className="ghibli-btn-surface min-h-[34px] rounded-xl px-3 text-[11px] font-bold"
                    >
                      Δοκιμή ήχου
                    </button>
                    <button
                      type="button"
                      onClick={toggleMusicMuted}
                      className={`min-h-[34px] flex-1 rounded-xl px-3 text-[11px] font-extrabold ${
                        musicMuted ? "ghibli-btn-secondary" : "ghibli-btn-primary"
                      }`}
                    >
                      {musicMuted ? "Σίγαση" : "Ενεργή"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {profileErr && (
              <p className="text-xs font-bold text-[var(--accent-warm-text)]">
                {profileErr}
              </p>
            )}
            {profileMsg && (
              <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--accent-text)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{profileMsg}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="ghibli-btn-primary min-h-[46px] w-full rounded-2xl text-sm font-extrabold disabled:opacity-60"
            >
              {savingProfile ? "Αποθήκευση..." : "Αποθήκευση προφίλ"}
            </button>
          </form>
        </section>
      )}

      {/* 1β. Σκυλάκι-Βοηθός Luffy */}
      <section className="ghibli-card space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[var(--ink-border)]/35 bg-[var(--surface-tinted)]">
              <LuffyDisneyCanvas autoIdle className="h-14 w-14" />
            </div>
            <div>
              <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
                Σκυλάκι-Βοηθός Luffy
              </h2>
              <p className="text-xs font-medium text-[var(--ink-secondary)]">
                Περπατάει, μυρίζει, κάθεται, γλείφεται, ξύνεται, κλάνει &amp; κάνει κακά
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="ghibli-soft-box space-y-2 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                {luffyMuted ? (
                  <VolumeX className="h-4 w-4 shrink-0 text-[var(--accent-warm-text)]" />
                ) : (
                  <Volume2 className="h-4 w-4 shrink-0 text-[var(--btn-primary-bg)]" />
                )}
                <div>
                  <p className="text-xs font-extrabold text-[var(--ink-primary)]">
                    Ήχος Luffy
                  </p>
                  <p className="text-[11px] font-medium text-[var(--ink-secondary)]">
                    Ακούγεται μόνο όταν τον ακουμπάτε
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const nextType: LuffyActionType =
                      LUFFY_REACTION_ORDER[
                        soundTestIndex % LUFFY_REACTION_ORDER.length
                      ];
                    setSoundTestIndex((i) => i + 1);
                    setSoundTestLabel(getLuffyReactionMeta(nextType).label);
                    void playLuffySound(nextType, false);
                  }}
                  className="ghibli-btn-surface min-h-[34px] rounded-xl px-2.5 text-[11px] font-bold"
                >
                  Δοκιμή ήχου
                </button>
                <button
                  type="button"
                  onClick={toggleLuffyMuted}
                  className={`min-h-[34px] rounded-xl px-3 text-[11px] font-extrabold ${
                    luffyMuted ? "ghibli-btn-secondary" : "ghibli-btn-primary"
                  }`}
                >
                  {luffyMuted ? "Σίγαση" : "Ενεργός"}
                </button>
              </div>
            </div>
            {soundTestLabel && (
              <p className="text-[11px] font-bold text-[var(--accent-text)]">
                Ήχος δοκιμής: {soundTestLabel}
              </p>
            )}
          </div>

          <div className="ghibli-soft-box flex items-center justify-between gap-2 p-3">
            <div className="flex items-center gap-2.5">
              {luffyVisible ? (
                <Eye className="h-4 w-4 shrink-0 text-[var(--btn-primary-bg)]" />
              ) : (
                <EyeOff className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]" />
              )}
              <div>
                <p className="text-xs font-extrabold text-[var(--ink-primary)]">
                  Εμφάνιση Luffy στις οθόνες
                </p>
                <p className="text-[11px] font-medium text-[var(--ink-secondary)]">
                  Εμφανίζεται μόνο αν τον ενεργοποιήσετε (το «Χ» πάνω του τον κρύβει προσωρινά)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleLuffyVisible}
              className={`min-h-[34px] shrink-0 rounded-xl px-3 text-[11px] font-extrabold ${
                luffyVisible ? "ghibli-btn-primary" : "ghibli-btn-secondary"
              }`}
            >
              {luffyVisible ? "Ενεργή" : "Κρυφός"}
            </button>
          </div>
        </div>
      </section>

      {/* 1γ. Οδηγός Διακοπών */}
      <section className="ghibli-card p-4">
        <Link
          href="/vacation"
          className="flex items-center justify-between gap-3 transition active:translate-y-0.5"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-[var(--btn-primary-border)]/45 bg-[var(--surface-tinted)] text-[var(--btn-primary-bg)]">
              <Luggage className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
                Οδηγός Διακοπών
              </h2>
              <p className="text-xs font-medium text-[var(--ink-secondary)]">
                Έτοιμο μήνυμα ποτίσματος ανά ημέρα για όποιον προσέχει τα φυτά σας
              </p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-[var(--btn-primary-bg)]" />
        </Link>
      </section>

      {/* 2. Καθημερινές ειδοποιήσεις */}
      <section className="ghibli-card space-y-3 p-4">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-[var(--btn-primary-bg)]" />
          <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
            Καθημερινές ειδοποιήσεις ({formatReminderHourLabel(reminderHour)})
          </h2>
        </div>

        {/* Επιλογή ώρας ειδοποιήσεων (κοινή για email & κινητό) */}
        {profilesSchemaReady && activeProfile && (
          <div className="ghibli-soft-box space-y-2.5 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[var(--btn-primary-bg)]" />
                <label
                  htmlFor="reminder-hour-select"
                  className="text-xs font-extrabold text-[var(--ink-primary)]"
                >
                  Ώρα ειδοποιήσεων (email &amp; κινητό)
                </label>
              </div>
              <span className="rounded-full border border-[var(--border-soft)] bg-[var(--surface-card)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--ink-primary)]">
                {formatReminderHourLabel(reminderHour)}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {[9, 12, 18, 20].map((preset) => {
                const active = reminderHour === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={savingReminderHour}
                    onClick={() => void handleChangeReminderHour(preset)}
                    className={`min-h-[36px] rounded-xl border-2 text-xs font-extrabold transition disabled:opacity-60 ${
                      active
                        ? "border-[var(--btn-primary-border)] bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] shadow-2xs"
                        : "border-[var(--border-soft)] bg-[var(--surface-card)] text-[var(--ink-primary)]"
                    }`}
                  >
                    {formatReminderHourLabel(preset)}
                  </button>
                );
              })}
            </div>

            <select
              id="reminder-hour-select"
              disabled={savingReminderHour}
              value={reminderHour}
              onChange={(e) => void handleChangeReminderHour(Number(e.target.value))}
              className="ghibli-input min-h-[44px] w-full bg-[var(--surface-card)] px-3 text-xs font-bold disabled:opacity-60"
            >
              {REMINDER_HOUR_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} — {opt.period}
                  {opt.isDefault ? " (Προεπιλογή)" : ""}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Επιλογή πόλης για ειδοποιήσεις καιρού */}
        {profilesSchemaReady && activeProfile && (
          <div className="ghibli-soft-box space-y-2 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[var(--btn-primary-bg)]" />
                <label
                  htmlFor="weather-city-select"
                  className="text-xs font-extrabold text-[var(--ink-primary)]"
                >
                  Πόλη για ειδοποιήσεις καιρού
                </label>
              </div>
              <span className="rounded-full border border-[var(--border-soft)] bg-[var(--surface-card)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--ink-primary)]">
                {getWeatherCityOption(weatherCity).label}
              </span>
            </div>

            <select
              id="weather-city-select"
              disabled={savingWeatherCity}
              value={weatherCity}
              onChange={(e) =>
                void handleChangeWeatherCity(resolveWeatherCity(e.target.value))
              }
              className="ghibli-input min-h-[44px] w-full bg-[var(--surface-card)] px-3 text-xs font-bold disabled:opacity-60"
            >
              {WEATHER_CITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] font-medium text-[var(--ink-secondary)]">
              Ειδοποίηση καύσωνα (≥ 36°C) ή παγωνιάς (≤ 4°C) για τα φυτά μπαλκονιού.
            </p>
          </div>
        )}

        <div className="ghibli-soft-box space-y-1.5 p-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-[var(--ink-primary)]">
            <Mail className="h-4 w-4 shrink-0 text-[var(--btn-primary-bg)]" />
            <span>
              {notifLoading
                ? "Έλεγχος ρύθμισης email..."
                : notifStatus?.notificationEmail
                  ? `Email προφίλ: ${notifStatus.notificationEmail}`
                  : "Δεν έχει οριστεί email σε αυτό το προφίλ"}
            </span>
          </div>
          {!notifLoading && notifStatus && !notifStatus.multiEmailReady && (
            <p className="rounded-xl border border-[var(--accent-warm)]/35 bg-[var(--accent-warm-soft)] px-2.5 py-2 text-[11px] font-semibold text-[var(--accent-warm-text)]">
              Για να στέλνονται email δωρεάν σε όλα τα προφίλ, χρειάζεται η σύντομη
              ρύθμιση αποστολής Gmail στον διακομιστή.
            </p>
          )}
          <p className="leading-relaxed text-[var(--ink-secondary)]">
            Αυτόματος έλεγχος κάθε μέρα στις{" "}
            <strong className="text-[var(--ink-primary)]">
              {formatReminderHourLabel(reminderHour)}
            </strong>{" "}
            (ώρα Ελλάδας). Λαμβάνετε ειδοποίηση{" "}
            <strong className="text-[var(--ink-primary)]">μόνο</strong> τις ημέρες που
            κάποιο δικό σας φυτό χρειάζεται έλεγχο.
          </p>
          {notifStatus?.lastReminderSentDate && (
            <p className="text-[11px] font-bold text-[var(--accent-text)]">
              Τελευταίος έλεγχος: {formatGreekDate(notifStatus.lastReminderSentDate)}
            </p>
          )}
        </div>

        {/* Ειδοποιήσεις στην οθόνη του κινητού */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[var(--ink-primary)]">
              Ειδοποιήσεις στην οθόνη του κινητού
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 font-extrabold ${
                deviceSubscribed
                  ? "border-[var(--btn-primary-border)]/40 bg-[var(--surface-tinted)] text-[var(--ink-primary)]"
                  : "border-[var(--border-soft)] bg-[var(--surface-soft)] text-[var(--ink-secondary)]"
              }`}
            >
              {deviceSubscribed ? "Ενεργές" : "Ανενεργές"}
            </span>
          </div>

          {!pushSupported ? (
            <p className="text-xs font-medium text-[var(--ink-secondary)]">
              Σε αυτό το πρόγραμμα περιήγησης δεν υποστηρίζονται ειδοποιήσεις οθόνης.
              Ανοίξτε την εφαρμογή από τον Chrome στο κινητό Android.
            </p>
          ) : pushPermission === "denied" ? (
            <p className="text-xs font-bold text-[var(--accent-warm-text)]">
              Οι ειδοποιήσεις είναι μπλοκαρισμένες από το πρόγραμμα περιήγησης. Πατήστε
              το εικονίδιο ρυθμίσεων δίπλα στη διεύθυνση (Chrome) και επιτρέψτε τις
              «Ειδοποιήσεις».
            </p>
          ) : deviceSubscribed ? (
            <button
              type="button"
              disabled={pushBusy}
              onClick={() => void handleDisablePush()}
              className="ghibli-btn-secondary flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold disabled:opacity-60"
            >
              <BellOff className="h-4 w-4" />
              {pushBusy ? "Ενημέρωση..." : "Απενεργοποίηση ειδοποιήσεων σε αυτή τη συσκευή"}
            </button>
          ) : (
            <button
              type="button"
              disabled={pushBusy || !notifStatus?.pushConfigured}
              onClick={() => void handleEnablePush()}
              className="ghibli-btn-primary flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold disabled:opacity-60"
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
          className="ghibli-btn-secondary flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          {testingNotif ? "Αποστολή δοκιμής..." : "Αποστολή δοκιμαστικής ειδοποίησης"}
        </button>

        {notifError && (
          <p className="text-xs font-bold text-[var(--accent-warm-text)]">{notifError}</p>
        )}
        {notifMessage && (
          <p className="flex items-start gap-1.5 text-xs font-bold text-[var(--accent-text)]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{notifMessage}</span>
          </p>
        )}
      </section>

      {/* 3. Προφίλ Χρηστών (έως 10) */}
      {profilesSchemaReady && activeProfile && (
        <section className="ghibli-card space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[var(--btn-primary-bg)]" />
              <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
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
                className="ghibli-btn-secondary inline-flex min-h-[36px] items-center gap-1 rounded-xl px-3 text-xs font-extrabold"
              >
                <Plus className="h-3.5 w-3.5" />
                Νέο προφίλ
              </button>
            )}
          </div>

          <p className="text-xs font-medium text-[var(--ink-secondary)]">
            Κάθε χρήστης έχει τα δικά του φυτά, προσωπικό PIN, δικό του θέμα και δικό του
            email ειδοποιήσεων.
          </p>

          {showAddProfile && profilesList.length < maxProfiles && (
            <form
              noValidate
              onSubmit={handleCreateProfile}
              className="ghibli-soft-box space-y-2.5 p-3.5"
            >
              <p className="font-display text-xs font-extrabold text-[var(--ink-primary)]">
                Προσθήκη νέου προφίλ
              </p>
              <input
                type="text"
                maxLength={40}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Όνομα (π.χ. Μαρία)"
                className="ghibli-input min-h-[44px] w-full bg-[var(--surface-card)] px-3 text-sm font-medium"
              />
              <input
                type="email"
                maxLength={160}
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Email ειδοποιήσεων (προαιρετικό)"
                className="ghibli-input min-h-[44px] w-full bg-[var(--surface-card)] px-3 text-sm font-medium"
              />
              <input
                type="password"
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                value={newProfilePin}
                onChange={(e) => setNewProfilePin(e.target.value.replace(/\D/g, ""))}
                placeholder="Κωδικός PIN (4 ψηφία)"
                className="ghibli-input min-h-[44px] w-full bg-[var(--surface-card)] px-3 text-sm tracking-widest"
              />
              <div className="space-y-1.5 pt-0.5">
                <label
                  htmlFor="new-profile-weather-city"
                  className="block text-xs font-bold text-[var(--ink-secondary)]"
                >
                  Πόλη για ειδοποιήσεις καιρού:
                </label>
                <select
                  id="new-profile-weather-city"
                  value={newWeatherCity}
                  onChange={(e) => {
                    setManageErr(null);
                    setNewWeatherCity(
                      e.target.value ? resolveWeatherCity(e.target.value) : ""
                    );
                  }}
                  className="ghibli-input min-h-[44px] w-full bg-[var(--surface-card)] px-3 text-xs font-bold"
                >
                  <option value="">— Διάλεξε πόλη —</option>
                  {WEATHER_CITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5 pt-0.5">
                <span className="block text-xs font-bold text-[var(--ink-secondary)]">
                  Avatar προφίλ:
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {PROFILE_AVATAR_ICON_OPTIONS.map((opt) => {
                    const selected = newAvatar === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setNewAvatar(opt.value)}
                        className={`flex flex-col items-center rounded-xl border-2 px-1.5 py-1.5 text-center text-[10px] font-extrabold transition ${
                          selected
                            ? "border-[var(--btn-primary-border)] bg-[var(--surface-tinted)] text-[var(--ink-primary)] shadow-xs"
                            : "border-[var(--border-soft)] bg-[var(--surface-card)] text-[var(--ink-secondary)]"
                        }`}
                      >
                        <ProfileAvatar icon={opt.value} size="sm" />
                        <span className="mt-1">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1.5 pt-0.5">
                <span className="block text-xs font-bold text-[var(--ink-secondary)]">
                  Θέμα προφίλ:
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {PROFILE_AVATAR_OPTIONS.map((opt) => {
                    const selected = newColor === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setNewColor(opt.value)}
                        className={`flex flex-col items-center rounded-xl border-2 px-1.5 py-1.5 text-center text-[10px] font-extrabold leading-tight transition ${
                          selected
                            ? "border-[var(--btn-primary-border)] bg-[var(--surface-tinted)] text-[var(--ink-primary)] shadow-xs"
                            : "border-[var(--border-soft)] bg-[var(--surface-card)] text-[var(--ink-secondary)]"
                        }`}
                      >
                        <ThemePreviewSwatch themeKey={opt.value} size="sm" />
                        <span className="mt-1">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddProfile(false)}
                  className="ghibli-btn-surface min-h-[42px] rounded-xl px-3.5 text-xs font-bold"
                >
                  Ακύρωση
                </button>
                <button
                  type="submit"
                  disabled={addingProfile}
                  className="ghibli-btn-primary min-h-[42px] flex-1 rounded-xl text-xs font-extrabold disabled:opacity-60"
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
              const themeOpt = getThemeOption(p.avatar_color);
              return (
                <div
                  key={p.id}
                  className="ghibli-soft-box space-y-2 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ProfileAvatar
                        icon={p.avatar_icon}
                        themeColor={p.avatar_color}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="font-display truncate text-sm font-extrabold text-[var(--ink-primary)]">
                          {p.name} {isMe ? "(Εσείς)" : ""}
                        </p>
                        <p className="truncate text-[11px] font-medium text-[var(--ink-secondary)]">
                          {p.email || "Χωρίς email"} · {getWeatherCityOption(p.weather_city).label} · {themeOpt.label}
                        </p>
                      </div>
                    </div>

                    {activeProfile.is_owner && !p.is_owner && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setResetTargetId(resetTargetId === p.id ? null : p.id);
                            setResetPinValue("");
                            setConfirmDeleteId(null);
                          }}
                          className="ghibli-btn-surface rounded-xl px-2.5 py-1.5 text-[11px] font-bold"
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
                          className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[var(--accent-warm)]/40 bg-[var(--accent-warm-soft)] text-[var(--accent-warm-text)]"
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
                        className="ghibli-input min-h-[40px] flex-1 bg-[var(--surface-card)] px-3 text-xs tracking-widest"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleResetOtherPin(p.id)}
                        className="ghibli-btn-primary min-h-[40px] rounded-xl px-3 text-xs font-extrabold disabled:opacity-60"
                      >
                        Αποθήκευση
                      </button>
                    </div>
                  )}

                  {confirmDeleteId === p.id && (
                    <div className="space-y-2 rounded-xl border-2 border-[var(--accent-warm)]/45 bg-[var(--accent-warm-soft)] p-2.5">
                      <p className="text-[11px] font-bold text-[var(--accent-warm-text)]">
                        Να διαγραφεί το προφίλ «{p.name}» και όλα τα φυτά του;
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="ghibli-btn-surface min-h-[36px] flex-1 rounded-lg text-xs font-bold"
                        >
                          Ακύρωση
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDeleteProfile(p.id)}
                          className="min-h-[36px] flex-1 rounded-lg border-2 border-[#7A1E12] bg-[var(--accent-warm)] text-xs font-extrabold text-white"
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
            <p className="text-xs font-bold text-[var(--accent-warm-text)]">
              {manageErr}
            </p>
          )}
          {manageMsg && (
            <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--accent-text)]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{manageMsg}</span>
            </p>
          )}
        </section>
      )}

      {/* 4. Αλλαγή προσωπικού PIN */}
      <section className="ghibli-card p-4">
        <div className="mb-3 flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-[var(--btn-primary-bg)]" />
          <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
            Αλλαγή κωδικού PIN
          </h2>
        </div>

        <form noValidate onSubmit={handleChangePin} className="space-y-3">
          <div>
            <label
              htmlFor="current-pin"
              className="block text-xs font-bold text-[var(--ink-secondary)]"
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
              className="ghibli-input mt-1 min-h-[46px] w-full px-4 text-base tracking-widest"
            />
          </div>

          <div>
            <label
              htmlFor="new-pin"
              className="block text-xs font-bold text-[var(--ink-secondary)]"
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
              className="ghibli-input mt-1 min-h-[46px] w-full px-4 text-base tracking-widest"
            />
          </div>

          <div>
            <label
              htmlFor="confirm-pin"
              className="block text-xs font-bold text-[var(--ink-secondary)]"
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
              className="ghibli-input mt-1 min-h-[46px] w-full px-4 text-base tracking-widest"
            />
          </div>

          {pinError && (
            <p className="text-xs font-bold text-[var(--accent-warm-text)]">{pinError}</p>
          )}
          {pinMessage && (
            <p className="flex items-center gap-1.5 text-xs font-bold text-[var(--accent-text)]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{pinMessage}</span>
            </p>
          )}

          <button
            type="submit"
            disabled={savingPin}
            className="ghibli-btn-primary min-h-[48px] w-full rounded-2xl text-sm font-extrabold disabled:opacity-60"
          >
            {savingPin ? "Αποθήκευση..." : "Αλλαγή PIN"}
          </button>
        </form>
      </section>

      {/* 5. Αλλαγή προφίλ / Κλείδωμα */}
      <section className="ghibli-card p-4">
        <h2 className="font-display text-base font-extrabold text-[var(--ink-primary)]">
          Αλλαγή προφίλ / Κλείδωμα
        </h2>
        <p className="mt-1 text-xs font-medium text-[var(--ink-secondary)]">
          Η συσκευή παραμένει συνδεδεμένη στο προφίλ σας. Πατήστε παρακάτω για να
          κλειδώσετε ή να μπείτε σε άλλο προφίλ.
        </p>
        <button
          type="button"
          disabled={locking}
          onClick={async () => {
            if (locking) return;
            setLocking(true);
            try {
              await lockApp();
            } finally {
              setLocking(false);
            }
          }}
          className="ghibli-btn-secondary mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold disabled:opacity-60"
        >
          <Lock className="h-4 w-4" />
          {locking ? "Κλείδωμα..." : "Αλλαγή προφίλ / Κλείδωμα"}
        </button>
      </section>

      {/* 6. Προσθήκη στην αρχική οθόνη */}
      <InstallAppCard />

      <AppGuideModal
        open={guideModalOpen}
        onClose={() => setGuideModalOpen(false)}
        source="settings"
      />
    </div>
  );
}
