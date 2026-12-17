import { NextResponse } from "next/server";
import { evaluatePlantCareWithGemini } from "@/lib/gemini";
import { resolveAuthenticatedProfile } from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { PlantLocation, PotMaterial, PotSize } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const VALID_POT_SIZES = new Set<PotSize>(["xs", "sm", "md", "lg", "xl"]);
const VALID_MATERIALS = new Set<PotMaterial>(["plastic", "terracotta", "ceramic"]);
const VALID_LOCATIONS = new Set<PlantLocation>(["indoor", "balcony"]);

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

  const supabase = getSupabaseAdmin();
  const auth = await resolveAuthenticatedProfile(supabase);

  if (!auth.authenticated) {
    return NextResponse.json({ error: "Απαιτείται είσοδος με PIN." }, { status: 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 80) {
      return NextResponse.json(
        { error: "Απαιτείται το όνομα ή το είδος του φυτού." },
        { status: 400 }
      );
    }

    const potSize = typeof body.potSize === "string" ? body.potSize : "";
    if (!VALID_POT_SIZES.has(potSize as PotSize)) {
      return NextResponse.json(
        { error: "Επιλέξτε έγκυρο μέγεθος γλάστρας." },
        { status: 400 }
      );
    }

    const potMaterial = typeof body.potMaterial === "string" ? body.potMaterial : "";
    if (!VALID_MATERIALS.has(potMaterial as PotMaterial)) {
      return NextResponse.json(
        { error: "Επιλέξτε έγκυρο υλικό γλάστρας." },
        { status: 400 }
      );
    }

    const location = typeof body.location === "string" ? body.location : "";
    if (!VALID_LOCATIONS.has(location as PlantLocation)) {
      return NextResponse.json(
        { error: "Επιλέξτε έγκυρη θέση φυτού." },
        { status: 400 }
      );
    }

    if (typeof body.hasDrainage !== "boolean") {
      return NextResponse.json(
        { error: "Επιλέξτε αν η γλάστρα έχει τρύπες αποστράγγισης." },
        { status: 400 }
      );
    }

    const scientificName =
      typeof body.scientificName === "string" ? body.scientificName.trim() : undefined;
    const companionName =
      typeof body.companionName === "string"
        ? body.companionName.trim().slice(0, 80) || undefined
        : undefined;
    const companionScientificName =
      typeof body.companionScientificName === "string"
        ? body.companionScientificName.trim().slice(0, 100) || undefined
        : undefined;
    const notes = typeof body.notes === "string" ? body.notes.trim() : undefined;

    const result = await evaluatePlantCareWithGemini({
      name,
      scientificName,
      companionName,
      companionScientificName,
      potSize: potSize as PotSize,
      potMaterial: potMaterial as PotMaterial,
      hasDrainage: body.hasDrainage,
      location: location as PlantLocation,
      notes,
    });

    return NextResponse.json({
      careProfile: result.careProfile,
      source: result.source,
      model: result.model,
      notice: result.notice ?? null,
    });
  } catch {
    return NextResponse.json(
      { error: "Δεν ήταν δυνατή η αξιολόγηση φροντίδας." },
      { status: 500 }
    );
  }
}
