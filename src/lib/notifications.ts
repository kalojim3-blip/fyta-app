import crypto from "crypto";
import { sendNotification, setVapidDetails } from "web-push";
import { diffDays, getAthensToday } from "./dates";
import { isGmailConfigured, sendViaGmailSmtp } from "./gmail-smtp";
import { sanitizeInviterName } from "./invite";
import { getDistinctRoomBadge } from "./rooms";
import {
  DEFAULT_REMINDER_HOUR,
  formatReminderHourLabel,
  LOCATION_LABELS,
  MAX_PROFILES,
  POT_SIZE_LABELS,
  PlantRow,
  resolveReminderHour,
  WeatherAlert,
} from "./types";
import { calculateWateringPlan } from "./watering";

export interface DuePlantReminder {
  id: string;
  name: string;
  daysOverdue: number;
  checkDepthLabel: string;
  waterDisplay: string;
  amountMl: number;
  drainageTip: string | null;
  locationLabel: string;
  potSizeLabel: string;
  hasDrainage: boolean;
}

export interface StoredPushSubscription {
  endpoint: string;
  expirationTime: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
  createdAt: string;
}

export interface CronRunDecision {
  run: boolean;
  reason: "forced" | "already_sent_today" | "before_scheduled_hour" | "due_window";
}

export interface EmailSendResult {
  ok: boolean;
  skipped?: boolean;
  id?: string;
  error?: string;
}

export interface PushDispatchResult {
  ok: boolean;
  skipped?: boolean;
  sentCount: number;
  failedCount: number;
  expiredEndpoints: string[];
  error?: string;
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
}

export function getNotificationEmail(): string {
  return process.env.NOTIFICATION_EMAIL?.trim() || "";
}

export function getVapidPublicKey(): string {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || "";
}

export function getEmailProvider(): "gmail" | "resend" | "none" {
  if (isGmailConfigured()) return "gmail";
  if (process.env.RESEND_API_KEY?.trim()) return "resend";
  return "none";
}

export function isMultiUserEmailReady(): boolean {
  return isGmailConfigured();
}

export function isEmailNotificationsConfigured(): boolean {
  if (isGmailConfigured()) return true;
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export function isPushNotificationsConfigured(): boolean {
  return Boolean(getVapidPublicKey() && process.env.VAPID_PRIVATE_KEY?.trim());
}

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function getAppBaseUrl(): string {
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl) return normalizeUrl(appUrl);

  const prodUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (prodUrl) return normalizeUrl(prodUrl);

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) return normalizeUrl(vercelUrl);

  return "http://localhost:3000";
}

export function verifyCronAuthorization(
  authHeader: string | null,
  expectedSecret: string | undefined = process.env.CRON_SECRET
): boolean {
  const secret = expectedSecret?.trim() || "";
  if (secret.length < 16 || !authHeader) return false;

  const expectedHeader = `Bearer ${secret}`;
  const providedBuf = Buffer.from(authHeader, "utf8");
  const expectedBuf = Buffer.from(expectedHeader, "utf8");
  if (providedBuf.length !== expectedBuf.length) return false;

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

export function shouldRunDailyCron(params: {
  slot: string | null;
  athensHour: number;
  todayYmd: string;
  lastSentDate: string | null;
  scheduledHour?: number;
  force?: boolean;
}): CronRunDecision {
  const targetHour = resolveReminderHour(
    params.scheduledHour ?? DEFAULT_REMINDER_HOUR
  );
  if (params.force) {
    return { run: true, reason: "forced" };
  }
  if (params.lastSentDate && params.lastSentDate === params.todayYmd) {
    return { run: false, reason: "already_sent_today" };
  }
  if (params.athensHour < targetHour) {
    return { run: false, reason: "before_scheduled_hour" };
  }
  return { run: true, reason: "due_window" };
}

export function buildDuePlantReminders(
  plants: PlantRow[],
  now: Date = new Date()
): DuePlantReminder[] {
  const today = getAthensToday(now);
  const due: DuePlantReminder[] = [];

  for (const plant of plants) {
    const daysUntil = diffDays(today, plant.next_check_date);
    if (daysUntil > 0) continue;

    const plan = calculateWateringPlan(
      {
        name: plant.name,
        potSize: plant.pot_size,
        hasDrainage: plant.has_drainage,
        potMaterial: plant.pot_material,
        location: plant.location,
        careProfile: plant.care_profile,
        intervalAdjustmentDays: plant.interval_adjustment_days,
      },
      now
    );

    const roomBadge = getDistinctRoomBadge(plant.location, plant.room);
    due.push({
      id: plant.id,
      name: plant.name,
      daysOverdue: Math.abs(daysUntil),
      checkDepthLabel: plan.checkDepthLabel,
      waterDisplay: plan.waterDisplay,
      amountMl: plan.amountMl,
      drainageTip: plan.drainageTip,
      locationLabel: roomBadge
        ? `${LOCATION_LABELS[plant.location]} · ${roomBadge}`
        : LOCATION_LABELS[plant.location],
      potSizeLabel: POT_SIZE_LABELS[plant.pot_size],
      hasDrainage: plant.has_drainage,
    });
  }

  due.sort(
    (a, b) => b.daysOverdue - a.daysOverdue || a.name.localeCompare(b.name, "el")
  );
  return due;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDueBadgeText(daysOverdue: number): string {
  if (daysOverdue <= 0) return "Έλεγχος σήμερα";
  if (daysOverdue === 1) return "Καθυστέρηση 1 ημέρας";
  return `Καθυστέρηση ${daysOverdue} ημερών`;
}

function getGreekGreetingForHour(hour: number): string {
  const safe = resolveReminderHour(hour);
  if (safe >= 5 && safe < 12) return "Καλημέρα";
  if (safe >= 12) return "Καλησπέρα";
  return "Γεια σου";
}

export function buildDailyReminderEmail(
  duePlants: DuePlantReminder[],
  options: {
    appUrl: string;
    dateLabel: string;
    isTest?: boolean;
    profileName?: string;
    reminderHour?: number;
    weatherAlert?: WeatherAlert | null;
  }
): { subject: string; html: string; text: string } {
  const safeAppUrl = escapeHtml(options.appUrl);
  const safeDate = escapeHtml(options.dateLabel);
  const isTest = Boolean(options.isTest);
  const cleanProfileName = options.profileName?.trim() || "";
  const reminderHour = resolveReminderHour(options.reminderHour ?? DEFAULT_REMINDER_HOUR);
  const hourLabel = formatReminderHourLabel(reminderHour);
  const greetingWord = getGreekGreetingForHour(reminderHour);
  const greetingText = cleanProfileName
    ? `${greetingWord}, ${cleanProfileName}!`
    : `${greetingWord}!`;
  const greetingHtml = cleanProfileName
    ? `${greetingWord}, ${escapeHtml(cleanProfileName)}!`
    : `${greetingWord}!`;

  const weatherAlert = options.weatherAlert ?? null;
  const weatherTextBlock = weatherAlert
    ? [
        "",
        `⚠️ ${weatherAlert.title} — Προσοχή στα φυτά μπαλκονιού:`,
        ...weatherAlert.tips.map((tip) => `  • ${tip}`),
      ]
    : [];
  const weatherHtmlBlock = weatherAlert
    ? `<div style="margin:0 0 16px;padding:14px 16px;border-radius:14px;border:1px solid ${
        weatherAlert.kind === "heatwave" ? "#F59E0B" : "#38BDF8"
      };background:${weatherAlert.kind === "heatwave" ? "#FFF7ED" : "#F0F9FF"};color:${
        weatherAlert.kind === "heatwave" ? "#9A3412" : "#075985"
      };">
        <p style="margin:0 0 6px;font-size:14px;font-weight:800;">⚠️ ${escapeHtml(
          weatherAlert.title
        )}</p>
        <p style="margin:0 0 6px;font-size:12px;font-weight:600;">Αφορά τα φυτά μπαλκονιού:</p>
        <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.5;">
          ${weatherAlert.tips.map((tip) => `<li>${escapeHtml(tip)}</li>`).join("")}
        </ul>
      </div>`
    : "";

  if (isTest && duePlants.length === 0) {
    const subject = `Τα Φυτά μου — Δοκιμαστική ειδοποίηση ${hourLabel}`;
    const text = [
      `${greetingText} (${options.dateLabel})`,
      "",
      "Αυτό είναι ένα δοκιμαστικό μήνυμα από την εφαρμογή «Τα Φυτά μου».",
      `Οι καθημερινές ειδοποιήσεις στις ${hourLabel} (ώρα Ελλάδας) έχουν ρυθμιστεί σωστά.`,
      "Στην κανονική λειτουργία, θα λαμβάνεις email μόνο τις ημέρες που τουλάχιστον ένα φυτό έχει σειρά για έλεγχο.",
      ...weatherTextBlock,
      "",
      `Άνοιγμα εφαρμογής: ${options.appUrl}`,
    ].join("\n");

    const html = `<!doctype html>
<html lang="el">
  <body style="margin:0;padding:0;background:#F4F6F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1F2923;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #E4E0D6;">
            <tr>
              <td style="background:linear-gradient(135deg,#065F46,#059669);padding:24px;color:#FFFFFF;">
                <p style="margin:0;font-size:12px;opacity:0.85;">${safeDate}</p>
                <h1 style="margin:6px 0 0;font-size:22px;line-height:1.3;">Τα Φυτά μου — Δοκιμή ειδοποίησης</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:22px 24px;font-size:15px;line-height:1.6;">
                <p style="margin:0 0 12px;"><strong>${greetingHtml}</strong> Οι καθημερινές ειδοποιήσεις (${escapeHtml(hourLabel)} ώρα Ελλάδας) λειτουργούν κανονικά.</p>
                <p style="margin:0 0 18px;color:#4B5563;">Αυτή τη στιγμή δεν υπάρχει κάποιο φυτό με σειρά για έλεγχο σήμερα. Στην καθημερινή λειτουργία θα λαμβάνεις email <strong>μόνο όταν κάποιο φυτό χρειάζεται έλεγχο ή πότισμα</strong>.</p>
                ${weatherHtmlBlock}
                <a href="${safeAppUrl}" style="display:inline-block;background:#059669;color:#FFFFFF;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px;">Άνοιγμα εφαρμογής</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

    return { subject, html, text };
  }

  if (!isTest && duePlants.length === 0 && options.weatherAlert) {
    const alert = options.weatherAlert;
    const subject = `Τα Φυτά μου — ${alert.title}`;
    const text = [
      `${greetingText} (${options.dateLabel})`,
      "",
      "Σήμερα δεν υπάρχει φυτό με σειρά για πότισμα, όμως υπάρχει σημαντική ειδοποίηση καιρού για τα φυτά μπαλκονιού:",
      ...weatherTextBlock,
      "",
      `Άνοιγμα εφαρμογής: ${options.appUrl}`,
    ].join("\n");

    const html = `<!doctype html>
<html lang="el">
  <body style="margin:0;padding:0;background:#F4F6F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1F2923;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #E4E0D6;">
            <tr>
              <td style="background:linear-gradient(135deg,#065F46,#059669);padding:24px;color:#FFFFFF;">
                <p style="margin:0;font-size:12px;opacity:0.85;">${safeDate}</p>
                <h1 style="margin:6px 0 0;font-size:22px;line-height:1.3;">${escapeHtml(alert.title)}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:22px 24px;font-size:15px;line-height:1.6;">
                <p style="margin:0 0 14px;"><strong>${greetingHtml}</strong> Σήμερα δεν έχει σειρά κάποιο φυτό για πότισμα, όμως προσέξτε τον καιρό για τα φυτά μπαλκονιού:</p>
                ${weatherHtmlBlock}
                <a href="${safeAppUrl}" style="display:inline-block;background:#059669;color:#FFFFFF;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px;">Άνοιγμα εφαρμογής</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

    return { subject, html, text };
  }

  const count = duePlants.length;
  const baseSubject =
    count === 1
      ? `Τα Φυτά μου — 1 φυτό για έλεγχο σήμερα (${duePlants[0].name})`
      : `Τα Φυτά μου — ${count} φυτά για έλεγχο σήμερα`;
  const subject = isTest ? `[Δοκιμή] ${baseSubject}` : baseSubject;

  const textLines = [
    `${greetingText} (${options.dateLabel})`,
    isTest
      ? `Δοκιμαστική προεπισκόπηση της καθημερινής ειδοποίησης (${hourLabel}):`
      : count === 1
        ? "Σήμερα 1 φυτό έχει σειρά για έλεγχο ποτίσματος:"
        : `Σήμερα ${count} φυτά έχουν σειρά για έλεγχο ποτίσματος:`,
    "",
  ];

  const cardsHtml = duePlants
    .map((plant) => {
      const badge = formatDueBadgeText(plant.daysOverdue);
      const badgeBg = plant.daysOverdue > 0 ? "#FEF3C7" : "#D1FAE5";
      const badgeColor = plant.daysOverdue > 0 ? "#92400E" : "#065F46";

      textLines.push(`• ${plant.name} (${badge})`);
      textLines.push(`  Έλεγχος χώματος: ${plant.checkDepthLabel}`);
      textLines.push(`  Ποσότητα νερού: ${plant.waterDisplay}`);
      textLines.push(`  Θέση / Γλάστρα: ${plant.locationLabel} · ${plant.potSizeLabel}`);
      if (plant.drainageTip) {
        textLines.push(`  Σημείωση: ${plant.drainageTip}`);
      }
      textLines.push("");

      const drainageHtml = plant.drainageTip
        ? `<p style="margin:8px 0 0;padding:8px 10px;border-radius:10px;background:#FFF7ED;color:#9A3412;font-size:13px;">${escapeHtml(plant.drainageTip)}</p>`
        : "";

      return `
        <div style="margin-bottom:14px;padding:16px;border-radius:16px;border:1px solid #E4E0D6;background:#FAF9F5;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:17px;color:#1F2923;">${escapeHtml(plant.name)}</strong>
            <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:${badgeBg};color:${badgeColor};font-size:12px;font-weight:700;">${escapeHtml(badge)}</span>
          </div>
          <p style="margin:10px 0 4px;font-size:14px;color:#1F2923;"><strong>Έλεγχος χώματος:</strong> ${escapeHtml(plant.checkDepthLabel)}</p>
          <p style="margin:0 0 4px;font-size:14px;color:#065F46;"><strong>Ποσότητα νερού:</strong> ${escapeHtml(plant.waterDisplay)}</p>
          <p style="margin:0;font-size:12px;color:#5F6F65;">${escapeHtml(plant.locationLabel)} · ${escapeHtml(plant.potSizeLabel)}</p>
          ${drainageHtml}
        </div>
      `;
    })
    .join("");

  if (weatherTextBlock.length > 0) {
    textLines.push(...weatherTextBlock);
    textLines.push("");
  }
  textLines.push(`Άνοιγμα εφαρμογής: ${options.appUrl}`);

  const introLine = isTest
    ? `${greetingHtml} Αυτή είναι μια δοκιμαστική προεπισκόπηση των φυτών που έχουν σειρά σήμερα:`
    : count === 1
      ? `${greetingHtml} Σήμερα <strong>1 φυτό</strong> έχει σειρά για έλεγχο:`
      : `${greetingHtml} Σήμερα <strong>${count} φυτά</strong> έχουν σειρά για έλεγχο:`;

  const html = `<!doctype html>
<html lang="el">
  <body style="margin:0;padding:0;background:#F4F6F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1F2923;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #E4E0D6;">
            <tr>
              <td style="background:linear-gradient(135deg,#065F46,#059669);padding:24px;color:#FFFFFF;">
                <p style="margin:0;font-size:12px;opacity:0.85;">${safeDate}</p>
                <h1 style="margin:6px 0 0;font-size:22px;line-height:1.3;">${
                  count === 1 ? "1 φυτό για έλεγχο σήμερα" : `${count} φυτά για έλεγχο σήμερα`
                }</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 22px;">
                <p style="margin:0 0 16px;font-size:15px;line-height:1.5;">${introLine}</p>
                ${weatherHtmlBlock}
                ${cardsHtml}
                <div style="margin-top:20px;text-align:center;">
                  <a href="${safeAppUrl}" style="display:inline-block;background:#059669;color:#FFFFFF;text-decoration:none;font-weight:700;padding:13px 22px;border-radius:14px;font-size:15px;">Άνοιγμα εφαρμογής</a>
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return {
    subject,
    html,
    text: textLines.join("\n"),
  };
}

export function buildPushPayload(
  duePlants: DuePlantReminder[],
  options: {
    isTest?: boolean;
    profileName?: string;
    reminderHour?: number;
    weatherAlert?: WeatherAlert | null;
  } = {}
): PushNotificationPayload {
  const isTest = Boolean(options.isTest);
  const cleanName = options.profileName?.trim() || "";
  const namePrefix = cleanName ? `${cleanName}: ` : "";
  const prefix = isTest ? `[Δοκιμή] ` : "";
  const hourLabel = formatReminderHourLabel(
    options.reminderHour ?? DEFAULT_REMINDER_HOUR
  );
  const weatherSuffix = options.weatherAlert
    ? ` · ${options.weatherAlert.shortBanner}`
    : "";

  if (duePlants.length === 0) {
    if (!isTest && options.weatherAlert) {
      return {
        title: `${namePrefix}${options.weatherAlert.title}`,
        body: options.weatherAlert.tips[0] || options.weatherAlert.shortBanner,
        url: "/",
        tag: "fyta-weather-alert",
      };
    }
    return {
      title: `Τα Φυτά μου — Δοκιμή ειδοποίησης`,
      body:
        (cleanName
          ? `${cleanName}, οι καθημερινές ειδοποιήσεις στις ${hourLabel} λειτουργούν κανονικά!`
          : `Οι καθημερινές ειδοποιήσεις στις ${hourLabel} λειτουργούν κανονικά!`) +
        weatherSuffix,
      url: "/",
      tag: "fyta-test-reminder",
    };
  }

  if (duePlants.length === 1) {
    const plant = duePlants[0];
    return {
      title: `${prefix}${namePrefix}Πότισμα σήμερα: ${plant.name}`,
      body: `${plant.checkDepthLabel} · ${plant.waterDisplay}${weatherSuffix}`,
      url: `/plants/${plant.id}`,
      tag: isTest ? "fyta-test-reminder" : "fyta-daily-reminder",
    };
  }

  const previewNames = duePlants
    .slice(0, 3)
    .map((p) => p.name)
    .join(", ");
  const extraCount = duePlants.length - 3;
  const suffix = extraCount > 0 ? ` και ${extraCount} ακόμη` : "";

  return {
    title: `${prefix}${namePrefix}${duePlants.length} φυτά θέλουν έλεγχο σήμερα`,
    body: `${previewNames}${suffix}${weatherSuffix}`,
    url: "/",
    tag: isTest ? "fyta-test-reminder" : "fyta-daily-reminder",
  };
}

export function sanitizePushSubscription(raw: unknown): StoredPushSubscription | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  const endpoint = typeof obj.endpoint === "string" ? obj.endpoint.trim() : "";
  if (!endpoint.startsWith("https://") || endpoint.length > 2048) {
    return null;
  }

  const keysObj =
    obj.keys && typeof obj.keys === "object"
      ? (obj.keys as Record<string, unknown>)
      : null;
  if (!keysObj) return null;

  const p256dh = typeof keysObj.p256dh === "string" ? keysObj.p256dh.trim() : "";
  const auth = typeof keysObj.auth === "string" ? keysObj.auth.trim() : "";
  if (!p256dh || !auth) return null;

  const expirationTime =
    typeof obj.expirationTime === "number" && Number.isFinite(obj.expirationTime)
      ? obj.expirationTime
      : null;

  const createdAt =
    typeof obj.createdAt === "string" && obj.createdAt.trim()
      ? obj.createdAt.trim()
      : new Date().toISOString();

  return {
    endpoint,
    expirationTime,
    keys: { p256dh, auth },
    createdAt,
  };
}

export function sanitizePushSubscriptionsList(raw: unknown): StoredPushSubscription[] {
  if (!Array.isArray(raw)) return [];
  const deduped = new Map<string, StoredPushSubscription>();
  for (const item of raw) {
    const valid = sanitizePushSubscription(item);
    if (valid) {
      deduped.set(valid.endpoint, valid);
    }
  }
  return Array.from(deduped.values());
}

export function mergePushSubscriptions(
  existing: StoredPushSubscription[],
  incoming: StoredPushSubscription,
  maxItems: number = 10
): StoredPushSubscription[] {
  const filtered = existing.filter((sub) => sub.endpoint !== incoming.endpoint);
  return [...filtered, incoming].slice(-maxItems);
}

export function removePushSubscriptionsByEndpoint(
  existing: StoredPushSubscription[],
  endpoints: string[]
): StoredPushSubscription[] {
  if (endpoints.length === 0) return existing;
  const toRemove = new Set(endpoints);
  return existing.filter((sub) => !toRemove.has(sub.endpoint));
}

export function isMissingColumnError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  if (error.code === "42703" || error.code === "PGRST204") return true;
  const msg = (error.message || "").toLowerCase();
  return (
    msg.includes("does not exist") ||
    (msg.includes("could not find") && msg.includes("column"))
  );
}

export async function sendReminderEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailSendResult> {
  const recipient = params.to.trim();
  if (!recipient) {
    return { ok: false, skipped: true, error: "Δεν έχει οριστεί email παραλήπτη." };
  }

  let gmailError: string | undefined;
  if (isGmailConfigured()) {
    const gmailRes = await sendViaGmailSmtp({
      to: recipient,
      subject: params.subject,
      html: params.html,
      text: params.text,
    });
    if (gmailRes.ok) {
      return gmailRes;
    }
    gmailError = gmailRes.error;
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const customResendDomain = Boolean(process.env.RESEND_FROM_EMAIL?.trim());
  const defaultNotifEmail = getNotificationEmail();
  const canUseResendFallback =
    Boolean(apiKey) &&
    (customResendDomain ||
      (defaultNotifEmail &&
        recipient.toLowerCase() === defaultNotifEmail.toLowerCase()));

  if (!apiKey || (gmailError && !canUseResendFallback)) {
    return {
      ok: false,
      skipped: !gmailError,
      error: gmailError || "Λείπει η ρύθμιση αποστολής email.",
    };
  }

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() || "Τα Φυτά μου <onboarding@resend.dev>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [recipient],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
    };

    if (!res.ok) {
      console.error("Resend email error:", res.status, data.message);
      return {
        ok: false,
        error: "Η αποστολή email απέτυχε προσωρινά. Δοκιμάστε ξανά σε λίγο.",
      };
    }

    return { ok: true, id: data.id };
  } catch (err) {
    console.error("Resend fetch error:", err);
    return {
      ok: false,
      error: "Προέκυψε σφάλμα σύνδεσης κατά την αποστολή email.",
    };
  }
}

export async function sendPushNotifications(
  subscriptions: StoredPushSubscription[],
  payload: PushNotificationPayload
): Promise<PushDispatchResult> {
  const publicKey = getVapidPublicKey();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() || "";

  if (!publicKey || !privateKey || subscriptions.length === 0) {
    return {
      ok: false,
      skipped: true,
      sentCount: 0,
      failedCount: 0,
      expiredEndpoints: [],
    };
  }

  const contactEmail = getNotificationEmail() || "noreply@fyta.local";
  setVapidDetails(`mailto:${contactEmail}`, publicKey, privateKey);

  let sentCount = 0;
  let failedCount = 0;
  const expiredEndpoints: string[] = [];
  const serialized = JSON.stringify(payload);

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            expirationTime: sub.expirationTime,
            keys: sub.keys,
          },
          serialized,
          { TTL: 60 * 60 * 6 }
        );
        sentCount += 1;
      } catch (err) {
        failedCount += 1;
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: unknown }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          expiredEndpoints.push(sub.endpoint);
        }
      }
    })
  );

  return {
    ok: sentCount > 0,
    sentCount,
    failedCount,
    expiredEndpoints,
  };
}

export const ADMIN_CAPACITY_ALERT_EMAIL = "dimitris.kalo@hotmail.gr";

export function shouldSendProfileLimitAlert(
  previousCount: number,
  newCount: number,
  maxProfiles: number = MAX_PROFILES
): boolean {
  return previousCount < maxProfiles && newCount >= maxProfiles;
}

export function buildProfileLimitReachedEmail(params: {
  totalProfiles: number;
  maxProfiles: number;
  newestProfileName: string;
  profileNames: string[];
  appUrl: string;
}): { subject: string; html: string; text: string } {
  const safeAppUrl = escapeHtml(params.appUrl);
  const safeNewest = escapeHtml(params.newestProfileName);
  const countLabel = `${params.totalProfiles}/${params.maxProfiles}`;
  const cleanNames = params.profileNames
    .map((n) => n.trim())
    .filter((n) => n.length > 0);

  const subject = `Τα Φυτά μου — Φτάσαμε τους ${params.maxProfiles}, φτιάξε και άλλους`;

  const text = [
    "Γεια σου Δημήτρη!",
    "",
    `Φτάσαμε τους ${params.maxProfiles}, φτιάξε και άλλους.`,
    `Συμπληρώθηκαν όλα τα διαθέσιμα προφίλ (${countLabel}).`,
    `Νεότερο προφίλ: ${params.newestProfileName}`,
    ...(cleanNames.length > 0 ? [`Όλα τα προφίλ: ${cleanNames.join(", ")}`] : []),
    "",
    `Άνοιγμα εφαρμογής: ${params.appUrl}`,
  ].join("\n");

  const listHtml = cleanNames
    .map(
      (name) =>
        `<li style="margin:4px 0;color:#1F2923;font-weight:600;">${escapeHtml(name)}</li>`
    )
    .join("");

  const html = `<!doctype html>
<html lang="el">
  <body style="margin:0;padding:0;background:#F4F6F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1F2923;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #E4E0D6;">
            <tr>
              <td style="background:linear-gradient(135deg,#065F46,#059669);padding:24px;color:#FFFFFF;">
                <p style="margin:0;font-size:12px;opacity:0.85;">Ειδοποίηση διαχειριστή (${countLabel} προφίλ)</p>
                <h1 style="margin:6px 0 0;font-size:21px;line-height:1.35;">Φτάσαμε τους ${params.maxProfiles}, φτιάξε και άλλους</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:22px 24px;font-size:15px;line-height:1.6;">
                <p style="margin:0 0 12px;">Μόλις δημιουργήθηκε το <strong>${params.totalProfiles}ο προφίλ</strong> («${safeNewest}») και συμπληρώθηκε το όριο των ${params.maxProfiles} χρηστών στην εφαρμογή <strong>Τα Φυτά μου</strong>.</p>
                ${
                  listHtml
                    ? `<div style="margin:14px 0;padding:12px 16px;border-radius:14px;background:#FAF9F5;border:1px solid #E4E0D6;"><p style="margin:0 0 6px;font-size:13px;color:#4B5563;font-weight:700;">Ενεργά προφίλ (${countLabel}):</p><ul style="margin:0;padding-left:18px;font-size:14px;">${listHtml}</ul></div>`
                    : ""
                }
                <div style="margin-top:18px;text-align:center;">
                  <a href="${safeAppUrl}" style="display:inline-block;background:#059669;color:#FFFFFF;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px;">Άνοιγμα εφαρμογής</a>
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}

export async function notifyAdminProfileLimitReached(params: {
  totalProfiles: number;
  maxProfiles: number;
  newestProfileName: string;
  profileNames: string[];
}): Promise<EmailSendResult> {
  try {
    const emailContent = buildProfileLimitReachedEmail({
      ...params,
      appUrl: getAppBaseUrl(),
    });
    return await sendReminderEmail({
      to: ADMIN_CAPACITY_ALERT_EMAIL,
      ...emailContent,
    });
  } catch {
    return {
      ok: false,
      error: "Αποτυχία αποστολής ενημερωτικού email ορίου προφίλ.",
    };
  }
}

export function buildInviteFullAlertEmail(params: {
  inviterName?: string | null;
  totalProfiles: number;
  maxProfiles: number;
  profileNames: string[];
  appUrl: string;
}): { subject: string; html: string; text: string } {
  const safeAppUrl = escapeHtml(params.appUrl);
  const cleanInviter = sanitizeInviterName(params.inviterName);
  const safeInviter = escapeHtml(cleanInviter);
  const countLabel = `${params.totalProfiles}/${params.maxProfiles}`;
  const cleanNames = params.profileNames
    .map((n) => n.trim())
    .filter((n) => n.length > 0);

  const subject = `FytaApp — Φίλος προσπάθησε να γραφτεί (${countLabel} προφίλ γεμάτα)`;

  const inviterText = cleanInviter
    ? `μέσω πρόσκλησης από «${cleanInviter}»`
    : "μέσω συνδέσμου πρόσκλησης";

  const text = [
    "Γεια σου Δημήτρη!",
    "",
    `Κάποιος φίλος άνοιξε σύνδεσμο πρόσκλησης (${inviterText}), αλλά όλες οι θέσεις είναι γεμάτες (${countLabel} προφίλ).`,
    ...(cleanNames.length > 0 ? [`Ενεργά προφίλ: ${cleanNames.join(", ")}`] : []),
    "",
    "Αν θέλεις να μπει νέο άτομο, μπορείς να ελευθερώσεις ένα παλιό προφίλ από τις Ρυθμίσεις.",
    "",
    `Άνοιγμα εφαρμογής: ${params.appUrl}`,
  ].join("\n");

  const listHtml = cleanNames
    .map(
      (name) =>
        `<li style="margin:4px 0;color:#1F2923;font-weight:600;">${escapeHtml(name)}</li>`
    )
    .join("");

  const inviterHtml = cleanInviter
    ? `μέσω πρόσκλησης από <strong>«${safeInviter}»</strong>`
    : "μέσω συνδέσμου πρόσκλησης";

  const html = `<!doctype html>
<html lang="el">
  <body style="margin:0;padding:0;background:#F4F6F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1F2923;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #E4E0D6;">
            <tr>
              <td style="background:linear-gradient(135deg,#065F46,#059669);padding:24px;color:#FFFFFF;">
                <p style="margin:0;font-size:12px;opacity:0.85;">Ειδοποίηση διαχειριστή (${countLabel} προφίλ)</p>
                <h1 style="margin:6px 0 0;font-size:21px;line-height:1.35;">Κάποιος φίλος θέλει να γραφτεί στο FytaApp</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:22px 24px;font-size:15px;line-height:1.6;">
                <p style="margin:0 0 12px;">Νέος χρήστης πάτησε τον σύνδεσμο ${inviterHtml}, αλλά έχουν ήδη συμπληρωθεί και οι <strong>${params.maxProfiles} διαθέσιμες θέσεις</strong>.</p>
                ${
                  listHtml
                    ? `<div style="margin:14px 0;padding:12px 16px;border-radius:14px;background:#FAF9F5;border:1px solid #E4E0D6;"><p style="margin:0 0 6px;font-size:13px;color:#4B5563;font-weight:700;">Ενεργά προφίλ (${countLabel}):</p><ul style="margin:0;padding-left:18px;font-size:14px;">${listHtml}</ul></div>`
                    : ""
                }
                <p style="margin:0 0 16px;color:#4B5563;font-size:14px;">Αν θέλεις να μπει νέο άτομο, μπορείς να διαχειριστείς τα προφίλ μέσα από τις Ρυθμίσεις.</p>
                <div style="margin-top:18px;text-align:center;">
                  <a href="${safeAppUrl}" style="display:inline-block;background:#059669;color:#FFFFFF;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px;">Άνοιγμα εφαρμογής</a>
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}

export async function notifyAdminInviteLinkWhenFull(params: {
  inviterName?: string | null;
  totalProfiles: number;
  maxProfiles: number;
  profileNames: string[];
}): Promise<EmailSendResult> {
  try {
    const emailContent = buildInviteFullAlertEmail({
      ...params,
      appUrl: getAppBaseUrl(),
    });
    return await sendReminderEmail({
      to: ADMIN_CAPACITY_ALERT_EMAIL,
      ...emailContent,
    });
  } catch {
    return {
      ok: false,
      error: "Αποτυχία αποστολής ενημερωτικού email για γεμάτα προφίλ.",
    };
  }
}
