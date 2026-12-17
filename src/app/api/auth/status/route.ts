import { NextResponse } from "next/server";
import { getSessionInfo, isAuthenticated } from "@/lib/auth";
import {
  getVapidPublicKey,
  isPushNotificationsConfigured,
} from "@/lib/notifications";
import { loadHydratedPlantsForProfile } from "@/lib/plants-server";
import {
  loadProfilesState,
  toLoginOption,
  toPublicProfile,
} from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { MAX_PROFILES } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const pushConfigured = isPushNotificationsConfigured();
  const vapidPublicKey = getVapidPublicKey();
  const withPlants = new URL(req.url).searchParams.get("withPlants") === "1";

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      configured: false,
      schemaReady: false,
      hasPin: false,
      authenticated: false,
      maxProfiles: MAX_PROFILES,
      pushConfigured,
      vapidPublicKey,
      profiles: [],
      currentProfile: null,
    });
  }

  try {
    const supabase = getSupabaseAdmin();
    const state = await loadProfilesState(supabase);

    if (state.schemaReady) {
      const hasPin = state.profiles.length > 0;
      const session = await getSessionInfo();
      let currentProfile = null;
      if (hasPin && session.authenticated) {
        const matched = session.profileId
          ? state.profiles.find((p) => p.id === session.profileId) ?? null
          : state.profiles.find((p) => p.is_owner) ?? state.profiles[0] ?? null;
        if (matched) {
          currentProfile = toPublicProfile(matched);
        }
      }

      let plants;
      if (withPlants && currentProfile) {
        try {
          plants = await loadHydratedPlantsForProfile(supabase, currentProfile.id);
        } catch {
          plants = undefined;
        }
      }

      return NextResponse.json({
        configured: true,
        schemaReady: true,
        hasPin,
        authenticated: Boolean(currentProfile),
        maxProfiles: MAX_PROFILES,
        pushConfigured,
        vapidPublicKey,
        profiles: state.profiles.map(toLoginOption),
        currentProfile,
        ...(plants !== undefined ? { plants } : {}),
      });
    }

    // Fallback πριν εκτελεστεί η ενημέρωση βάσης για προφίλ
    const { data, error } = await supabase
      .from("app_settings")
      .select("id")
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        {
          configured: true,
          connectionError: true,
          schemaReady: false,
          hasPin: false,
          authenticated: false,
          maxProfiles: MAX_PROFILES,
          pushConfigured,
          vapidPublicKey,
          profiles: [],
          currentProfile: null,
          error: "Προσωρινό πρόβλημα σύνδεσης με τη βάση δεδομένων.",
        },
        { status: 503 }
      );
    }

    const hasPin = Boolean(data);
    const authenticated = hasPin ? await isAuthenticated() : false;

    let plants;
    if (withPlants && authenticated) {
      try {
        plants = await loadHydratedPlantsForProfile(supabase, null);
      } catch {
        plants = undefined;
      }
    }

    return NextResponse.json({
      configured: true,
      schemaReady: false,
      hasPin,
      authenticated,
      maxProfiles: MAX_PROFILES,
      pushConfigured,
      vapidPublicKey,
      profiles: [],
      currentProfile: null,
      ...(plants !== undefined ? { plants } : {}),
    });
  } catch {
    return NextResponse.json(
      {
        configured: true,
        connectionError: true,
        schemaReady: false,
        hasPin: false,
        authenticated: false,
        maxProfiles: MAX_PROFILES,
        pushConfigured,
        vapidPublicKey,
        profiles: [],
        currentProfile: null,
        error: "Προσωρινό πρόβλημα σύνδεσης. Δοκιμάστε ξανά σε λίγο.",
      },
      { status: 503 }
    );
  }
}
