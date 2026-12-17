const ATHENS_TZ = "Europe/Athens";

/**
 * Επιστρέφει τη σημερινή ημερομηνία σε μορφή YYYY-MM-DD στην ώρα Ελλάδας.
 */
export function getAthensToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ATHENS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * Επιστρέφει τον μήνα (1–12) στην ώρα Ελλάδας.
 */
export function getAthensMonth(now: Date = new Date()): number {
  const monthStr = new Intl.DateTimeFormat("en-US", {
    timeZone: ATHENS_TZ,
    month: "numeric",
  }).format(now);
  return Number.parseInt(monthStr, 10);
}

/**
 * Επιστρέφει την ώρα (0–23) στην ώρα Ελλάδας.
 */
export function getAthensHour(now: Date = new Date()): number {
  const hourStr = new Intl.DateTimeFormat("en-US", {
    timeZone: ATHENS_TZ,
    hour: "2-digit",
    hour12: false,
  }).format(now);
  const parsed = Number.parseInt(hourStr, 10);
  return parsed === 24 ? 0 : parsed;
}

function parseYmd(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map((part) => Number.parseInt(part, 10));
  return new Date(Date.UTC(y, m - 1, d));
}

/**
 * Προσθέτει ημέρες σε ημερομηνία YYYY-MM-DD χωρίς προβλήματα θερινής ώρας.
 */
export function addDaysToDateString(dateStr: string, days: number): string {
  const dt = parseYmd(dateStr);
  dt.setUTCDate(dt.getUTCDate() + Math.round(days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Διαφορά σε ημέρες: θετικό αν το toDateStr είναι στο μέλλον, αρνητικό αν έχει περάσει.
 */
export function diffDays(fromDateStr: string, toDateStr: string): number {
  const fromMs = parseYmd(fromDateStr).getTime();
  const toMs = parseYmd(toDateStr).getTime();
  return Math.round((toMs - fromMs) / 86_400_000);
}

/**
 * Μορφοποιεί ημερομηνία YYYY-MM-DD ή ISO string στα Ελληνικά (π.χ. 14 Δεκ 2026).
 */
export function formatGreekDate(dateOrIso: string): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateOrIso)
    ? new Date(`${dateOrIso}T12:00:00Z`)
    : new Date(dateOrIso);

  if (Number.isNaN(date.getTime())) return dateOrIso;

  return new Intl.DateTimeFormat("el-GR", {
    timeZone: ATHENS_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

/**
 * Μορφοποιεί ημερομηνία YYYY-MM-DD ή ISO string σύντομα στα Ελληνικά (π.χ. 18 Δεκ).
 */
export function formatGreekShortDate(dateOrIso: string): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateOrIso)
    ? new Date(`${dateOrIso}T12:00:00Z`)
    : new Date(dateOrIso);

  if (Number.isNaN(date.getTime())) return dateOrIso;

  return new Intl.DateTimeFormat("el-GR", {
    timeZone: ATHENS_TZ,
    day: "numeric",
    month: "short",
  }).format(date);
}

/**
 * Μορφοποιεί ημερομηνία YYYY-MM-DD με ημέρα εβδομάδας στα Ελληνικά (π.χ. Παρασκευή, 18 Δεκ).
 */
export function formatGreekWeekdayDate(dateStr: string): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ? new Date(`${dateStr}T12:00:00Z`)
    : new Date(dateStr);

  if (Number.isNaN(date.getTime())) return dateStr;

  const formatted = new Intl.DateTimeFormat("el-GR", {
    timeZone: ATHENS_TZ,
    weekday: "long",
    day: "numeric",
    month: "short",
  }).format(date);

  return formatted.charAt(0).toLocaleUpperCase("el-GR") + formatted.slice(1);
}

/**
 * Μορφοποιεί ημερομηνία και ώρα στα Ελληνικά (π.χ. 14 Δεκ, 09:30).
 */
export function formatGreekDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  return new Intl.DateTimeFormat("el-GR", {
    timeZone: ATHENS_TZ,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
