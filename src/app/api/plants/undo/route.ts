import { NextResponse } from "next/server";
import { hydratePlant } from "@/lib/plants-server";
import { resolveAuthenticatedProfile } from "@/lib/profiles-server";
import { validateUndoSnapshots } from "@/lib/rooms";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { PlantRow, PlantWithMeta } from "@/lib/types";

export async function POST(req: Request) {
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

  const body = (await req.json().catch(() => ({}))) as {
    snapshots?: unknown;
  };

  const validated = validateUndoSnapshots(body.snapshots);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const nowIso = new Date().toISOString();
  const restoredPlants: PlantWithMeta[] = [];

  for (const snap of validated.snapshots) {
    let fetchQuery = supabase
      .from("plants")
      .select("*")
      .eq("id", snap.plantId);

    if (auth.schemaReady && auth.profile) {
      fetchQuery = fetchQuery.eq("profile_id", auth.profile.id);
    }

    const { data: existingPlant, error: fetchError } = await fetchQuery.maybeSingle();
    if (fetchError || !existingPlant) {
      continue;
    }

    const plant = existingPlant as PlantRow;

    if (snap.logId) {
      await supabase
        .from("watering_logs")
        .delete()
        .eq("id", snap.logId)
        .eq("plant_id", plant.id);
    }

    let updateQuery = supabase
      .from("plants")
      .update({
        last_watered_at: snap.previousLastWateredAt,
        next_check_date: snap.previousNextCheckDate,
        interval_adjustment_days: snap.previousIntervalAdjustmentDays,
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
      continue;
    }

    const hydrated = await hydratePlant(supabase, updatedPlant as PlantRow);
    restoredPlants.push(hydrated);
  }

  if (restoredPlants.length === 0) {
    return NextResponse.json(
      { error: "Δεν βρέθηκε ενέργεια για αναίρεση." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    plants: restoredPlants,
    count: restoredPlants.length,
    message:
      restoredPlants.length === 1
        ? "Η ενέργεια αναιρέθηκε!"
        : `Αναιρέθηκε το πότισμα για ${restoredPlants.length} φυτά!`,
  });
}
