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
  insertProfileSafely,
  loadProfilesState,
  normalizeAvatarIcon,
  normalizeWeatherCity,
} from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { DEFAULT_REMINDER_HOUR } from "@/lib/types";

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η σύνδεση με τη βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      pin?: string;
      name?: string;
      email?: string;
      avatar_icon?: string;
      weather_city?: string;
    };
    const pin = typeof body.pin === "string" ? body.pin.trim() : "";
    const rawName = typeof body.name === "string" ? body.name.trim() : "";
    const name = rawName || "Κύριο Προφίλ";
    const rawEmail = typeof body.email === "string" ? body.email.trim() : "";
    const avatarIcon = normalizeAvatarIcon(body.avatar_icon);
    const weatherCity = normalizeWeatherCity(body.weather_city);

    if (!isValidPinFormat(pin)) {
      return NextResponse.json(
        { error: "Ο κωδικός PIN πρέπει να αποτελείται από 4 ψηφία." },
        { status: 400 }
      );
    }

    if (!isValidProfileName(name)) {
      return NextResponse.json(
        { error: "Το όνομα προφίλ πρέπει να έχει έως 40 χαρακτήρες." },
        { status: 400 }
      );
    }

    if (rawEmail && !isValidEmail(rawEmail)) {
      return NextResponse.json(
        { error: "Γράψτε ένα έγκυρο email ή αφήστε το κενό." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const state = await loadProfilesState(supabase);
    const pinHash = hashPin(pin);

    if (state.schemaReady) {
      if (state.profiles.length > 0) {
        return NextResponse.json(
          { error: "Έχει ήδη οριστεί προφίλ. Χρησιμοποιήστε την είσοδο." },
          { status: 409 }
        );
      }

      const { data: created, error: insertProfileErr } = await insertProfileSafely(
        supabase,
        {
          name,
          pin_hash: pinHash,
          email: rawEmail || null,
          avatar_color: "emerald",
          avatar_icon: avatarIcon,
          reminder_hour: DEFAULT_REMINDER_HOUR,
          weather_city: weatherCity,
          is_owner: true,
        }
      );

      if (insertProfileErr || !created) {
        return NextResponse.json(
          { error: "Αποτυχία αποθήκευσης προφίλ και PIN." },
          { status: 500 }
        );
      }

      await supabase
        .from("app_settings")
        .upsert({ id: 1, pin_hash: pinHash, updated_at: new Date().toISOString() });

      const token = createSessionToken(undefined, String(created.id));
      const res = NextResponse.json({ ok: true, profileId: created.id });
      res.cookies.set({ ...getSessionCookieOptions(), value: token });
      return res;
    }

    // Legacy fallback αν δεν έχει τρέξει ακόμη ο πίνακας profiles
    const { data: existing, error: fetchError } = await supabase
      .from("app_settings")
      .select("id")
      .eq("id", 1)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: "Δεν βρέθηκε ο πίνακας ρυθμίσεων στη βάση δεδομένων." },
        { status: 500 }
      );
    }

    if (existing) {
      return NextResponse.json(
        { error: "Έχει ήδη οριστεί κωδικός PIN. Χρησιμοποιήστε την είσοδο." },
        { status: 409 }
      );
    }

    const { error: insertError } = await supabase
      .from("app_settings")
      .insert({ id: 1, pin_hash: pinHash });

    if (insertError) {
      return NextResponse.json(
        { error: "Αποτυχία αποθήκευσης κωδικού PIN." },
        { status: 500 }
      );
    }

    const token = createSessionToken();
    const res = NextResponse.json({ ok: true });
    res.cookies.set({ ...getSessionCookieOptions(), value: token });
    return res;
  } catch {
    return NextResponse.json(
      { error: "Προέκυψε σφάλμα κατά τη ρύθμιση του PIN." },
      { status: 500 }
    );
  }
}
