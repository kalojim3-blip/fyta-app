import { MAX_PROFILES } from "./types";

export const INVITE_APP_NAME = "FytaApp";
export const MAX_INVITER_NAME_LENGTH = 40;
export const INVITE_FULL_ALERT_STORAGE_PATH = "_system/invite-full-alert.json";

export interface InvitePreviewMeta {
  inviterName: string;
  title: string;
  headline: string;
  description: string;
  badgeText: string;
}

export interface InviteSharePayload {
  title: string;
  text: string;
  url: string;
  copyUrl: string;
}

/**
 * Καθαρίζει το όνομα αποστολέα πρόσκλησης από επικίνδυνους χαρακτήρες και περιττά κενά.
 */
export function sanitizeInviterName(raw: string | null | undefined): string {
  if (typeof raw !== "string") return "";
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";
  return cleaned.slice(0, MAX_INVITER_NAME_LENGTH).trim();
}

export function extractQueryParamString(
  value: string | string[] | undefined
): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && typeof value[0] === "string") return value[0];
  return "";
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, "");
}

export function buildInviteUrl(
  baseUrl: string,
  inviterName?: string | null
): string {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const cleanName = sanitizeInviterName(inviterName);
  const path = cleanName
    ? `/invite?from=${encodeURIComponent(cleanName)}`
    : "/invite";
  return cleanBase ? `${cleanBase}${path}` : path;
}

export function buildInviteOgImageUrl(
  baseUrl: string,
  inviterName?: string | null
): string {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const cleanName = sanitizeInviterName(inviterName);
  const path = cleanName
    ? `/api/invite/og?from=${encodeURIComponent(cleanName)}`
    : "/api/invite/og";
  return cleanBase ? `${cleanBase}${path}` : path;
}

export function buildInvitePreviewMeta(
  inviterName?: string | null
): InvitePreviewMeta {
  const cleanName = sanitizeInviterName(inviterName);
  const description =
    "Φτιάξε το δικό σου προφίλ σε 1 λεπτό και οργάνωσε εύκολα το πότισμα και τη φροντίδα των φυτών σου.";

  if (cleanName) {
    const title = `Ο/Η ${cleanName} σε προσκάλεσε στο ${INVITE_APP_NAME}!`;
    return {
      inviterName: cleanName,
      title,
      headline: title,
      description,
      badgeText: `Προσωπική πρόσκληση από ${cleanName}`,
    };
  }

  return {
    inviterName: "",
    title: `Πρόσκληση στο ${INVITE_APP_NAME}!`,
    headline: `Σε προσκάλεσαν στο ${INVITE_APP_NAME}!`,
    description,
    badgeText: "Πρόσκληση φίλου",
  };
}

export function buildInviteSharePayload(params: {
  baseUrl: string;
  inviterName?: string | null;
}): InviteSharePayload {
  const meta = buildInvitePreviewMeta(params.inviterName);
  const url = buildInviteUrl(params.baseUrl, meta.inviterName);
  const text = meta.inviterName
    ? `Ο/Η ${meta.inviterName} σε προσκάλεσε στο ${INVITE_APP_NAME}! Πάτησε τον σύνδεσμο για να φτιάξεις εύκολα το δικό σου προφίλ και να φροντίζεις τα φυτά σου:`
    : `Πρόσκληση στο ${INVITE_APP_NAME}! Πάτησε τον σύνδεσμο για να φτιάξεις εύκολα το δικό σου προφίλ και να φροντίζεις τα φυτά σου:`;

  return {
    title: meta.title,
    text,
    url,
    copyUrl: url,
  };
}

export function shouldSendInviteFullAlert(params: {
  profileCount: number;
  maxProfiles?: number;
  todayYmd: string;
  lastSentYmd: string | null | undefined;
}): boolean {
  const max = params.maxProfiles ?? MAX_PROFILES;
  if (params.profileCount < max) return false;
  return params.lastSentYmd !== params.todayYmd;
}

export function isSameProfileName(
  a: string | null | undefined,
  b: string | null | undefined
): boolean {
  const cleanA = sanitizeInviterName(a);
  const cleanB = sanitizeInviterName(b);
  if (!cleanA || !cleanB) return false;
  return cleanA.toLocaleLowerCase("el-GR") === cleanB.toLocaleLowerCase("el-GR");
}
