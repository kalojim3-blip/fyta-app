import { NextResponse } from "next/server";
import {
  hashPin,
  isValidEmail,
  isValidPinFormat,
  isValidProfileName,
} from "@/lib/auth";
import { deletePlantPhoto } from "@/lib/plants-server";
import {
  isValidReminderHourInput,
  isValidWeatherCityInput,
  normalizeAvatarColor,
  normalizeAvatarIcon,
  normalizeReminderHour,
  normalizeWeatherCity,
  resolveAuthenticatedProfile,
  toPublicProfile,
  updateProfileSafely,
} from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, context: RouteContext) {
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
        { error: "Χρειάζεται η ενημέρωση βάσης στη Supabase." },
        { status: 503 }
      );
    }

    const { id } = await context.params;
    const target = auth.profiles.find((p) => p.id === id);
    if (!target) {
      return NextResponse.json({ error: "Το προφίλ δεν βρέθηκε." }, { status: 404 });
    }

    if (target.id !== auth.profile.id && !auth.profile.is_owner) {
      return NextResponse.json(
        { error: "Μπορείτε να επεξεργαστείτε μόνο το δικό σας προφίλ." },
        { status: 403 }
      );
    }
    const body = (await req.json().catch(() => ({}))) as {
      name?: string;
      email?: string;
      avatar_color?: string;
      avatar_icon?: string;
      reminder_hour?: number | string;
      weather_city?: string;
      newPin?: string;
    };

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (typeof body.name === "string") {
      const name = body.name.trim();
      if (!isValidProfileName(name)) {
        return NextResponse.json(
          { error: "Το όνομα προφίλ πρέπει να έχει από 1 έως 40 χαρακτήρες." },
          { status: 400 }
        );
      }
      const nameKey = name.toLocaleLowerCase("el-GR");
      const duplicate = auth.profiles.some(
        (p) => p.id !== target.id && p.name.trim().toLocaleLowerCase("el-GR") === nameKey
      );
      if (duplicate) {
        return NextResponse.json(
          { error: "Υπάρχει ήδη άλλο προφίλ με αυτό το όνομα." },
          { status: 409 }
        );
      }
      updates.name = name;
    }

    if (typeof body.email === "string") {
      const email = body.email.trim();
      if (email && !isValidEmail(email)) {
        return NextResponse.json(
          { error: "Γράψτε ένα έγκυρο email ή αφήστε το πεδίο κενό." },
          { status: 400 }
        );
      }
      updates.email = email;
    }

    if (typeof body.avatar_color === "string") {
      updates.avatar_color = normalizeAvatarColor(body.avatar_color);
    }

    if (typeof body.avatar_icon === "string") {
      updates.avatar_icon = normalizeAvatarIcon(body.avatar_icon);
    }

    if (body.reminder_hour !== undefined) {
      if (!isValidReminderHourInput(body.reminder_hour)) {
        return NextResponse.json(
          { error: "Επιλέξτε έγκυρη ώρα ειδοποίησης (00:00 έως 23:00)." },
          { status: 400 }
        );
      }
      updates.reminder_hour = normalizeReminderHour(body.reminder_hour);
    }

    if (body.weather_city !== undefined) {
      if (!isValidWeatherCityInput(body.weather_city)) {
        return NextResponse.json(
          { error: "Επιλέξτε έγκυρη πόλη καιρού (Θεσσαλονίκη, Αθήνα ή Κομοτηνή)." },
          { status: 400 }
        );
      }
      updates.weather_city = normalizeWeatherCity(body.weather_city);
    }

    if (typeof body.newPin === "string" && body.newPin.trim().length > 0) {
      if (!auth.profile.is_owner) {
        return NextResponse.json(
          { error: "Μόνο το κύριο προφίλ μπορεί να επαναφέρει PIN άλλου χρήστη." },
          { status: 403 }
        );
      }
      const newPin = body.newPin.trim();
      if (!isValidPinFormat(newPin)) {
        return NextResponse.json(
          { error: "Το νέο PIN πρέπει να αποτελείται από 4 ψηφία." },
          { status: 400 }
        );
      }
      updates.pin_hash = hashPin(newPin);
    }

    const { data: updated, error: updateError } = await updateProfileSafely(
      supabase,
      target.id,
      updates
    );

    if (updateError || !updated) {
      return NextResponse.json(
        { error: "Δεν ήταν δυνατή η αποθήκευση των αλλαγών προφίλ." },
        { status: 500 }
      );
    }

    if (target.is_owner && typeof updates.pin_hash === "string") {
      await supabase
        .from("app_settings")
        .update({
          pin_hash: updates.pin_hash,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);
    }

    return NextResponse.json({ profile: toPublicProfile(updated) });
  } catch {
    return NextResponse.json(
      { error: "Προέκυψε σφάλμα κατά την ενημέρωση του προφίλ." },
      { status: 500 }
    );
  }
}

export async function DELETE(_req: Request, context: RouteContext) {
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
        { error: "Χρειάζεται η ενημέρωση βάσης στη Supabase." },
        { status: 503 }
      );
    }

    if (!auth.profile.is_owner) {
      return NextResponse.json(
        { error: "Μόνο το κύριο προφίλ μπορεί να διαγράψει άλλα προφίλ." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const target = auth.profiles.find((p) => p.id === id);
    if (!target) {
      return NextResponse.json({ error: "Το προφίλ δεν βρέθηκε." }, { status: 404 });
    }

    if (target.is_owner) {
      return NextResponse.json(
        { error: "Το κύριο προφίλ δεν μπορεί να διαγραφεί." },
        { status: 400 }
      );
    }

    // Συλλογή διαδρομών φωτογραφιών πριν τη διαγραφή στη βάση
    const { data: plantPhotos } = await supabase
      .from("plants")
      .select("photo_path")
      .eq("profile_id", target.id);

    const { error: deleteError } = await supabase
      .from("profiles")
      .delete()
      .eq("id", target.id);

    if (deleteError) {
      return NextResponse.json(
        { error: "Δεν ήταν δυνατή η διαγραφή του προφίλ." },
        { status: 500 }
      );
    }

    // Διαγραφή φωτογραφιών από το Storage μόνο αφού πετύχει η διαγραφή στη βάση
    if (Array.isArray(plantPhotos)) {
      await Promise.all(
        plantPhotos.map((row) =>
          deletePlantPhoto(
            supabase,
            typeof row.photo_path === "string" ? row.photo_path : null
          )
        )
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Προσωρινό πρόβλημα σύνδεσης. Δοκιμάστε ξανά σε λίγο." },
      { status: 500 }
    );
  }
}
