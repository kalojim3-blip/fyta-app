import { NextResponse } from "next/server";
import { DEFAULT_SPECIES_CANDIDATES } from "@/lib/analysis-defaults";
import { analyzePlantPhotoWithGemini } from "@/lib/gemini";
import { detectSupportedPlantImageMime } from "@/lib/plants-server";
import { resolveAuthenticatedProfile } from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { attachWikipediaPreviews } from "@/lib/wikipedia";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const auth = await resolveAuthenticatedProfile(supabase);

    if (!auth.authenticated) {
      return NextResponse.json({ error: "Απαιτείται είσοδος με PIN." }, { status: 401 });
    }

    const speciesCandidates = await attachWikipediaPreviews(DEFAULT_SPECIES_CANDIDATES);
    return NextResponse.json({ speciesCandidates });
  } catch {
    return NextResponse.json({ speciesCandidates: DEFAULT_SPECIES_CANDIDATES });
  }
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const auth = await resolveAuthenticatedProfile(supabase);

    if (!auth.authenticated) {
      return NextResponse.json({ error: "Απαιτείται είσοδος με PIN." }, { status: 401 });
    }

    const formData = await req.formData();
    const photo = formData.get("photo");

    if (!(photo instanceof File) || photo.size === 0) {
      return NextResponse.json(
        { error: "Επιλέξτε μια φωτογραφία για αναγνώριση." },
        { status: 400 }
      );
    }

    if (photo.size > 6 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Η φωτογραφία είναι πολύ μεγάλη (μέγιστο 6 MB)." },
        { status: 400 }
      );
    }

    const arrayBuffer = await photo.arrayBuffer();
    const resolvedMime = detectSupportedPlantImageMime(
      new Uint8Array(arrayBuffer),
      photo.type
    );
    if (!resolvedMime) {
      return NextResponse.json(
        { error: "Η φωτογραφία πρέπει να είναι σε μορφή JPG, PNG ή WebP." },
        { status: 400 }
      );
    }

    const analysis = await analyzePlantPhotoWithGemini(
      Buffer.from(arrayBuffer),
      resolvedMime
    );
    const [primaryWithPreviews, secondaryWithPreviews] = await Promise.all([
      attachWikipediaPreviews(analysis.speciesCandidates),
      analysis.secondarySpeciesCandidates?.length
        ? attachWikipediaPreviews(analysis.secondarySpeciesCandidates)
        : Promise.resolve(analysis.secondarySpeciesCandidates ?? []),
    ]);
    analysis.speciesCandidates = primaryWithPreviews;
    analysis.secondarySpeciesCandidates = secondaryWithPreviews;

    return NextResponse.json({ analysis });
  } catch {
    return NextResponse.json(
      { error: "Δεν ήταν δυνατή η ανάλυση της φωτογραφίας." },
      { status: 500 }
    );
  }
}
