import { NextResponse } from "next/server";
import { addDaysToDateString, getAthensToday } from "@/lib/dates";
import { hydratePlant } from "@/lib/plants-server";
import { resolveAuthenticatedProfile } from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { PlantRow } from "@/lib/types";
import {
  calculateSnoozeDays,
  calculateWateringPlan,
  clampIntervalAdjustment,
} from "@/lib/watering";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_req: Request, context: RouteContext) {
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

    const plant = existingData as PlantRow;
    const plan = calculateWateringPlan({
      name: plant.name,
      potSize: plant.pot_size,
      hasDrainage: plant.has_drainage,
      potMaterial: plant.pot_material,
      location: plant.location,
      careProfile: plant.care_profile,
      intervalAdjustmentDays: plant.interval_adjustment_days,
    });

    const previousLastWateredAt = plant.last_watered_at;
    const previousNextCheckDate = plant.next_check_date;
    const previousIntervalAdjustmentDays = plant.interval_adjustment_days;

    const snoozeDays = calculateSnoozeDays(plan.frequencyDays);
    const nextAdjustment = clampIntervalAdjustment(plant.interval_adjustment_days + 1);
    const today = getAthensToday();
    const nextCheckDate = addDaysToDateString(today, snoozeDays);
    const nowIso = new Date().toISOString();

    const { data: insertedLog, error: logError } = await supabase
      .from("watering_logs")
      .insert({
        plant_id: plant.id,
        action: "still_moist",
        amount_ml: null,
        watered_at: nowIso,
      })
      .select("id")
      .single();

    if (logError) {
      return NextResponse.json(
        { error: "Αποτυχία καταγραφής ελέγχου υγρασίας." },
        { status: 500 }
      );
    }

    let updateQuery = supabase
      .from("plants")
      .update({
        interval_adjustment_days: nextAdjustment,
        next_check_date: nextCheckDate,
        updated_at: nowIso,
      })
      .eq("id", plant.id);

    if (auth.schemaReady && auth.profile) {
      updateQuery = updateQuery.eq("profile_id", auth.profile.id);
    }

    const { data: updatedPlant, error: updateError } = await updateQuery
      .select("*")
      .single();

    if (updateError || !updatedPlant) {
      if (insertedLog?.id) {
        await supabase
          .from("watering_logs")
          .delete()
          .eq("id", insertedLog.id)
          .eq("plant_id", plant.id);
      }
      return NextResponse.json(
        { error: "Αποτυχία μετάθεσης του ελέγχου." },
        { status: 500 }
      );
    }

    const hydrated = await hydratePlant(supabase, updatedPlant as PlantRow);
    const daysWord = snoozeDays === 1 ? "ημέρα" : "ημέρες";
    return NextResponse.json({
      plant: hydrated,
      undoSnapshot: {
        plantId: plant.id,
        logId: insertedLog?.id ?? null,
        previousLastWateredAt,
        previousNextCheckDate,
        previousIntervalAdjustmentDays,
      },
      message: `Ο έλεγχος μετατέθηκε για σε ${snoozeDays} ${daysWord} και το διάστημα προσαρμόστηκε.`,
    });
  } catch {
    return NextResponse.json(
      { error: "Προσωρινό πρόβλημα σύνδεσης. Δοκιμάστε ξανά σε λίγο." },
      { status: 500 }
    );
  }
}
