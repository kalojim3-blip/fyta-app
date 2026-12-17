import { NextResponse } from "next/server";
import {
  getEmailProvider,
  getNotificationEmail,
  getVapidPublicKey,
  isEmailNotificationsConfigured,
  isMissingColumnError,
  isMultiUserEmailReady,
  isPushNotificationsConfigured,
  sanitizePushSubscriptionsList,
} from "@/lib/notifications";
import {
  resolveAuthenticatedProfile,
  resolveProfileEmail,
} from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { DEFAULT_REMINDER_HOUR, DEFAULT_WEATHER_CITY } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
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

    const { searchParams } = new URL(req.url);
    const endpointParam = searchParams.get("endpoint")?.trim() ?? "";

    const emailProvider = getEmailProvider();
    const multiEmailReady = isMultiUserEmailReady();

    if (auth.schemaReady && auth.profile) {
      const profileEmail = resolveProfileEmail(auth.profile);
      const profileSubs = sanitizePushSubscriptionsList(
        auth.profile.push_subscriptions
      );
      const endpointRegistered = Boolean(
        endpointParam && profileSubs.some((sub) => sub.endpoint === endpointParam)
      );

      return NextResponse.json({
        emailProvider,
        multiEmailReady,
        emailConfigured: isEmailNotificationsConfigured() && Boolean(profileEmail),
        notificationEmail: profileEmail,
        pushConfigured: isPushNotificationsConfigured(),
        vapidPublicKey: getVapidPublicKey(),
        pushSubscriptionCount: profileSubs.length,
        endpointRegistered,
        reminderHour: auth.profile.reminder_hour,
        weatherCity: auth.profile.weather_city,
        lastReminderSentDate: auth.profile.last_reminder_sent_date,
        schemaReady: true,
      });
    }

    // Legacy fallback
    let schemaReady = true;
    let legacySubs: ReturnType<typeof sanitizePushSubscriptionsList> = [];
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
      legacySubs = sanitizePushSubscriptionsList(data.push_subscriptions);
    }

    const endpointRegistered = Boolean(
      endpointParam && legacySubs.some((sub) => sub.endpoint === endpointParam)
    );

    return NextResponse.json({
      emailProvider,
      multiEmailReady,
      emailConfigured: isEmailNotificationsConfigured(),
      notificationEmail: getNotificationEmail(),
      pushConfigured: isPushNotificationsConfigured(),
      vapidPublicKey: getVapidPublicKey(),
      pushSubscriptionCount: legacySubs.length,
      endpointRegistered,
      reminderHour: DEFAULT_REMINDER_HOUR,
      weatherCity: DEFAULT_WEATHER_CITY,
      lastReminderSentDate,
      schemaReady,
    });
  } catch {
    return NextResponse.json(
      { error: "Προσωρινό πρόβλημα σύνδεσης. Δοκιμάστε ξανά σε λίγο." },
      { status: 500 }
    );
  }
}
