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
import { loadProfilesState, resolveProfileEmail } from "@/lib/profiles-server";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase-server";
import { DEFAULT_REMINDER_HOUR, PlantRow, WeatherAlert } from "@/lib/types";
import { getWeatherAlertForCity } from "@/lib/weather";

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

  const profilesState = await loadProfilesState(supabase);

  if (profilesState.schemaReady && profilesState.profiles.length > 0) {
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

    const allPlants = (plantsData ?? []) as PlantRow[];
    const plantsByProfile = new Map<string, PlantRow[]>();
    const ownerProfile =
      profilesState.profiles.find((p) => p.is_owner) ?? profilesState.profiles[0];

    for (const plant of allPlants) {
      const pid = plant.profile_id || ownerProfile.id;
      const list = plantsByProfile.get(pid) ?? [];
      list.push(plant);
      plantsByProfile.set(pid, list);
    }

    const emailConfigured = isEmailNotificationsConfigured();
    const pushConfigured = isPushNotificationsConfigured();
    const appUrl = getAppBaseUrl();
    const dateLabel = formatGreekDate(todayYmd);

    const results: Array<{
      profileId: string;
      status: string;
      dueCount: number;
      emailSent: boolean;
      pushSent: number;
    }> = [];

    for (const profile of profilesState.profiles) {
      const decision = shouldRunDailyCron({
        slot,
        athensHour,
        todayYmd,
        lastSentDate: profile.last_reminder_sent_date,
        scheduledHour: profile.reminder_hour,
        force,
      });

      if (!decision.run) {
        results.push({
          profileId: profile.id,
          status: `skipped:${decision.reason}`,
          dueCount: 0,
          emailSent: false,
          pushSent: 0,
        });
        continue;
      }

      // Ατομικό claim της ημέρας πριν την αποστολή ώστε να μην σταλούν διπλά email/push από παράλληλα crons
      let claimedSlot = false;
      if (!force) {
        const { data: claimedRow, error: claimError } = await supabase
          .from("profiles")
          .update({
            last_reminder_sent_date: todayYmd,
            updated_at: new Date().toISOString(),
          })
          .eq("id", profile.id)
          .or(
            `last_reminder_sent_date.is.null,last_reminder_sent_date.neq.${todayYmd}`
          )
          .select("id")
          .maybeSingle();

        if (!claimError && !claimedRow) {
          results.push({
            profileId: profile.id,
            status: "skipped:already_sent_today",
            dueCount: 0,
            emailSent: false,
            pushSent: 0,
          });
          continue;
        }
        claimedSlot = Boolean(claimedRow);
      }

      const profilePlants = plantsByProfile.get(profile.id) ?? [];
      const duePlants = buildDuePlantReminders(profilePlants, now);
      const hasBalconyPlants = profilePlants.some((p) => p.location === "balcony");
      let weatherAlert: WeatherAlert | null = null;
      if (hasBalconyPlants) {
        const weatherRes = await getWeatherAlertForCity(profile.weather_city);
        weatherAlert = weatherRes.alert;
      }

      if (duePlants.length === 0 && !weatherAlert) {
        if (!claimedSlot) {
          await supabase
            .from("profiles")
            .update({
              last_reminder_sent_date: todayYmd,
              updated_at: new Date().toISOString(),
            })
            .eq("id", profile.id);
        }

        results.push({
          profileId: profile.id,
          status: "quiet",
          dueCount: 0,
          emailSent: false,
          pushSent: 0,
        });
        continue;
      }

      const targetEmail = resolveProfileEmail(profile);
      let emailOk = false;
      if (emailConfigured && targetEmail) {
        const emailContent = buildDailyReminderEmail(duePlants, {
          appUrl,
          dateLabel,
          profileName: profile.name,
          reminderHour: profile.reminder_hour,
          weatherAlert,
        });
        const emailRes = await sendReminderEmail({
          to: targetEmail,
          ...emailContent,
        });
        emailOk = emailRes.ok;
      }

      const subscriptions = sanitizePushSubscriptionsList(profile.push_subscriptions);
      let pushSent = 0;
      if (pushConfigured && subscriptions.length > 0) {
        const pushPayload = buildPushPayload(duePlants, {
          profileName: profile.name,
          reminderHour: profile.reminder_hour,
          weatherAlert,
        });
        const pushRes = await sendPushNotifications(subscriptions, pushPayload);
        pushSent = pushRes.sentCount;

        if (pushRes.expiredEndpoints.length > 0) {
          const cleaned = removePushSubscriptionsByEndpoint(
            subscriptions,
            pushRes.expiredEndpoints
          );
          await supabase
            .from("profiles")
            .update({
              push_subscriptions: cleaned,
              updated_at: new Date().toISOString(),
            })
            .eq("id", profile.id);
        }
      }

      const anyDelivered = emailOk || pushSent > 0;
      if (anyDelivered && !claimedSlot) {
        await supabase
          .from("profiles")
          .update({
            last_reminder_sent_date: todayYmd,
            updated_at: new Date().toISOString(),
          })
          .eq("id", profile.id);
      } else if (!anyDelivered && claimedSlot) {
        await supabase
          .from("profiles")
          .update({
            last_reminder_sent_date: profile.last_reminder_sent_date,
            updated_at: new Date().toISOString(),
          })
          .eq("id", profile.id);
      }

      results.push({
        profileId: profile.id,
        status: anyDelivered ? "sent" : "no_channel_or_failed",
        dueCount: duePlants.length,
        emailSent: emailOk,
        pushSent,
      });
    }

    return NextResponse.json({
      ok: true,
      today: todayYmd,
      profilesChecked: results.length,
      results,
    });
  }

  // Legacy fallback πριν τρέξει το SQL migration για profiles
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
    scheduledHour: DEFAULT_REMINDER_HOUR,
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
  if (emailConfigured && getNotificationEmail()) {
    const emailContent = buildDailyReminderEmail(duePlants, {
      appUrl: getAppBaseUrl(),
      dateLabel: formatGreekDate(todayYmd),
      reminderHour: DEFAULT_REMINDER_HOUR,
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

export async function POST(req: NextRequest) {
  return GET(req);
}
