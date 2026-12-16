import { NextResponse } from "next/server";
import {
  checkLoginRateLimit,
  clearFailedLogins,
  createSessionToken,
  getSessionCookieOptions,
  isValidPinFormat,
  recordFailedLogin,
  verifyPin,
} from "@/lib/auth";
import { loadProfilesState } from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";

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
      profileId?: string;
    };
    const pin = typeof body.pin === "string" ? body.pin.trim() : "";
    const profileId =
      typeof body.profileId === "string" ? body.profileId.trim() : "";

    const baseIp = req.headers.get("x-forwarded-for") || "local-user";
    const rateKey = `${baseIp}:${profileId || "default"}`;
    const rate = checkLoginRateLimit(rateKey);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Πολλές λανθασμένες προσπάθειες. Δοκιμάστε ξανά σε ${rate.retryAfterSeconds} δευτερόλεπτα.`,
        },
        { status: 429 }
      );
    }

    if (!isValidPinFormat(pin)) {
      return NextResponse.json(
        { error: "Πληκτρολογήστε έναν κωδικό PIN 4 ψηφίων." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const state = await loadProfilesState(supabase);

    if (state.schemaReady) {
      if (state.profiles.length === 0) {
        return NextResponse.json(
          { error: "Δεν έχει οριστεί ακόμη κωδικός PIN." },
          { status: 404 }
        );
      }

      const target = profileId
        ? state.profiles.find((p) => p.id === profileId)
        : state.profiles.find((p) => p.is_owner) ?? state.profiles[0];

      if (!target) {
        return NextResponse.json(
          { error: "Το επιλεγμένο προφίλ δεν βρέθηκε." },
          { status: 404 }
        );
      }

      if (!verifyPin(pin, target.pin_hash)) {
        recordFailedLogin(rateKey);
        return NextResponse.json(
          { error: "Λάθος κωδικός PIN. Δοκιμάστε ξανά." },
          { status: 401 }
        );
      }

      clearFailedLogins(rateKey);
      const token = createSessionToken(undefined, target.id);
      const res = NextResponse.json({ ok: true, profileId: target.id });
      res.cookies.set({ ...getSessionCookieOptions(), value: token });
      return res;
    }

    // Legacy fallback
    const { data, error } = await supabase
      .from("app_settings")
      .select("pin_hash")
      .eq("id", 1)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { error: "Δεν έχει οριστεί ακόμη κωδικός PIN." },
        { status: 404 }
      );
    }

    if (!verifyPin(pin, data.pin_hash)) {
      recordFailedLogin(rateKey);
      return NextResponse.json(
        { error: "Λάθος κωδικός PIN. Δοκιμάστε ξανά." },
        { status: 401 }
      );
    }

    clearFailedLogins(rateKey);
    const token = createSessionToken();
    const res = NextResponse.json({ ok: true });
    res.cookies.set({ ...getSessionCookieOptions(), value: token });
    return res;
  } catch {
    return NextResponse.json(
      { error: "Προέκυψε σφάλμα κατά την είσοδο." },
      { status: 500 }
    );
  }
}
