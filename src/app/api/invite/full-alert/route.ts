import { NextResponse } from "next/server";
import { getAthensToday } from "@/lib/dates";
import {
  INVITE_FULL_ALERT_STORAGE_PATH,
  sanitizeInviterName,
  shouldSendInviteFullAlert,
} from "@/lib/invite";
import { notifyAdminInviteLinkWhenFull } from "@/lib/notifications";
import { loadProfilesState } from "@/lib/profiles-server";
import {
  ensurePhotoBucket,
  getSupabaseAdmin,
  isSupabaseConfigured,
  PHOTO_BUCKET,
} from "@/lib/supabase-server";
import { MAX_PROFILES } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let lastFullAlertSentYmd: string | null = null;

async function claimDailyFullAlertSlot(todayYmd: string): Promise<boolean> {
  if (lastFullAlertSentYmd === todayYmd) {
    return false;
  }

  const supabase = getSupabaseAdmin();

  // 1η προσπάθεια: στήλη last_invite_full_alert_date στον πίνακα app_settings
  const { data: settingsRow, error: selectError } = await supabase
    .from("app_settings")
    .select("last_invite_full_alert_date")
    .eq("id", 1)
    .maybeSingle();

  if (!selectError && settingsRow) {
    const existingDate =
      typeof settingsRow.last_invite_full_alert_date === "string"
        ? settingsRow.last_invite_full_alert_date
        : null;

    if (existingDate === todayYmd) {
      lastFullAlertSentYmd = todayYmd;
      return false;
    }

    const { data: claimed, error: updateError } = await supabase
      .from("app_settings")
      .update({
        last_invite_full_alert_date: todayYmd,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1)
      .or(
        `last_invite_full_alert_date.is.null,last_invite_full_alert_date.neq.${todayYmd}`
      )
      .select("id")
      .maybeSingle();

    if (!updateError) {
      if (!claimed) {
        lastFullAlertSentYmd = todayYmd;
        return false;
      }
      lastFullAlertSentYmd = todayYmd;
      return true;
    }
  }

  // 2η προσπάθεια (fallback αν δεν έχει τρέξει SQL migration ή λείπει η εγγραφή): ιδιωτικό αρχείο στο Storage
  try {
    await ensurePhotoBucket(supabase);
    const { data: downloaded } = await supabase.storage
      .from(PHOTO_BUCKET)
      .download(INVITE_FULL_ALERT_STORAGE_PATH);

    if (downloaded) {
      const rawText = await downloaded.text();
      const parsed = JSON.parse(rawText) as { lastAlertDate?: unknown };
      if (parsed?.lastAlertDate === todayYmd) {
        lastFullAlertSentYmd = todayYmd;
        return false;
      }
    }

    await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(
        INVITE_FULL_ALERT_STORAGE_PATH,
        JSON.stringify({ lastAlertDate: todayYmd }),
        {
          upsert: true,
          contentType: "application/json",
        }
      );
  } catch {
    // Σε περίπτωση σφάλματος storage, καλύπτει ο έλεγχος στη μνήμη
  }

  lastFullAlertSentYmd = todayYmd;
  return true;
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η σύνδεση με τη βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const state = await loadProfilesState(supabase);

    if (!state.schemaReady || state.profiles.length < MAX_PROFILES) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: "slots_available",
      });
    }

    const todayYmd = getAthensToday();
    if (
      !shouldSendInviteFullAlert({
        profileCount: state.profiles.length,
        maxProfiles: MAX_PROFILES,
        todayYmd,
        lastSentYmd: lastFullAlertSentYmd,
      })
    ) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: "already_notified_today",
      });
    }

    const claimed = await claimDailyFullAlertSlot(todayYmd);
    if (!claimed) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: "already_notified_today",
      });
    }

    const body = (await req.json().catch(() => ({}))) as {
      inviterName?: string;
    };
    const inviterName = sanitizeInviterName(body.inviterName);

    const result = await notifyAdminInviteLinkWhenFull({
      inviterName,
      totalProfiles: state.profiles.length,
      maxProfiles: MAX_PROFILES,
      profileNames: state.profiles.map((p) => p.name),
    });

    return NextResponse.json({
      ok: true,
      notified: result.ok,
      skipped: false,
    });
  } catch {
    return NextResponse.json(
      { error: "Αποτυχία ελέγχου ειδοποίησης ορίου πρόσκλησης." },
      { status: 500 }
    );
  }
}
