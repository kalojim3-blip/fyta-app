import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      configured: false,
      hasPin: false,
      authenticated: false,
    });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("app_settings")
      .select("id")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        {
          configured: false,
          hasPin: false,
          authenticated: false,
          error: "Η βάση δεδομένων δεν έχει αρχικοποιηθεί ακόμη.",
        },
        { status: 200 }
      );
    }

    const hasPin = Boolean(data);
    const authenticated = hasPin ? await isAuthenticated() : false;

    return NextResponse.json({
      configured: true,
      hasPin,
      authenticated,
    });
  } catch {
    return NextResponse.json({
      configured: false,
      hasPin: false,
      authenticated: false,
    });
  }
}
