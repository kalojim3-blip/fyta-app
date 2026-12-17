import { NextResponse } from "next/server";
import { addDaysToDateString, getAthensToday } from "@/lib/dates";
import { hydratePlant } from "@/lib/plants-server";
import { resolveAuthenticatedProfile } from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { PlantRow, PlantUndoSnapshot, PlantWithMeta } from "@/lib/types";
import { calculateWateringPlan } from "@/lib/watering";

export async function POST(req: Request) {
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

    const body = (await req.json().catch(() => ({}))) as {
    plantIds?: unknown;
  };

  if (!Array.isArray(body.plantIds)) {
    return NextResponse.json(
      { error: "Επιλέξτε τουλάχιστον ένα φυτό για πότισμα." },
      { status: 400 }
    );
  }

  const uniqueIds = Array.from(
    new Set(
      body.plantIds
        .filter((id): id is string => typeof id === "string")
        .map((id) => id.trim())
        .filter((id) => id.length > 0 && id.length <= 80)
    )
  ).slice(0, 100);

  if (uniqueIds.length === 0) {
    return NextResponse.json(
      { error: "Επιλέξτε τουλάχιστον ένα φυτό για πότισμα." },
      { status: 400 }
    );
  }

  let fetchQuery = supabase.from("plants").select("*").in("id", uniqueIds);
  if (auth.schemaReady && auth.profile) {
    fetchQuery = fetchQuery.eq("profile_id", auth.profile.id);
  }

  const { data: plantsData, error: fetchError } = await fetchQuery;
  if (fetchError) {
    return NextResponse.json(
      { error: "Αδυναμία φόρτωσης φυτών για μαζικό πότισμα." },
      { status: 500 }
    );
  }

  const plants = (plantsData ?? []) as PlantRow[];
  if (plants.length === 0) {
    return NextResponse.json(
      { error: "Δεν βρέθηκαν φυτά για πότισμα." },
      { status: 404 }
    );
  }

  const nowIso = new Date().toISOString();
  const today = getAthensToday();
  const hydratedPlants: PlantWithMeta[] = [];
  const undoSnapshots: PlantUndoSnapshot[] = [];

  for (const plant of plants) {
    const plan = calculateWateringPlan({
      name: plant.name,
      potSize: plant.pot_size,
      hasDrainage: plant.has_drainage,
      potMaterial: plant.pot_material,
      location: plant.location,
      careProfile: plant.care_profile,
      intervalAdjustmentDays: plant.interval_adjustment_days,
    });

    const amountMl = plan.amountMl;
    const nextCheckDate = addDaysToDateString(today, plan.frequencyDays);
    const previousLastWateredAt = plant.last_watered_at;
    const previousNextCheckDate = plant.next_check_date;
    const previousIntervalAdjustmentDays = plant.interval_adjustment_days;

    const { data: insertedLog, error: logError } = await supabase
      .from("watering_logs")
      .insert({
        plant_id: plant.id,
        action: "watered",
        amount_ml: amountMl,
        watered_at: nowIso,
      })
      .select("id")
      .single();

    if (logError) {
      continue;
    }

    let updateQuery = supabase
      .from("plants")
      .update({
        last_watered_at: nowIso,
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
      continue;
    }

    const hydrated = await hydratePlant(supabase, updatedPlant as PlantRow);
    hydratedPlants.push(hydrated);
    undoSnapshots.push({
      plantId: plant.id,
      logId: insertedLog?.id ?? null,
      previousLastWateredAt,
      previousNextCheckDate,
      previousIntervalAdjustmentDays,
    });
  }

  if (hydratedPlants.length === 0) {
    return NextResponse.json(
      { error: "Αποτυχία καταγραφής μαζικού ποτίσματος." },
      { status: 500 }
    );
  }

  const count = hydratedPlants.length;
    return NextResponse.json({
      plants: hydratedPlants,
      undoSnapshots,
      count,
      message:
        count === 1
          ? "Καταγράφηκε το πότισμα για 1 φυτό!"
          : `Καταγράφηκε πότισμα για ${count} φυτά!`,
    });
  } catch {
    return NextResponse.json(
      { error: "Προσωρινό πρόβλημα σύνδεσης. Δοκιμάστε ξανά σε λίγο." },
      { status: 500 }
    );
  }
}
