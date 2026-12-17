import { NextResponse } from "next/server";
import { addDaysToDateString, getAthensToday } from "@/lib/dates";
import {
  deletePlantPhoto,
  hydratePlant,
  isMissingRoomColumnError,
  parseRequestPlantInput,
  uploadPlantPhoto,
} from "@/lib/plants-server";
import { resolveAuthenticatedProfile } from "@/lib/profiles-server";
import { normalizePlantRoom } from "@/lib/rooms";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { PlantRow } from "@/lib/types";
import {
  calculateWateringPlan,
  detectSpeciesProfile,
  didCareProfileWateringChange,
} from "@/lib/watering";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: Request, context: RouteContext) {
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
    let query = supabase.from("plants").select("*").eq("id", id);
    if (auth.schemaReady && auth.profile) {
      query = query.eq("profile_id", auth.profile.id);
    }

    const { data, error } = await query.maybeSingle();

    if (error || !data) {
      return NextResponse.json({ error: "Το φυτό δεν βρέθηκε." }, { status: 404 });
    }

    const hydrated = await hydratePlant(supabase, data as PlantRow);
    return NextResponse.json({ plant: hydrated });
  } catch {
    return NextResponse.json(
      { error: "Προσωρινό πρόβλημα σύνδεσης. Δοκιμάστε ξανά σε λίγο." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request, context: RouteContext) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

  const supabase = getSupabaseAdmin();
  let newUploadedPath: string | null = null;

  try {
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
    const parsed = await parseRequestPlantInput(req);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const payload = parsed.data;

    let finalPhotoPath = existing.photo_path;
    if (payload.photoFile) {
      newUploadedPath = await uploadPlantPhoto(supabase, payload.photoFile);
      finalPhotoPath = newUploadedPath;
    } else if (payload.removePhoto) {
      finalPhotoPath = null;
    }

    const finalCareProfile = payload.hasCareProfileField
      ? payload.care_profile
      : (existing.care_profile ?? null);

    const careProfileChanged = payload.hasCareProfileField
      ? didCareProfileWateringChange(existing.care_profile, finalCareProfile)
      : false;
    const inferredSpeciesChanged =
      !finalCareProfile &&
      detectSpeciesProfile(existing.name) !== detectSpeciesProfile(payload.name);

    const potOrLocationChanged =
      existing.pot_size !== payload.pot_size ||
      existing.pot_material !== payload.pot_material ||
      existing.has_drainage !== payload.has_drainage ||
      existing.location !== payload.location ||
      careProfileChanged ||
      inferredSpeciesChanged;

    const nextAdjustment = potOrLocationChanged ? 0 : existing.interval_adjustment_days;

    let nextCheckDate = existing.next_check_date;
    if (payload.checkToday) {
      nextCheckDate = getAthensToday();
    } else if (potOrLocationChanged) {
      const today = getAthensToday();
      if (!existing.last_watered_at && existing.next_check_date <= today) {
        nextCheckDate = existing.next_check_date;
      } else {
        const updatedPlan = calculateWateringPlan({
          name: payload.name,
          potSize: payload.pot_size,
          hasDrainage: payload.has_drainage,
          potMaterial: payload.pot_material,
          location: payload.location,
          careProfile: finalCareProfile,
          intervalAdjustmentDays: nextAdjustment,
        });
        const baseDate = existing.last_watered_at
          ? getAthensToday(new Date(existing.last_watered_at))
          : today;
        const candidate = addDaysToDateString(baseDate, updatedPlan.frequencyDays);
        nextCheckDate = candidate < today ? today : candidate;
      }
    }

    const finalRoom = payload.hasRoomField
      ? payload.room
      : normalizePlantRoom(existing.room);

    const updateFields: Record<string, unknown> = {
      name: payload.name,
      notes: payload.notes,
      photo_path: finalPhotoPath,
      pot_size: payload.pot_size,
      has_drainage: payload.has_drainage,
      pot_material: payload.pot_material,
      location: payload.location,
      room: finalRoom,
      care_profile: finalCareProfile,
      interval_adjustment_days: nextAdjustment,
      next_check_date: nextCheckDate,
      updated_at: new Date().toISOString(),
    };

    let updateQuery = supabase
      .from("plants")
      .update(updateFields)
      .eq("id", id);

    if (auth.schemaReady && auth.profile) {
      updateQuery = updateQuery.eq("profile_id", auth.profile.id);
    }

    let { data: updatedData, error: updateError } = await updateQuery
      .select("*")
      .single();

    if (updateError && isMissingRoomColumnError(updateError)) {
      const fallbackFields = { ...updateFields };
      delete fallbackFields.room;
      let retryQuery = supabase
        .from("plants")
        .update(fallbackFields)
        .eq("id", id);
      if (auth.schemaReady && auth.profile) {
        retryQuery = retryQuery.eq("profile_id", auth.profile.id);
      }
      const retry = await retryQuery.select("*").single();
      updatedData = retry.data;
      updateError = retry.error;
    }

    if (updateError || !updatedData) {
      await deletePlantPhoto(supabase, newUploadedPath);
      return NextResponse.json(
        { error: "Αποτυχία ενημέρωσης του φυτού." },
        { status: 500 }
      );
    }

    // Διαγραφή παλιάς φωτογραφίας αν αντικαταστάθηκε ή αφαιρέθηκε
    if (existing.photo_path && existing.photo_path !== finalPhotoPath) {
      await deletePlantPhoto(supabase, existing.photo_path);
    }

    const hydrated = await hydratePlant(supabase, updatedData as PlantRow);
    return NextResponse.json({ plant: hydrated });
  } catch (err) {
    await deletePlantPhoto(supabase, newUploadedPath);
    console.error("Failed to update plant:", err);
    return NextResponse.json(
      { error: "Προέκυψε σφάλμα κατά την αποθήκευση αλλαγών." },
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
    let fetchQuery = supabase.from("plants").select("id, photo_path").eq("id", id);
    if (auth.schemaReady && auth.profile) {
      fetchQuery = fetchQuery.eq("profile_id", auth.profile.id);
    }

    const { data: existingData, error: fetchError } = await fetchQuery.maybeSingle();

    if (fetchError || !existingData) {
      return NextResponse.json({ error: "Το φυτό δεν βρέθηκε." }, { status: 404 });
    }

    let deleteQuery = supabase.from("plants").delete().eq("id", id);
    if (auth.schemaReady && auth.profile) {
      deleteQuery = deleteQuery.eq("profile_id", auth.profile.id);
    }

    const { error: deleteError } = await deleteQuery;
    if (deleteError) {
      return NextResponse.json(
        { error: "Δεν ήταν δυνατή η διαγραφή του φυτού." },
        { status: 500 }
      );
    }

    await deletePlantPhoto(supabase, existingData.photo_path);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Προσωρινό πρόβλημα σύνδεσης. Δοκιμάστε ξανά σε λίγο." },
      { status: 500 }
    );
  }
}
