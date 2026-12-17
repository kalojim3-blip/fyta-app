import { NextResponse } from "next/server";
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
import {
  resolveAuthenticatedProfile,
  resolveProfileEmail,
} from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import {
  DEFAULT_REMINDER_HOUR,
  DEFAULT_WEATHER_CITY,
  PlantRow,
  WeatherAlert,
} from "@/lib/types";
import { getWeatherAlertForCity } from "@/lib/weather";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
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

  const now = new Date();
  const todayYmd = getAthensToday(now);

  let plantsQuery = supabase
    .from("plants")
    .select("*")
    .order("next_check_date", { ascending: true });

  if (auth.schemaReady && auth.profile) {
    plantsQuery = plantsQuery.eq("profile_id", auth.profile.id);
  }

  const { data: plantsData, error: plantsError } = await plantsQuery;

  if (plantsError) {
    return NextResponse.json(
      { error: "Αδυναμία ανάγνωσης φυτών για τη δοκιμή." },
      { status: 500 }
    );
  }

  const profilePlants = (plantsData ?? []) as PlantRow[];
  const duePlants = buildDuePlantReminders(profilePlants, now);
  const hasBalconyPlants = profilePlants.some((p) => p.location === "balcony");

  let targetEmail = getNotificationEmail();
  let profileName: string | undefined;
  let reminderHour = DEFAULT_REMINDER_HOUR;
  let weatherCity = DEFAULT_WEATHER_CITY;
  let schemaHasColumns = true;
  let subscriptions = [] as ReturnType<typeof sanitizePushSubscriptionsList>;

  if (auth.schemaReady && auth.profile) {
    targetEmail = resolveProfileEmail(auth.profile);
    profileName = auth.profile.name;
    reminderHour = auth.profile.reminder_hour;
    weatherCity = auth.profile.weather_city;
    subscriptions = sanitizePushSubscriptionsList(auth.profile.push_subscriptions);
  } else {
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
  }

  let weatherAlert: WeatherAlert | null = null;
  if (hasBalconyPlants) {
    const weatherRes = await getWeatherAlertForCity(weatherCity);
    weatherAlert = weatherRes.alert;
  }

  let emailSent = false;
  let emailError: string | undefined;

  if (isEmailNotificationsConfigured() && targetEmail) {
    const emailContent = buildDailyReminderEmail(duePlants, {
      appUrl: getAppBaseUrl(),
      dateLabel: formatGreekDate(todayYmd),
      isTest: true,
      profileName,
      reminderHour,
      weatherAlert,
    });
    const res = await sendReminderEmail({
      to: targetEmail,
      ...emailContent,
    });
    emailSent = res.ok;
    emailError = res.error;
  } else if (!targetEmail) {
    emailError = "Δεν έχει οριστεί email σε αυτό το προφίλ.";
  } else {
    emailError = "Δεν έχει ρυθμιστεί η αποστολή email (Gmail) στον διακομιστή.";
  }

  let pushSent = 0;
  let pushFailed = 0;
  if (isPushNotificationsConfigured() && subscriptions.length > 0) {
    const pushPayload = buildPushPayload(duePlants, {
      isTest: true,
      profileName,
      reminderHour,
      weatherAlert,
    });
    const pushRes = await sendPushNotifications(subscriptions, pushPayload);
    pushSent = pushRes.sentCount;
    pushFailed = pushRes.failedCount;

    if (pushRes.expiredEndpoints.length > 0) {
      const cleaned = removePushSubscriptionsByEndpoint(
        subscriptions,
        pushRes.expiredEndpoints
      );
      if (auth.schemaReady && auth.profile) {
        await supabase
          .from("profiles")
          .update({
            push_subscriptions: cleaned,
            updated_at: new Date().toISOString(),
          })
          .eq("id", auth.profile.id);
      } else if (schemaHasColumns) {
        await supabase
          .from("app_settings")
          .update({
            push_subscriptions: cleaned,
            updated_at: new Date().toISOString(),
          })
          .eq("id", 1);
      }
    }
  }

  if (!emailSent && pushSent === 0) {
    return NextResponse.json(
      {
        error:
          emailError ||
          "Δεν στάλθηκε δοκιμαστική ειδοποίηση. Ελέγξτε το email σας ή ενεργοποιήστε ειδοποιήσεις συσκευής.",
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
