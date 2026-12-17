import { NextResponse } from "next/server";
import {
  hashPin,
  isValidEmail,
  isValidPinFormat,
  isValidProfileName,
} from "@/lib/auth";
import {
  notifyAdminProfileLimitReached,
  shouldSendProfileLimitAlert,
} from "@/lib/notifications";
import {
  insertProfileSafely,
  isValidWeatherCityInput,
  normalizeAvatarColor,
  normalizeAvatarIcon,
  normalizeReminderHour,
  normalizeWeatherCity,
  resolveAuthenticatedProfile,
  toPublicProfile,
} from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { MAX_PROFILES } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const auth = await resolveAuthenticatedProfile(supabase);

    if (!auth.authenticated) {
      return NextResponse.json({ error: "Απαιτείται είσοδος με PIN." }, { status: 401 });
    }

    if (!auth.schemaReady || !auth.profile) {
      return NextResponse.json({
        schemaReady: false,
        maxProfiles: MAX_PROFILES,
        currentProfile: null,
        profiles: [],
      });
    }

    const activeProfileId = auth.profile.id;
    const isOwner = auth.profile.is_owner;
    const publicProfiles = auth.profiles.map((p) => {
      const pub = toPublicProfile(p);
      if (!isOwner && p.id !== activeProfileId) {
        return { ...pub, email: "" };
      }
      return pub;
    });

    return NextResponse.json({
      schemaReady: true,
      maxProfiles: MAX_PROFILES,
      currentProfile: toPublicProfile(auth.profile),
      profiles: publicProfiles,
    });
  } catch {
    return NextResponse.json(
      { error: "Προσωρινό πρόβλημα σύνδεσης. Δοκιμάστε ξανά σε λίγο." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const auth = await resolveAuthenticatedProfile(supabase);

    if (!auth.authenticated) {
      return NextResponse.json({ error: "Απαιτείται είσοδος με PIN." }, { status: 401 });
    }

    if (!auth.schemaReady || !auth.profile) {
      return NextResponse.json(
        { error: "Χρειάζεται η ενημέρωση βάσης στη Supabase πριν προστεθούν νέα προφίλ." },
        { status: 503 }
      );
    }

    if (auth.profiles.length >= MAX_PROFILES) {
      return NextResponse.json(
        { error: `Μπορείτε να έχετε έως ${MAX_PROFILES} προφίλ συνολικά.` },
        { status: 400 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      name?: string;
      pin?: string;
      email?: string;
      avatar_color?: string;
      avatar_icon?: string;
      reminder_hour?: number | string;
      weather_city?: string;
    };

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const pin = typeof body.pin === "string" ? body.pin.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const avatarColor = normalizeAvatarColor(body.avatar_color);
    const avatarIcon = normalizeAvatarIcon(body.avatar_icon);
    const reminderHour = normalizeReminderHour(body.reminder_hour);
    if (body.weather_city !== undefined && !isValidWeatherCityInput(body.weather_city)) {
      return NextResponse.json(
        { error: "Επιλέξτε μία από τις διαθέσιμες πόλεις (Θεσσαλονίκη, Αθήνα, Κομοτηνή)." },
        { status: 400 }
      );
    }
    const weatherCity = normalizeWeatherCity(body.weather_city);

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
    const duplicate = auth.profiles.some(
      (p) => p.name.trim().toLocaleLowerCase("el-GR") === nameKey
    );
    if (duplicate) {
      return NextResponse.json(
        { error: "Υπάρχει ήδη προφίλ με αυτό το όνομα." },
        { status: 409 }
      );
    }

    const { data: inserted, error: insertError } = await insertProfileSafely(
      supabase,
      {
        name,
        pin_hash: hashPin(pin),
        email,
        avatar_color: avatarColor,
        avatar_icon: avatarIcon,
        reminder_hour: reminderHour,
        weather_city: weatherCity,
        is_owner: false,
      }
    );

    if (insertError || !inserted) {
      return NextResponse.json(
        { error: "Δεν ήταν δυνατή η δημιουργία του προφίλ." },
        { status: 500 }
      );
    }

    const previousCount = auth.profiles.length;
    const newCount = previousCount + 1;
    if (shouldSendProfileLimitAlert(previousCount, newCount, MAX_PROFILES)) {
      await notifyAdminProfileLimitReached({
        totalProfiles: newCount,
        maxProfiles: MAX_PROFILES,
        newestProfileName: inserted.name,
        profileNames: [...auth.profiles.map((p) => p.name), inserted.name],
      });
    }

    return NextResponse.json(
      { profile: toPublicProfile(inserted) },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Προέκυψε σφάλμα κατά τη δημιουργία προφίλ." },
      { status: 500 }
    );
  }
}
