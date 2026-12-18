import { NextResponse } from "next/server";
import { formatGreekDate } from "@/lib/dates";
import { MAX_SYMPTOM_TEXT_LENGTH } from "@/lib/diagnosis";
import { diagnosePlantPhotoWithGemini } from "@/lib/gemini";
import { detectSupportedPlantImageMime, hydratePlant } from "@/lib/plants-server";
import { resolveAuthenticatedProfile } from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { PlantRow, WateringLogRow } from "@/lib/types";
import {
  calculateWateringPlan,
  mergeDiagnosisIntoCareProfile,
} from "@/lib/watering";

export const runtime = "nodejs";
export const maxDuration = 60;

type RouteContext = { params: Promise<{ id: string }> };

function formatRecentWateringsSummary(logs: WateringLogRow[]): string | null {
  if (logs.length === 0) return null;
  const items = logs.slice(0, 5).map((log) => {
    const dateText = formatGreekDate(log.watered_at);
    const kind = log.action === "manual_watered" ? "εκτός προγράμματος" : "κανονικό";
    return `${dateText} (${kind})`;
  });
  return items.join(", ");
}

export async function POST(req: Request, context: RouteContext) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

  try {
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

    const formData = await req.formData();
    const photo = formData.get("photo");
    const rawSymptom = formData.get("symptom");
    const userSymptom =
      typeof rawSymptom === "string"
        ? rawSymptom.replace(/\s+/g, " ").trim().slice(0, MAX_SYMPTOM_TEXT_LENGTH) || null
        : null;

    if (!(photo instanceof File) || photo.size === 0) {
      return NextResponse.json(
        { error: "Βγάλτε ή επιλέξτε μια φωτογραφία του φυτού για έλεγχο." },
        { status: 400 }
      );
    }

    if (photo.size > 6 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Η φωτογραφία είναι πολύ μεγάλη (μέγιστο 6 MB)." },
        { status: 400 }
      );
    }

    const imageBuffer = Buffer.from(await photo.arrayBuffer());
    const resolvedMime = detectSupportedPlantImageMime(
      new Uint8Array(imageBuffer),
      photo.type
    );
    if (!resolvedMime) {
      return NextResponse.json(
        { error: "Η φωτογραφία πρέπει να είναι σε μορφή JPG, PNG ή WebP." },
        { status: 400 }
      );
    }

    const { data: logsData } = await supabase
      .from("watering_logs")
      .select("id, plant_id, action, amount_ml, watered_at, notes")
      .eq("plant_id", existing.id)
      .in("action", ["watered", "manual_watered"])
      .order("watered_at", { ascending: false })
      .limit(5);

    const recentLogs = (logsData ?? []) as WateringLogRow[];
    const plan = calculateWateringPlan({
      name: existing.name,
      potSize: existing.pot_size,
      hasDrainage: existing.has_drainage,
      potMaterial: existing.pot_material,
      location: existing.location,
      careProfile: existing.care_profile,
      intervalAdjustmentDays: existing.interval_adjustment_days,
    });

    const result = await diagnosePlantPhotoWithGemini(imageBuffer, resolvedMime, {
      name: existing.name,
      recognizedSpecies: existing.care_profile?.recognizedSpecies,
      scientificName: existing.care_profile?.scientificName,
      companionSpecies: existing.care_profile?.companionPlant?.name,
      companionScientificName: existing.care_profile?.companionPlant?.scientificName,
      potSize: existing.pot_size,
      potMaterial: existing.pot_material,
      hasDrainage: existing.has_drainage,
      location: existing.location,
      room: existing.room,
      seasonLabel: plan.seasonLabel,
      frequencyDays: plan.frequencyDays,
      waterDisplay: plan.waterDisplay,
      lastWateredLabel: existing.last_watered_at
        ? formatGreekDate(existing.last_watered_at)
        : null,
      recentWateringsSummary: formatRecentWateringsSummary(recentLogs),
      notes: existing.notes,
      userSymptom,
    });

    if (result.source !== "gemini") {
      return NextResponse.json(
        {
          error:
            "Ο Γιατρός Φυτών δεν απάντησε προσωρινά — δοκιμάστε ξανά σε λίγο.",
        },
        { status: 503 }
      );
    }

    if (!result.diagnosis.plantVisible) {
      return NextResponse.json({
        diagnosis: result.diagnosis,
        plant: null,
        saved: false,
        message:
          "Δεν φάνηκε καθαρά το φυτό — δοκιμάστε μια πιο καθαρή κοντινή φωτογραφία.",
      });
    }

    let latestPlantQuery = supabase.from("plants").select("*").eq("id", id);
    if (auth.schemaReady && auth.profile) {
      latestPlantQuery = latestPlantQuery.eq("profile_id", auth.profile.id);
    }
    const { data: latestPlantData } = await latestPlantQuery.maybeSingle();
    const currentPlant = (latestPlantData as PlantRow | null) ?? existing;

    const updatedCareProfile = mergeDiagnosisIntoCareProfile(
      currentPlant.care_profile,
      currentPlant.name,
      result.diagnosis
    );

    let updateQuery = supabase
      .from("plants")
      .update({
        care_profile: updatedCareProfile,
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
        { error: "Αποτυχία αποθήκευσης της διάγνωσης." },
        { status: 500 }
      );
    }

    const hydrated = await hydratePlant(supabase, updatedData as PlantRow);
    return NextResponse.json({
      diagnosis: result.diagnosis,
      plant: hydrated,
      saved: true,
      message: "Η διάγνωση ολοκληρώθηκε!",
    });
  } catch {
    return NextResponse.json(
      { error: "Δεν ήταν δυνατός ο έλεγχος του φυτού. Δοκιμάστε ξανά." },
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
    const cleanedCareProfile = mergeDiagnosisIntoCareProfile(
      existing.care_profile,
      existing.name,
      null
    );

    let updateQuery = supabase
      .from("plants")
      .update({
        care_profile: cleanedCareProfile,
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
        { error: "Αποτυχία κλεισίματος της διάγνωσης." },
        { status: 500 }
      );
    }

    const hydrated = await hydratePlant(supabase, updatedData as PlantRow);
    return NextResponse.json({
      plant: hydrated,
      message: "Η διάγνωση έκλεισε — χαιρόμαστε που το φυτό σας είναι καλύτερα!",
    });
  } catch {
    return NextResponse.json(
      { error: "Προσωρινό πρόβλημα σύνδεσης. Δοκιμάστε ξανά σε λίγο." },
      { status: 500 }
    );
  }
}
