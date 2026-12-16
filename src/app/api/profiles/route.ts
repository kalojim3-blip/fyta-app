import { NextResponse } from "next/server";
import {
  hashPin,
  isValidEmail,
  isValidPinFormat,
  isValidProfileName,
} from "@/lib/auth";
import {
  normalizeAvatarColor,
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

  return NextResponse.json({
    schemaReady: true,
    maxProfiles: MAX_PROFILES,
    currentProfile: toPublicProfile(auth.profile),
    profiles: auth.profiles.map(toPublicProfile),
  });
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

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

  try {
    const body = (await req.json().catch(() => ({}))) as {
      name?: string;
      pin?: string;
      email?: string;
      avatar_color?: string;
    };

    const name = typeof body.name === "string" ? body.name.trim() : "";
    const pin = typeof body.pin === "string" ? body.pin.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const avatarColor = normalizeAvatarColor(body.avatar_color);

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

    const { data: inserted, error: insertError } = await supabase
      .from("profiles")
      .insert({
        name,
        pin_hash: hashPin(pin),
        email,
        avatar_color: avatarColor,
        is_owner: false,
      })
      .select("*")
      .single();

    if (insertError || !inserted) {
      return NextResponse.json(
        { error: "Δεν ήταν δυνατή η δημιουργία του προφίλ." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { profile: toPublicProfile(inserted as never) },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Προέκυψε σφάλμα κατά τη δημιουργία προφίλ." },
      { status: 500 }
    );
  }
}
