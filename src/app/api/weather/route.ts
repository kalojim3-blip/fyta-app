import { NextRequest, NextResponse } from "next/server";
import { resolveAuthenticatedProfile } from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import {
  DEFAULT_WEATHER_CITY,
  isValidWeatherCityInput,
  resolveWeatherCity,
} from "@/lib/types";
import { getWeatherAlertForCity } from "@/lib/weather";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η βάση δεδομένων δεν έχει ρυθμιστεί." },
      { status: 503 }
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const auth = await resolveAuthenticatedProfile(supabase, {
      includeAllProfiles: false,
    });

    if (!auth.authenticated) {
      return NextResponse.json(
        { error: "Απαιτείται είσοδος με PIN." },
        { status: 401 }
      );
    }

    const cityParam = req.nextUrl.searchParams.get("city");
    const city =
      cityParam && isValidWeatherCityInput(cityParam)
        ? resolveWeatherCity(cityParam)
        : resolveWeatherCity(auth.profile?.weather_city ?? DEFAULT_WEATHER_CITY);

    const result = await getWeatherAlertForCity(city);

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "private, max-age=1800",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Προσωρινό πρόβλημα σύνδεσης. Δοκιμάστε ξανά σε λίγο." },
      { status: 500 }
    );
  }
}
