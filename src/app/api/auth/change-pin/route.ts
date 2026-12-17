import { NextResponse } from "next/server";
import {
  checkLoginRateLimit,
  clearFailedLogins,
  hashPin,
  isValidPinFormat,
  recordFailedLogin,
  verifyPin,
} from "@/lib/auth";
import { resolveAuthenticatedProfile } from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η σύνδεση με τη βάση δεδομένων δεν έχει ρυθμιστεί." },
      { status: 503 }
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const auth = await resolveAuthenticatedProfile(supabase);

    if (!auth.authenticated) {
      return NextResponse.json(
        { error: "Απαιτείται είσοδος με PIN." },
        { status: 401 }
      );
    }

    const rateKey = `change-pin:${auth.profile?.id ?? "legacy"}`;
    const limit = checkLoginRateLimit(rateKey);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Πολλές αποτυχημένες προσπάθειες. Δοκιμάστε ξανά σε ${limit.retryAfterSeconds} δευτερόλεπτα.`,
        },
        { status: 429 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      currentPin?: string;
      newPin?: string;
    };

    const currentPin =
      typeof body.currentPin === "string" ? body.currentPin.trim() : "";
    const newPin = typeof body.newPin === "string" ? body.newPin.trim() : "";

    if (!isValidPinFormat(currentPin) || !isValidPinFormat(newPin)) {
      return NextResponse.json(
        { error: "Τόσο ο παλιός όσο και ο νέος κωδικός πρέπει να έχουν 4 ψηφία." },
        { status: 400 }
      );
    }

    if (auth.schemaReady && auth.profile) {
      if (!verifyPin(currentPin, auth.profile.pin_hash)) {
        recordFailedLogin(rateKey);
        return NextResponse.json(
          { error: "Ο τρέχων κωδικός PIN είναι λάθος." },
          { status: 401 }
        );
      }

      clearFailedLogins(rateKey);
      const nextHash = hashPin(newPin);
      const nowIso = new Date().toISOString();
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ pin_hash: nextHash, updated_at: nowIso })
        .eq("id", auth.profile.id);

      if (updateError) {
        return NextResponse.json(
          { error: "Αποτυχία ενημέρωσης του κωδικού PIN." },
          { status: 500 }
        );
      }

      if (auth.profile.is_owner) {
        await supabase
          .from("app_settings")
          .update({ pin_hash: nextHash, updated_at: nowIso })
          .eq("id", 1);
      }

      return NextResponse.json({ ok: true });
    }

    // Legacy fallback
    const { data, error } = await supabase
      .from("app_settings")
      .select("pin_hash")
      .eq("id", 1)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { error: "Δεν βρέθηκε αποθηκευμένος κωδικός PIN." },
        { status: 404 }
      );
    }

    if (!verifyPin(currentPin, data.pin_hash)) {
      recordFailedLogin(rateKey);
      return NextResponse.json(
        { error: "Ο τρέχων κωδικός PIN είναι λάθος." },
        { status: 401 }
      );
    }

    clearFailedLogins(rateKey);
    const nextHash = hashPin(newPin);
    const { error: updateError } = await supabase
      .from("app_settings")
      .update({ pin_hash: nextHash, updated_at: new Date().toISOString() })
      .eq("id", 1);

    if (updateError) {
      return NextResponse.json(
        { error: "Αποτυχία ενημέρωσης του κωδικού PIN." },
        { status: 500 }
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
