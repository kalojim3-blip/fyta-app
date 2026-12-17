import { NextResponse } from "next/server";
import { addDaysToDateString, getAthensToday } from "@/lib/dates";
import { evaluatePlantCareWithGemini } from "@/lib/gemini";
import { hydratePlant } from "@/lib/plants-server";
import { resolveAuthenticatedProfile } from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { PlantRow } from "@/lib/types";
import { calculateWateringPlan } from "@/lib/watering";

export const runtime = "nodejs";
export const maxDuration = 60;

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_req: Request, context: RouteContext) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

  const supabase = getSupabaseAdmin();
  const auth = await resolveAuthenticatedProfile(supabase, {
    includeAllProfiles: false,
  });

  if (!auth.authenticated) {
    return NextResponse.json({ error: "Απαιτείται είσοδος με PIN." }, { status: 401 });
  }

  const { id } = await context.params;
  let fetchQuery = supabase.from("plants").select("*").eq("id", id);
  if (auth.schemaReady && auth.profile) {
    fetchQuery = fetchQuery.eq("profile_id", auth.profile.id);
  }

  const { data: existingData, error: fetchError } = await fetchQuery.maybeSingle();

  if (fetchError || !existingData) {
    return NextResponse.json({ error: "Το φυτό δεν βρέθηκε." }, { status: 404 });
  }

  const existing = existingData as PlantRow;

  try {
    const result = await evaluatePlantCareWithGemini({
      name: existing.care_profile?.recognizedSpecies || existing.name,
      displayName: existing.name,
      scientificName: existing.care_profile?.scientificName,
      companionName: existing.care_profile?.companionPlant?.name,
      companionScientificName: existing.care_profile?.companionPlant?.scientificName,
      potSize: existing.pot_size,
      potMaterial: existing.pot_material,
      hasDrainage: existing.has_drainage,
      location: existing.location,
      notes: existing.notes,
    });

    if (result.source !== "gemini") {
      return NextResponse.json(
        {
          error:
            "Η έξυπνη αξιολόγηση δεν απάντησε προσωρινά — δοκιμάστε ξανά σε λίγο.",
        },
        { status: 503 }
      );
    }

    const mergedCareProfile = existing.care_profile?.lastDiagnosis
      ? { ...result.careProfile, lastDiagnosis: existing.care_profile.lastDiagnosis }
      : result.careProfile;

    const updatedPlan = calculateWateringPlan({
      name: existing.name,
      potSize: existing.pot_size,
      hasDrainage: existing.has_drainage,
      potMaterial: existing.pot_material,
      location: existing.location,
      careProfile: mergedCareProfile,
      intervalAdjustmentDays: 0,
    });

    const today = getAthensToday();
    const baseDate = existing.last_watered_at
      ? getAthensToday(new Date(existing.last_watered_at))
      : today;
    const candidate = addDaysToDateString(baseDate, updatedPlan.frequencyDays);
    const nextCheckDate = candidate < today ? today : candidate;

    let updateQuery = supabase
      .from("plants")
      .update({
        care_profile: mergedCareProfile,
        interval_adjustment_days: 0,
        next_check_date: nextCheckDate,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (auth.schemaReady && auth.profile) {
      updateQuery = updateQuery.eq("profile_id", auth.profile.id);
    }

    const { data: updatedData, error: updateError } = await updateQuery
      .select("*")
      .single();

    if (updateError || !updatedData) {
      return NextResponse.json(
        { error: "Αποτυχία ενημέρωσης φροντίδας του φυτού." },
        { status: 500 }
      );
    }

    const hydrated = await hydratePlant(supabase, updatedData as PlantRow);
    return NextResponse.json({
      plant: hydrated,
      model: result.model,
      message: "Η φροντίδα επανυπολογίστηκε με επιτυχία!",
    });
  } catch {
    return NextResponse.json(
      { error: "Προέκυψε σφάλμα κατά τον επανυπολογισμό φροντίδας." },
      { status: 500 }
    );
  }
}
