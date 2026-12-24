import { NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionCookieOptions,
  hashPin,
  isValidEmail,
  isValidPinFormat,
  isValidProfileName,
} from "@/lib/auth";
import {
  notifyAdminProfileLimitReached,
  removePushSubscriptionsByEndpoint,
  sanitizePushSubscription,
  sanitizePushSubscriptionsList,
  shouldSendProfileLimitAlert,
} from "@/lib/notifications";
import {
  insertProfileSafely,
  isValidWeatherCityInput,
  loadProfilesState,
  normalizeAvatarColor,
  normalizeAvatarIcon,
  normalizeReminderHour,
  normalizeWeatherCity,
  toPublicProfile,
} from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { MAX_PROFILES } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η σύνδεση με τη βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const state = await loadProfilesState(supabase);

    if (!state.schemaReady) {
      return NextResponse.json(
        { error: "Χρειάζεται ενημέρωση της βάσης δεδομένων στη Supabase πριν την εγγραφή." },
        { status: 503 }
      );
    }

    if (state.profiles.length >= MAX_PROFILES) {
      return NextResponse.json(
        {
          error:
            `Έχουν ήδη συμπληρωθεί και τα ${MAX_PROFILES} προφίλ. Ζητήστε από τον διαχειριστή να προσθέσει χώρο.`,
        },
        { status: 409 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      name?: string;
      pin?: string;
      email?: string;
      avatar_icon?: string;
      avatar_color?: string;
      reminder_hour?: number | string;
      weather_city?: string;
      pushSubscription?: unknown;
    };

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const pin = typeof body.pin === "string" ? body.pin.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const avatarIcon = normalizeAvatarIcon(body.avatar_icon);
    const avatarColor = normalizeAvatarColor(body.avatar_color);
    const reminderHour = normalizeReminderHour(body.reminder_hour);
    if (!isValidWeatherCityInput(body.weather_city)) {
      return NextResponse.json(
        { error: "Επιλέξτε την πόλη σας (Θεσσαλονίκη, Αθήνα ή Κομοτηνή)." },
        { status: 400 }
      );
    }
    const weatherCity = normalizeWeatherCity(body.weather_city);
    const validPush = sanitizePushSubscription(body.pushSubscription);

    if (!isValidProfileName(name)) {
      return NextResponse.json(
        { error: "Γράψτε ένα όνομα για το προφίλ (έως 40 χαρακτήρες)." },
        { status: 400 }
      );
    }

    if (!isValidPinFormat(pin)) {
      return NextResponse.json(
        { error: "Ο κωδικός PIN πρέπει να αποτελείται από 4 ψηφία." },
        { status: 400 }
      );
    }

    if (email && !isValidEmail(email)) {
      return NextResponse.json(
        { error: "Γράψτε ένα έγκυρο email ή αφήστε το πεδίο κενό." },
        { status: 400 }
      );
    }

    const nameKey = name.toLocaleLowerCase("el-GR");
    const duplicate = state.profiles.some(
      (p) => p.name.trim().toLocaleLowerCase("el-GR") === nameKey
    );
    if (duplicate) {
      return NextResponse.json(
        { error: "Υπάρχει ήδη προφίλ με αυτό το όνομα." },
        { status: 409 }
      );
    }

    const pinHash = hashPin(pin);
    const isOwner = state.profiles.length === 0;

    const { data: inserted, error: insertError, avatarColumnMissing } =
      await insertProfileSafely(supabase, {
        name,
        pin_hash: pinHash,
        email,
        avatar_color: avatarColor,
        avatar_icon: avatarIcon,
        reminder_hour: reminderHour,
        weather_city: weatherCity,
        is_owner: isOwner,
        push_subscriptions: validPush ? [validPush] : [],
      });

    if (insertError || !inserted) {
      return NextResponse.json(
        { error: "Δεν ήταν δυνατή η δημιουργία του προφίλ." },
        { status: 500 }
      );
    }

    if (validPush) {
      const nowIso = new Date().toISOString();
      for (const other of state.profiles) {
        if (other.id === inserted.id) continue;
        const otherSubs = sanitizePushSubscriptionsList(other.push_subscriptions);
        const filtered = removePushSubscriptionsByEndpoint(otherSubs, [
          validPush.endpoint,
        ]);
        if (filtered.length !== otherSubs.length) {
          await supabase
            .from("profiles")
            .update({ push_subscriptions: filtered, updated_at: nowIso })
            .eq("id", other.id);
        }
      }
    }

    if (isOwner) {
      await supabase
        .from("app_settings")
        .upsert({ id: 1, pin_hash: pinHash, updated_at: new Date().toISOString() });
    }

    const previousCount = state.profiles.length;
    const newCount = previousCount + 1;
    if (shouldSendProfileLimitAlert(previousCount, newCount, MAX_PROFILES)) {
      await notifyAdminProfileLimitReached({
        totalProfiles: newCount,
        maxProfiles: MAX_PROFILES,
        newestProfileName: inserted.name,
        profileNames: [...state.profiles.map((p) => p.name), inserted.name],
      });
    }

    const token = createSessionToken(undefined, inserted.id);
    const res = NextResponse.json(
      {
        ok: true,
        profile: toPublicProfile(inserted),
        limitReached: newCount >= MAX_PROFILES,
        avatarColumnMissing,
      },
      { status: 201 }
    );
    res.cookies.set({ ...getSessionCookieOptions(), value: token });
    return res;
  } catch {
    return NextResponse.json(
      { error: "Προέκυψε σφάλμα κατά τη δημιουργία προφίλ." },
      { status: 500 }
    );
  }
}
