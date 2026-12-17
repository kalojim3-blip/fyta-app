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
let inFlightFullAlertYmd: string | null = null;

async function isDailyFullAlertAlreadySent(todayYmd: string): Promise<boolean> {
  if (lastFullAlertSentYmd === todayYmd) {
    return true;
  }

  const supabase = getSupabaseAdmin();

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
      return true;
    }
    return false;
  }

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
        return true;
      }
    }
  } catch {
    // Αγνοούμε σφάλματα storage
  }

  return false;
}

async function persistDailyFullAlertSent(todayYmd: string): Promise<void> {
  lastFullAlertSentYmd = todayYmd;
  const supabase = getSupabaseAdmin();

  const { error: updateError } = await supabase
    .from("app_settings")
    .update({
      last_invite_full_alert_date: todayYmd,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);

  if (!updateError) {
    return;
  }

  try {
    await ensurePhotoBucket(supabase);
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
    // Σε περίπτωση σφάλματος storage, καλύπτει η μνήμη
  }
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η σύνδεση με τη βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

  let acquiredInFlight = false;
  const todayYmd = getAthensToday();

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

    if (
      inFlightFullAlertYmd === todayYmd ||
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

    inFlightFullAlertYmd = todayYmd;
    acquiredInFlight = true;

    const alreadySent = await isDailyFullAlertAlreadySent(todayYmd);
    if (alreadySent) {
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

    if (result.ok) {
      await persistDailyFullAlertSent(todayYmd);
    }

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
  } finally {
    if (acquiredInFlight && inFlightFullAlertYmd === todayYmd) {
      inFlightFullAlertYmd = null;
    }
  }
}
