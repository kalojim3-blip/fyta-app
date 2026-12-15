import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import {
  getNotificationEmail,
  getVapidPublicKey,
  isEmailNotificationsConfigured,
  isMissingColumnError,
  isPushNotificationsConfigured,
  sanitizePushSubscriptionsList,
} from "@/lib/notifications";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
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
  let schemaReady = true;
  let pushSubscriptionCount = 0;
  let lastReminderSentDate: string | null = null;

  const { data, error } = await supabase
    .from("app_settings")
    .select("last_reminder_sent_date, push_subscriptions")
    .eq("id", 1)
    .maybeSingle();

  if (error) {
    if (isMissingColumnError(error)) {
      schemaReady = false;
    } else {
      return NextResponse.json(
        { error: "Αδυναμία φόρτωσης ρυθμίσεων ειδοποιήσεων." },
        { status: 500 }
      );
    }
  } else if (data) {
    lastReminderSentDate =
      typeof data.last_reminder_sent_date === "string"
        ? data.last_reminder_sent_date
        : null;
    pushSubscriptionCount = sanitizePushSubscriptionsList(
      data.push_subscriptions
    ).length;
  }

  return NextResponse.json({
    emailConfigured: isEmailNotificationsConfigured(),
    notificationEmail: getNotificationEmail(),
    pushConfigured: isPushNotificationsConfigured(),
    vapidPublicKey: getVapidPublicKey(),
    pushSubscriptionCount,
    lastReminderSentDate,
    schemaReady,
  });
}
