import { NextResponse } from "next/server";
import {
  createSessionToken,
  getSessionCookieOptions,
  hashPin,
  isValidPinFormat,
} from "@/lib/auth";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η σύνδεση με τη βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { pin?: string };
    const pin = typeof body.pin === "string" ? body.pin.trim() : "";

    if (!isValidPinFormat(pin)) {
      return NextResponse.json(
        { error: "Ο κωδικός PIN πρέπει να αποτελείται από 4 ψηφία." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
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

    const pinHash = hashPin(pin);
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
