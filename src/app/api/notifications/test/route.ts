import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { formatGreekDate, getAthensToday } from "@/lib/dates";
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
} from "@/lib/notifications";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { PlantRow } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Η βάση δεδομένων δεν έχει ρυθμιστεί ακόμη." },
      { status: 503 }
    );
  }

  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Απαιτείται είσοδος με PIN." }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  const now = new Date();
  const todayYmd = getAthensToday(now);

  const { data: plantsData, error: plantsError } = await supabase
    .from("plants")
    .select("*")
    .order("next_check_date", { ascending: true });

  if (plantsError) {
    return NextResponse.json(
      { error: "Αδυναμία ανάγνωσης φυτών για τη δοκιμή." },
      { status: 500 }
    );
  }

  const duePlants = buildDuePlantReminders((plantsData ?? []) as PlantRow[], now);

  let schemaHasColumns = true;
  let subscriptions = [] as ReturnType<typeof sanitizePushSubscriptionsList>;

  const { data: settingsData, error: settingsError } = await supabase
    .from("app_settings")
    .select("push_subscriptions")
    .eq("id", 1)
    .maybeSingle();

  if (settingsError) {
    if (isMissingColumnError(settingsError)) {
      schemaHasColumns = false;
    }
  } else if (settingsData) {
    subscriptions = sanitizePushSubscriptionsList(settingsData.push_subscriptions);
  }

  let emailSent = false;
  let emailError: string | undefined;

  if (isEmailNotificationsConfigured()) {
    const emailContent = buildDailyReminderEmail(duePlants, {
      appUrl: getAppBaseUrl(),
      dateLabel: formatGreekDate(todayYmd),
      isTest: true,
    });
    const res = await sendReminderEmail({
      to: getNotificationEmail(),
      ...emailContent,
    });
    emailSent = res.ok;
    emailError = res.error;
  } else {
    emailError = "Δεν έχει ρυθμιστεί η αποστολή email.";
  }

  let pushSent = 0;
  let pushFailed = 0;
  if (isPushNotificationsConfigured() && subscriptions.length > 0) {
    const pushPayload = buildPushPayload(duePlants, { isTest: true });
    const pushRes = await sendPushNotifications(subscriptions, pushPayload);
    pushSent = pushRes.sentCount;
    pushFailed = pushRes.failedCount;

    if (schemaHasColumns && pushRes.expiredEndpoints.length > 0) {
      const cleaned = removePushSubscriptionsByEndpoint(
        subscriptions,
        pushRes.expiredEndpoints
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

  if (!emailSent && pushSent === 0) {
    return NextResponse.json(
      {
        error:
          emailError ||
          "Δεν στάλθηκε δοκιμαστική ειδοποίηση. Ελέγξτε τις ρυθμίσεις email ή ενεργοποιήστε ειδοποιήσεις συσκευής.",
        emailSent,
        pushSent,
        pushFailed,
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    dueCount: duePlants.length,
    emailSent,
    emailError: emailSent ? undefined : emailError,
    pushSent,
    pushFailed,
  });
}
