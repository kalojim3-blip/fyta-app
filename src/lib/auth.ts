import crypto from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "fyta_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 1 έτος

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export function isValidProfileName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length >= 1 && trimmed.length <= 40;
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  if (trimmed.length === 0 || trimmed.length > 160) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(pin, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPin(pin: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;

  const derived = crypto.scryptSync(pin, salt, 64);
  const original = Buffer.from(originalHex, "hex");
  if (derived.length !== original.length) return false;

  return crypto.timingSafeEqual(derived, original);
}

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  const fallbackSeed = process.env.SUPABASE_SECRET_KEY?.trim() || "dev-local-fyta-secret";
  return crypto.createHash("sha256").update(`fyta:${fallbackSeed}`).digest("hex");
}

export function createSessionToken(
  secret: string = getSessionSecret(),
  profileId?: string
): string {
  const issuedAt = Date.now();
  const expiresAt = issuedAt + SESSION_MAX_AGE_SECONDS * 1000;
  const nonce = crypto.randomBytes(8).toString("hex");
  const payload = Buffer.from(
    JSON.stringify({
      v: 2,
      pid: profileId ?? null,
      iat: issuedAt,
      exp: expiresAt,
      n: nonce,
    }),
    "utf8"
  ).toString("base64url");

  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  return `${payload}.${sig}`;
}

export function parseSessionToken(
  token: string,
  secret: string = getSessionSecret()
): { valid: boolean; profileId: string | null } {
  if (!token || !token.includes(".")) {
    return { valid: false, profileId: null };
  }
  const parts = token.split(".");
  if (parts.length !== 2) {
    return { valid: false, profileId: null };
  }
  const [payload, providedSig] = parts;
  if (!payload || !providedSig) {
    return { valid: false, profileId: null };
  }

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return { valid: false, profileId: null };
  }
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return { valid: false, profileId: null };
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { exp?: number; pid?: unknown };
    if (typeof decoded.exp !== "number" || decoded.exp <= Date.now()) {
      return { valid: false, profileId: null };
    }
    const profileId =
      typeof decoded.pid === "string" && decoded.pid.trim().length > 0
        ? decoded.pid.trim()
        : null;
    return { valid: true, profileId };
  } catch {
    return { valid: false, profileId: null };
  }
}

export function verifySessionToken(
  token: string,
  secret: string = getSessionSecret()
): boolean {
  return parseSessionToken(token, secret).valid;
}

export async function getSessionInfo(): Promise<{
  authenticated: boolean;
  profileId: string | null;
}> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return { authenticated: false, profileId: null };
  const parsed = parseSessionToken(token);
  return { authenticated: parsed.valid, profileId: parsed.profileId };
}

export async function isAuthenticated(): Promise<boolean> {
  const info = await getSessionInfo();
  return info.authenticated;
}

export function getSessionCookieOptions() {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  };
}

// Απλή προστασία από συνεχόμενες λανθασμένες προσπάθειες PIN στη μνήμη
const loginAttempts = new Map<string, { count: number; lockedUntil: number }>();

export function checkLoginRateLimit(key: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry) return { allowed: true, retryAfterSeconds: 0 };

  if (entry.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.lockedUntil - now) / 1000),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedLogin(key: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.lockedUntil <= now) {
    const previousLockExpired = Boolean(
      entry && entry.lockedUntil > 0 && entry.lockedUntil <= now
    );
    const nextCount = previousLockExpired ? 1 : (entry?.count ?? 0) + 1;
    const lockedUntil = nextCount >= 5 ? now + 30_000 : 0;
    loginAttempts.set(key, { count: nextCount, lockedUntil });
    return;
  }
}

export function clearFailedLogins(key: string): void {
  loginAttempts.delete(key);
}
