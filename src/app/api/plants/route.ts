import { NextResponse } from "next/server";
import {
  computeInitialCheckDate,
  deletePlantPhoto,
  hydratePlant,
  isMissingRoomColumnError,
  loadHydratedPlantsForProfile,
  parseRequestPlantInput,
  uploadPlantPhoto,
} from "@/lib/plants-server";
import { resolveAuthenticatedProfile } from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { PlantRow } from "@/lib/types";

export async function GET() {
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

  try {
    const profileId = auth.schemaReady && auth.profile ? auth.profile.id : null;
    const hydrated = await loadHydratedPlantsForProfile(supabase, profileId);
    return NextResponse.json({ plants: hydrated });
  } catch {
    return NextResponse.json(
      { error: "Προέκυψε σφάλμα κατά τη φόρτωση των φυτών." },
      { status: 500 }
    );
  }
}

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

  let uploadedPhotoPath: string | null = null;

  try {
    const parsed = await parseRequestPlantInput(req);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const payload = parsed.data;

    if (payload.photoFile) {
      uploadedPhotoPath = await uploadPlantPhoto(supabase, payload.photoFile);
    }

    const nextCheckDate = computeInitialCheckDate(payload, 0);

    const insertRow: Record<string, unknown> = {
      name: payload.name,
      notes: payload.notes,
      photo_path: uploadedPhotoPath,
      pot_size: payload.pot_size,
      has_drainage: payload.has_drainage,
      pot_material: payload.pot_material,
      location: payload.location,
      room: payload.room,
      care_profile: payload.care_profile,
      interval_adjustment_days: 0,
      next_check_date: nextCheckDate,
    };

    if (auth.schemaReady && auth.profile) {
      insertRow.profile_id = auth.profile.id;
    }

    let { data: inserted, error: insertError } = await supabase
      .from("plants")
      .insert(insertRow)
      .select("*")
      .single();

    if (insertError && isMissingRoomColumnError(insertError)) {
      const fallbackRow = { ...insertRow };
      delete fallbackRow.room;
      const retry = await supabase
        .from("plants")
        .insert(fallbackRow)
        .select("*")
        .single();
      inserted = retry.data;
      insertError = retry.error;
    }

    if (insertError || !inserted) {
      await deletePlantPhoto(supabase, uploadedPhotoPath);
      return NextResponse.json(
        { error: "Δεν ήταν δυνατή η αποθήκευση του φυτού." },
        { status: 500 }
      );
    }

    const hydrated = await hydratePlant(supabase, inserted as PlantRow, []);
    return NextResponse.json({ plant: hydrated }, { status: 201 });
  } catch (err) {
    await deletePlantPhoto(supabase, uploadedPhotoPath);
    const message =
      err instanceof Error ? err.message : "Προέκυψε σφάλμα κατά την προσθήκη φυτού.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
