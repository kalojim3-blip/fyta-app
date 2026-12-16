import { SupabaseClient } from "@supabase/supabase-js";
import { getSessionInfo } from "./auth";
import { getNotificationEmail } from "./notifications";
import {
  PROFILE_AVATAR_OPTIONS,
  ProfileAvatarColor,
  ProfileLoginOption,
  ProfileRow,
  PublicProfile,
} from "./types";

const VALID_AVATAR_COLORS = new Set<ProfileAvatarColor>(
  PROFILE_AVATAR_OPTIONS.map((o) => o.value)
);

export function normalizeAvatarColor(raw: unknown): ProfileAvatarColor {
  if (typeof raw === "string") {
    const val = raw.trim().toLowerCase() as ProfileAvatarColor;
    if (VALID_AVATAR_COLORS.has(val)) return val;
  }
  return "emerald";
}

export function isMissingProfilesSchemaError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  if (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    error.code === "42703" ||
    error.code === "PGRST204"
  ) {
    return true;
  }
  const msg = (error.message || "").toLowerCase();
  return (
    msg.includes("does not exist") ||
    msg.includes("could not find the table") ||
    msg.includes("schema cache") ||
    (msg.includes("could not find") && msg.includes("column"))
  );
}

export function resolveProfileEmail(profile: ProfileRow): string {
  if (typeof profile.email === "string") {
    return profile.email.trim();
  }
  if (profile.email === null && profile.is_owner) {
    return getNotificationEmail();
  }
  return "";
}

export function toLoginOption(profile: ProfileRow): ProfileLoginOption {
  return {
    id: profile.id,
    name: profile.name,
    avatar_color: normalizeAvatarColor(profile.avatar_color),
    is_owner: Boolean(profile.is_owner),
  };
}

export function toPublicProfile(profile: ProfileRow): PublicProfile {
  return {
    id: profile.id,
    name: profile.name,
    email: resolveProfileEmail(profile),
    avatar_color: normalizeAvatarColor(profile.avatar_color),
    is_owner: Boolean(profile.is_owner),
    created_at: profile.created_at,
  };
}

function normalizeProfileRow(raw: Record<string, unknown>): ProfileRow {
  return {
    id: String(raw.id),
    name: typeof raw.name === "string" ? raw.name : "Προφίλ",
    pin_hash: typeof raw.pin_hash === "string" ? raw.pin_hash : "",
    email: typeof raw.email === "string" ? raw.email : null,
    avatar_color: normalizeAvatarColor(raw.avatar_color),
    is_owner: Boolean(raw.is_owner),
    push_subscriptions: raw.push_subscriptions ?? [],
    last_reminder_sent_date:
      typeof raw.last_reminder_sent_date === "string"
        ? raw.last_reminder_sent_date
        : null,
    created_at:
      typeof raw.created_at === "string"
        ? raw.created_at
        : new Date().toISOString(),
    updated_at:
      typeof raw.updated_at === "string"
        ? raw.updated_at
        : new Date().toISOString(),
  };
}

/**
 * Φορτώνει όλα τα προφίλ χρηστών και φροντίζει για την ομαλή μετανάστευση από την παλιά δομή 1 χρήστη.
 */
export async function loadProfilesState(supabase: SupabaseClient): Promise<{
  schemaReady: boolean;
  profiles: ProfileRow[];
}> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .order("is_owner", { ascending: false })
    .order("created_at", { ascending: true });

  if (error) {
    if (isMissingProfilesSchemaError(error)) {
      return { schemaReady: false, profiles: [] };
    }
    throw new Error("Αδυναμία ανάγνωσης προφίλ από τη βάση δεδομένων.");
  }

  let profiles = ((data ?? []) as Array<Record<string, unknown>>).map(
    normalizeProfileRow
  );

  // Αν ο πίνακας profiles είναι άδειος, μεταφέρουμε αυτόματα από το app_settings
  if (profiles.length === 0) {
    const { data: legacy } = await supabase
      .from("app_settings")
      .select("pin_hash, push_subscriptions, last_reminder_sent_date")
      .eq("id", 1)
      .maybeSingle();

    if (legacy?.pin_hash) {
      const defaultEmail = getNotificationEmail() || null;
      const { data: created, error: createError } = await supabase
        .from("profiles")
        .insert({
          name: "Κύριο Προφίλ",
          pin_hash: legacy.pin_hash,
          email: defaultEmail,
          avatar_color: "emerald",
          is_owner: true,
          push_subscriptions: Array.isArray(legacy.push_subscriptions)
            ? legacy.push_subscriptions
            : [],
          last_reminder_sent_date: legacy.last_reminder_sent_date ?? null,
        })
        .select("*")
        .single();

      if (!createError && created) {
        const ownerRow = normalizeProfileRow(created as Record<string, unknown>);
        profiles = [ownerRow];
        await supabase
          .from("plants")
          .update({ profile_id: ownerRow.id })
          .is("profile_id", null);
      }
    }
  } else {
    const owner = profiles.find((p) => p.is_owner) ?? profiles[0];
    if (owner) {
      // Σύνδεση τυχόν ορφανών φυτών με το κύριο προφίλ
      await supabase
        .from("plants")
        .update({ profile_id: owner.id })
        .is("profile_id", null);

      // Μία φορά: αν το email του owner έμεινε null από SQL migration, συμπληρώνουμε το env NOTIFICATION_EMAIL
      if (owner.email === null) {
        const envEmail = getNotificationEmail();
        if (envEmail) {
          const { data: updatedOwner } = await supabase
            .from("profiles")
            .update({ email: envEmail, updated_at: new Date().toISOString() })
            .eq("id", owner.id)
            .select("*")
            .maybeSingle();
          if (updatedOwner) {
            profiles = profiles.map((p) =>
              p.id === owner.id
                ? normalizeProfileRow(updatedOwner as Record<string, unknown>)
                : p
            );
          }
        }
      }
    }
  }

  return { schemaReady: true, profiles };
}

/**
 * Επαληθεύει το session cookie και επιστρέφει το ενεργό προφίλ του συνδεδεμένου χρήστη.
 */
export async function resolveAuthenticatedProfile(supabase: SupabaseClient): Promise<{
  authenticated: boolean;
  schemaReady: boolean;
  profile: ProfileRow | null;
  profiles: ProfileRow[];
}> {
  const session = await getSessionInfo();
  if (!session.authenticated) {
    return {
      authenticated: false,
      schemaReady: true,
      profile: null,
      profiles: [],
    };
  }

  const state = await loadProfilesState(supabase);
  if (!state.schemaReady) {
    return {
      authenticated: true,
      schemaReady: false,
      profile: null,
      profiles: [],
    };
  }

  if (state.profiles.length === 0) {
    return {
      authenticated: false,
      schemaReady: true,
      profile: null,
      profiles: [],
    };
  }

  if (session.profileId) {
    const matched = state.profiles.find((p) => p.id === session.profileId) ?? null;
    if (!matched) {
      return {
        authenticated: false,
        schemaReady: true,
        profile: null,
        profiles: state.profiles,
      };
    }
    return {
      authenticated: true,
      schemaReady: true,
      profile: matched,
      profiles: state.profiles,
    };
  }

  // Legacy v1 cookie (πριν την προσθήκη προφίλ) -> αντιστοίχιση στο κύριο προφίλ
  const owner = state.profiles.find((p) => p.is_owner) ?? state.profiles[0];
  return {
    authenticated: true,
    schemaReady: true,
    profile: owner,
    profiles: state.profiles,
  };
}
