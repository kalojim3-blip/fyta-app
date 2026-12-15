import { NextRequest, NextResponse } from "next/server";
import { formatGreekDate, getAthensHour, getAthensToday } from "@/lib/dates";
import {
  buildDailyReminderEmail,
  buildDuePlantReminders,
  buildPushPayload,
  getAppBaseUrl,
  getNotificationEmail,
  isEmailNotificationsConfigured,
  isMissingColumnError,
  isPushNotificationsConfigured,
  removePushSubscriptionsByEndpoint,
  sanitizePushSubscriptionsList,
  sendPushNotifications,
  sendReminderEmail,
  shouldRunDailyCron,
  verifyCronAuthorization,
} from "@/lib/notifications";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { PlantRow } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!verifyCronAuthorization(req.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η βάση δεδομένων δεν έχει ρυθμιστεί." },
      { status: 503 }
    );
  }

  const slot = req.nextUrl.searchParams.get("slot");
  const forceParam = req.nextUrl.searchParams.get("force");
  const force = forceParam === "1" || forceParam === "true";

  const now = new Date();
  const todayYmd = getAthensToday(now);
  const athensHour = getAthensHour(now);
  const supabase = getSupabaseAdmin();

  let schemaHasColumns = true;
  let lastSentDate: string | null = null;
  let subscriptions = [] as ReturnType<typeof sanitizePushSubscriptionsList>;

  const { data: settingsData, error: settingsError } = await supabase
    .from("app_settings")
    .select("last_reminder_sent_date, push_subscriptions")
    .eq("id", 1)
    .maybeSingle();

  if (settingsError) {
    if (isMissingColumnError(settingsError)) {
      schemaHasColumns = false;
    } else {
      return NextResponse.json(
        { error: "Αδυναμία ανάγνωσης ρυθμίσεων από τη βάση δεδομένων." },
        { status: 500 }
      );
    }
  } else if (settingsData) {
    lastSentDate =
      typeof settingsData.last_reminder_sent_date === "string"
        ? settingsData.last_reminder_sent_date
        : null;
    subscriptions = sanitizePushSubscriptionsList(settingsData.push_subscriptions);
  }

  const decision = shouldRunDailyCron({
    slot,
    athensHour,
    todayYmd,
    lastSentDate,
    force,
  });

  if (!decision.run) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: decision.reason,
      today: todayYmd,
      athensHour,
    });
  }

  const { data: plantsData, error: plantsError } = await supabase
    .from("plants")
    .select("*")
    .order("next_check_date", { ascending: true });

  if (plantsError) {
    return NextResponse.json(
      { error: "Αδυναμία ανάγνωσης φυτών από τη βάση δεδομένων." },
      { status: 500 }
    );
  }

  const duePlants = buildDuePlantReminders((plantsData ?? []) as PlantRow[], now);

  if (duePlants.length === 0) {
    if (schemaHasColumns) {
      await supabase
        .from("app_settings")
        .update({
          last_reminder_sent_date: todayYmd,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);
    }

    return NextResponse.json({
      ok: true,
      status: "quiet",
      dueCount: 0,
      emailSent: false,
      pushSent: 0,
      today: todayYmd,
    });
  }

  const emailConfigured = isEmailNotificationsConfigured();
  const pushConfigured = isPushNotificationsConfigured();

  let emailResult: Awaited<ReturnType<typeof sendReminderEmail>> = {
    ok: false,
    skipped: true,
  };
  if (emailConfigured) {
    const emailContent = buildDailyReminderEmail(duePlants, {
      appUrl: getAppBaseUrl(),
      dateLabel: formatGreekDate(todayYmd),
    });
    emailResult = await sendReminderEmail({
      to: getNotificationEmail(),
      ...emailContent,
    });
  }

  let pushResult: Awaited<ReturnType<typeof sendPushNotifications>> = {
    ok: false,
    skipped: true,
    sentCount: 0,
    failedCount: 0,
    expiredEndpoints: [],
  };
  if (pushConfigured && subscriptions.length > 0) {
    const pushPayload = buildPushPayload(duePlants);
    pushResult = await sendPushNotifications(subscriptions, pushPayload);

    if (schemaHasColumns && pushResult.expiredEndpoints.length > 0) {
      const cleaned = removePushSubscriptionsByEndpoint(
        subscriptions,
        pushResult.expiredEndpoints
      );
      await supabase
        .from("app_settings")
        .update({
          push_subscriptions: cleaned,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);
    }
  }

  const anyDelivered = emailResult.ok || pushResult.sentCount > 0;

  if (schemaHasColumns && anyDelivered) {
    await supabase
      .from("app_settings")
      .update({
        last_reminder_sent_date: todayYmd,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
  }

  return NextResponse.json(
    {
      ok: anyDelivered,
      status: anyDelivered ? "sent" : "failed",
      dueCount: duePlants.length,
      emailSent: emailResult.ok,
      emailError: emailResult.ok ? undefined : emailResult.error,
      pushSent: pushResult.sentCount,
      pushFailed: pushResult.failedCount,
      today: todayYmd,
    },
    { status: anyDelivered ? 200 : 500 }
  );
}
