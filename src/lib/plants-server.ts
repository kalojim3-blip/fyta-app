import crypto from "crypto";
import { SupabaseClient } from "@supabase/supabase-js";
import { addDaysToDateString, diffDays, getAthensToday } from "./dates";
import {
  ensurePhotoBucket,
  PHOTO_BUCKET,
} from "./supabase-server";
import { normalizePlantRoom } from "./rooms";
import {
  PlantCareProfile,
  PlantLocation,
  PlantRow,
  PlantWithMeta,
  PotMaterial,
  PotSize,
  WateringLogRow,
} from "./types";
import { calculateWateringPlan, sanitizeCareProfile } from "./watering";

const VALID_POT_SIZES = new Set<PotSize>(["xs", "sm", "md", "lg", "xl"]);
const VALID_MATERIALS = new Set<PotMaterial>(["plastic", "terracotta", "ceramic"]);
const VALID_LOCATIONS = new Set<PlantLocation>(["indoor", "balcony"]);
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/pjpeg",
  "image/png",
  "image/webp",
]);

export type SupportedPlantImageMime = "image/jpeg" | "image/png" | "image/webp";

export function isSupportedPlantImageMime(mimeType: string | null | undefined): boolean {
  if (!mimeType) return false;
  const clean = mimeType.split(";")[0].toLowerCase().trim();
  return ALLOWED_IMAGE_MIME_TYPES.has(clean);
}

/**
 * Ανιχνεύει το πραγματικό MIME type μιας εικόνας από τα magic bytes της,
 * με fallback στο δηλωμένο MIME (χρήσιμο όταν το κινητό στέλνει κενό type).
 */
export function detectSupportedPlantImageMime(
  bytes: Uint8Array,
  declaredMime?: string | null
): SupportedPlantImageMime | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  // Fallback στο declaredMime μόνο αν δεν έχουμε bytes (π.χ. tests) ή δεν αναγνωρίστηκαν
  if (bytes.length === 0 && isSupportedPlantImageMime(declaredMime)) {
    const clean = declaredMime!.split(";")[0].toLowerCase().trim();
    if (clean === "image/png") return "image/png";
    if (clean === "image/webp") return "image/webp";
    return "image/jpeg";
  }

  return null;
}

export interface ParsedPlantPayload {
  name: string;
  notes: string | null;
  pot_size: PotSize;
  has_drainage: boolean;
  pot_material: PotMaterial;
  location: PlantLocation;
  room: string | null;
  hasRoomField: boolean;
  care_profile: PlantCareProfile | null;
  hasCareProfileField: boolean;
  checkToday: boolean;
  removePhoto: boolean;
  photoFile: File | null;
}

export function validateAndParsePlantPayload(
  fields: Record<string, unknown>,
  photoFile: File | null = null
): { ok: true; data: ParsedPlantPayload } | { ok: false; error: string } {
  const rawName = typeof fields.name === "string" ? fields.name.trim() : "";
  if (rawName.length < 1 || rawName.length > 80) {
    return { ok: false, error: "Γράψτε το όνομα ή το είδος του φυτού (έως 80 χαρακτήρες)." };
  }

  const rawSize = fields.pot_size;
  if (typeof rawSize !== "string" || !VALID_POT_SIZES.has(rawSize as PotSize)) {
    return { ok: false, error: "Επιλέξτε ένα από τα 5 μεγέθη γλάστρας." };
  }

  const rawMaterial = fields.pot_material;
  if (
    typeof rawMaterial !== "string" ||
    !VALID_MATERIALS.has(rawMaterial as PotMaterial)
  ) {
    return { ok: false, error: "Επιλέξτε υλικό γλάστρας." };
  }

  const rawLocation = fields.location;
  if (
    typeof rawLocation !== "string" ||
    !VALID_LOCATIONS.has(rawLocation as PlantLocation)
  ) {
    return { ok: false, error: "Επιλέξτε θέση (Εσωτερικός χώρος ή Μπαλκόνι)." };
  }

  const rawDrainage = fields.has_drainage;
  const has_drainage =
    rawDrainage === true || rawDrainage === "true" || rawDrainage === "1";

  const rawCheckToday = fields.check_today;
  const checkToday =
    rawCheckToday === true || rawCheckToday === "true" || rawCheckToday === "1";

  const rawRemovePhoto = fields.remove_photo;
  const removePhoto =
    rawRemovePhoto === true || rawRemovePhoto === "true" || rawRemovePhoto === "1";

  const rawNotes = typeof fields.notes === "string" ? fields.notes.trim() : "";
  const notes = rawNotes.length > 0 ? rawNotes.slice(0, 400) : null;

  const hasRoomField = "room" in fields;
  const room = hasRoomField ? normalizePlantRoom(fields.room) : null;

  const hasCareProfileField = "care_profile" in fields;
  let care_profile: PlantCareProfile | null = null;
  if (hasCareProfileField) {
    const rawProfile = fields.care_profile;
    if (typeof rawProfile === "string") {
      const trimmedProfile = rawProfile.trim();
      if (trimmedProfile.length > 0 && trimmedProfile !== "null") {
        try {
          care_profile = sanitizeCareProfile(JSON.parse(trimmedProfile));
        } catch {
          care_profile = null;
        }
      }
    } else if (rawProfile && typeof rawProfile === "object") {
      care_profile = sanitizeCareProfile(rawProfile);
    }
  }

  if (photoFile && !isSupportedPlantImageMime(photoFile.type)) {
    return {
      ok: false,
      error: "Η φωτογραφία πρέπει να είναι σε μορφή JPG, PNG ή WebP.",
    };
  }

  if (photoFile && photoFile.size > 6 * 1024 * 1024) {
    return { ok: false, error: "Η φωτογραφία είναι πολύ μεγάλη (μέγιστο 6 MB)." };
  }

  return {
    ok: true,
    data: {
      name: rawName,
      notes,
      pot_size: rawSize as PotSize,
      has_drainage,
      pot_material: rawMaterial as PotMaterial,
      location: rawLocation as PlantLocation,
      room,
      hasRoomField,
      care_profile,
      hasCareProfileField,
      checkToday,
      removePhoto,
      photoFile,
    },
  };
}

export async function parseRequestPlantInput(req: Request) {
  const contentType = req.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    const fields: Record<string, unknown> = {};
    let photoFile: File | null = null;

    for (const [key, value] of formData.entries()) {
      if (key === "photo" && value instanceof File && value.size > 0) {
        const headerBuf = await value.slice(0, 16).arrayBuffer();
        const detected = detectSupportedPlantImageMime(
          new Uint8Array(headerBuf),
          value.type
        );
        if (!detected) {
          return {
            ok: false as const,
            error: "Η φωτογραφία πρέπει να είναι σε μορφή JPG, PNG ή WebP.",
          };
        }
        photoFile =
          value.type === detected
            ? value
            : new File([value], value.name || "plant.jpg", {
                type: detected,
              });
      } else if (typeof value === "string") {
        fields[key] = value;
      }
    }
    return validateAndParsePlantPayload(fields, photoFile);
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  return validateAndParsePlantPayload(body, null);
}

export async function uploadPlantPhoto(
  supabase: SupabaseClient,
  file: File
): Promise<string> {
  await ensurePhotoBucket(supabase);
  const cleanType = file.type.split(";")[0].toLowerCase().trim();
  const normalizedContentType: SupportedPlantImageMime =
    cleanType === "image/png"
      ? "image/png"
      : cleanType === "image/webp"
        ? "image/webp"
        : "image/jpeg";
  const ext =
    normalizedContentType === "image/png"
      ? "png"
      : normalizedContentType === "image/webp"
        ? "webp"
        : "jpg";
  const path = `plants/${crypto.randomUUID()}.${ext}`;
  const arrayBuffer = await file.arrayBuffer();

  const { error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(path, Buffer.from(arrayBuffer), {
      contentType: normalizedContentType,
      upsert: false,
    });

  if (error) {
    console.error("Failed to upload plant photo:", error.message);
    throw new Error("Αποτυχία αποθήκευσης φωτογραφίας. Δοκιμάστε ξανά.");
  }
  return path;
}

export async function deletePlantPhoto(
  supabase: SupabaseClient,
  photoPath: string | null
): Promise<void> {
  if (!photoPath) return;
  try {
    await supabase.storage.from(PHOTO_BUCKET).remove([photoPath]);
  } catch {
    // Αγνοούμε σφάλματα καθαρισμού παλιάς φωτογραφίας
  }
}

export function isValidPlantPhotoPath(photoPath: string): boolean {
  if (!photoPath || photoPath.includes("..")) return false;
  return /^plants\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(photoPath);
}

export function buildPlantPhotoUrl(photoPath: string | null): string | null {
  if (!photoPath) return null;
  if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) {
    return photoPath;
  }
  if (!isValidPlantPhotoPath(photoPath)) return null;
  return `/api/plants/photo?p=${encodeURIComponent(photoPath)}`;
}

export async function hydratePlant(
  supabase: SupabaseClient,
  plant: PlantRow,
  prefetchedLogs?: WateringLogRow[]
): Promise<PlantWithMeta> {
  const today = getAthensToday();
  const plan = calculateWateringPlan({
    name: plant.name,
    potSize: plant.pot_size,
    hasDrainage: plant.has_drainage,
    potMaterial: plant.pot_material,
    location: plant.location,
    careProfile: plant.care_profile,
    intervalAdjustmentDays: plant.interval_adjustment_days,
  });

  let recentLogs = prefetchedLogs;
  if (!recentLogs) {
    const { data } = await supabase
      .from("watering_logs")
      .select("id, plant_id, action, amount_ml, watered_at, notes")
      .eq("plant_id", plant.id)
      .in("action", ["watered", "manual_watered"])
      .order("watered_at", { ascending: false })
      .limit(5);
    recentLogs = (data ?? []) as WateringLogRow[];
  }

  const photo_url = buildPlantPhotoUrl(plant.photo_path);
  const days_until_check = diffDays(today, plant.next_check_date);

  return {
    ...plant,
    room: normalizePlantRoom(plant.room),
    photo_url,
    plan,
    recent_waterings: recentLogs.slice(0, 5),
    days_until_check,
    is_due_today: days_until_check <= 0,
    is_overdue: days_until_check < 0,
  };
}

export function isMissingRoomColumnError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  const msg = (error.message || "").toLowerCase();
  if (!msg.includes("room")) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    msg.includes("does not exist") ||
    msg.includes("schema cache") ||
    msg.includes("could not find")
  );
}

export async function loadHydratedPlantsForProfile(
  supabase: SupabaseClient,
  profileId: string | null
): Promise<PlantWithMeta[]> {
  let query = supabase
    .from("plants")
    .select("*")
    .order("next_check_date", { ascending: true })
    .order("created_at", { ascending: false });

  if (profileId) {
    query = query.eq("profile_id", profileId);
  }

  const { data: plantsData, error: plantsError } = await query;

  if (plantsError) {
    throw new Error("Αδυναμία φόρτωσης φυτών από τη βάση δεδομένων.");
  }

  const plants = (plantsData ?? []) as PlantRow[];
  const plantIds = plants.map((p) => p.id);

  const logsByPlant = new Map<string, WateringLogRow[]>();
  if (plantIds.length > 0) {
    const { data: logsData } = await supabase
      .from("watering_logs")
      .select("id, plant_id, action, amount_ml, watered_at, notes")
      .in("plant_id", plantIds)
      .in("action", ["watered", "manual_watered"])
      .order("watered_at", { ascending: false })
      .limit(Math.max(50, plantIds.length * 10));

    for (const row of (logsData ?? []) as WateringLogRow[]) {
      const list = logsByPlant.get(row.plant_id) ?? [];
      if (list.length < 5) {
        list.push(row);
        logsByPlant.set(row.plant_id, list);
      }
    }
  }

  return Promise.all(
    plants.map((plant) => hydratePlant(supabase, plant, logsByPlant.get(plant.id) ?? []))
  );
}

export function computeInitialCheckDate(
  payload: ParsedPlantPayload,
  intervalAdjustmentDays: number = 0
): string {
  const today = getAthensToday();
  if (payload.checkToday) {
    return today;
  }
  const plan = calculateWateringPlan({
    name: payload.name,
    potSize: payload.pot_size,
    hasDrainage: payload.has_drainage,
    potMaterial: payload.pot_material,
    location: payload.location,
    careProfile: payload.care_profile,
    intervalAdjustmentDays,
  });
  return addDaysToDateString(today, plan.frequencyDays);
}
