import { NextResponse } from "next/server";
import { isValidPlantPhotoPath } from "@/lib/plants-server";
import { resolveAuthenticatedProfile } from "@/lib/profiles-server";
import {
  getSupabaseAdmin,
  isSupabaseConfigured,
  PHOTO_BUCKET,
} from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

function resolveMimeType(photoPath: string): string {
  const lower = photoPath.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

export async function GET(req: Request) {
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

    const { searchParams } = new URL(req.url);
    const photoPath = searchParams.get("p")?.trim() ?? "";

    if (!isValidPlantPhotoPath(photoPath)) {
      return NextResponse.json({ error: "Μη έγκυρη διαδρομή φωτογραφίας." }, { status: 400 });
    }

    let ownershipQuery = supabase
      .from("plants")
      .select("id")
      .eq("photo_path", photoPath)
      .limit(1);

    if (auth.schemaReady && auth.profile) {
      ownershipQuery = ownershipQuery.eq("profile_id", auth.profile.id);
    }

    const { data: ownedPlant, error: ownershipError } =
      await ownershipQuery.maybeSingle();

    if (ownershipError || !ownedPlant) {
      return NextResponse.json({ error: "Η φωτογραφία δεν βρέθηκε." }, { status: 404 });
    }

    const etag = `"${photoPath}"`;
    const ifNoneMatch = req.headers.get("if-none-match");
    if (ifNoneMatch === etag) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: etag,
          "Cache-Control": "private, max-age=31536000, immutable",
        },
      });
    }

    const { data: fileBlob, error: downloadError } = await supabase.storage
      .from(PHOTO_BUCKET)
      .download(photoPath);

    if (downloadError || !fileBlob) {
      return NextResponse.json({ error: "Αδυναμία φόρτωσης φωτογραφίας." }, { status: 404 });
    }

    const buffer = await fileBlob.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": resolveMimeType(photoPath),
        "Cache-Control": "private, max-age=31536000, immutable",
        ETag: etag,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Προσωρινό πρόβλημα σύνδεσης. Δοκιμάστε ξανά σε λίγο." },
      { status: 500 }
    );
  }
}
