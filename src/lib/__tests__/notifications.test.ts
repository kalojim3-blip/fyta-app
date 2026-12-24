import { describe, expect, it } from "vitest";
import {
  ADMIN_CAPACITY_ALERT_EMAIL,
  buildDailyReminderEmail,
  buildDuePlantReminders,
  buildProfileLimitReachedEmail,
  buildPushPayload,
  isMissingColumnError,
  mergePushSubscriptions,
  removePushSubscriptionsByEndpoint,
  sanitizePushSubscription,
  shouldRunDailyCron,
  shouldSendProfileLimitAlert,
  verifyCronAuthorization,
} from "../notifications";
import {
  isMissingReminderHourColumnError,
  isValidReminderHourInput,
} from "../profiles-server";
import {
  DEFAULT_REMINDER_HOUR,
  formatReminderHourLabel,
  MAX_PROFILES,
  PlantRow,
  REMINDER_HOUR_OPTIONS,
  resolveReminderHour,
} from "../types";

function makePlant(overrides: Partial<PlantRow> = {}): PlantRow {
  return {
    id: "p1",
    name: "Μονστέρα",
    notes: null,
    photo_path: null,
    pot_size: "md",
    has_drainage: true,
    pot_material: "plastic",
    location: "indoor",
    care_profile: null,
    interval_adjustment_days: 0,
    last_watered_at: null,
    next_check_date: "2026-12-15",
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
    ...overrides,
  };
}

describe("cron authorization & schedule window", () => {
  it("verifies Bearer CRON_SECRET safely", () => {
    const secret = "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6";
    expect(verifyCronAuthorization(`Bearer ${secret}`, secret)).toBe(true);
    expect(verifyCronAuthorization(`Bearer wrong`, secret)).toBe(false);
    expect(verifyCronAuthorization(null, secret)).toBe(false);
    expect(verifyCronAuthorization("Bearer short", "short")).toBe(false);
  });

  it("respects default 18:00 and custom per-profile scheduled hours without duplicate runs", () => {
    // Προεπιλογή 18:00: στις 17:00 Ελλάδας -> παραλείπεται
    expect(
      shouldRunDailyCron({
        slot: null,
        athensHour: 17,
        todayYmd: "2026-12-15",
        lastSentDate: null,
      })
    ).toEqual({ run: false, reason: "before_scheduled_hour" });

    // Προεπιλογή 18:00: στις 18:00 Ελλάδας -> τρέχει κανονικά
    expect(
      shouldRunDailyCron({
        slot: null,
        athensHour: 18,
        todayYmd: "2026-12-15",
        lastSentDate: null,
      })
    ).toEqual({ run: true, reason: "due_window" });

    // Προσαρμοσμένη ώρα 09:00: στις 08:00 παραλείπεται, στις 09:00 τρέχει
    expect(
      shouldRunDailyCron({
        slot: null,
        athensHour: 8,
        todayYmd: "2026-12-15",
        lastSentDate: null,
        scheduledHour: 9,
      })
    ).toEqual({ run: false, reason: "before_scheduled_hour" });

    expect(
      shouldRunDailyCron({
        slot: null,
        athensHour: 9,
        todayYmd: "2026-12-15",
        lastSentDate: null,
        scheduledHour: 9,
      })
    ).toEqual({ run: true, reason: "due_window" });

    // Αν έχει ήδη σταλεί σήμερα -> παραλείπεται
    expect(
      shouldRunDailyCron({
        slot: null,
        athensHour: 19,
        todayYmd: "2026-12-15",
        lastSentDate: "2026-12-15",
        scheduledHour: 18,
      })
    ).toEqual({ run: false, reason: "already_sent_today" });

    // Force bypasses checks
    expect(
      shouldRunDailyCron({
        slot: null,
        athensHour: 8,
        todayYmd: "2026-12-15",
        lastSentDate: "2026-12-15",
        scheduledHour: 18,
        force: true,
      })
    ).toEqual({ run: true, reason: "forced" });
  });

  it("validates and resolves reminder hours with 18:00 default", () => {
    expect(DEFAULT_REMINDER_HOUR).toBe(18);
    expect(REMINDER_HOUR_OPTIONS).toHaveLength(24);
    expect(REMINDER_HOUR_OPTIONS.find((o) => o.isDefault)?.value).toBe(18);
    expect(formatReminderHourLabel(18)).toBe("18:00");
    expect(formatReminderHourLabel(9)).toBe("09:00");
    expect(resolveReminderHour(20)).toBe(20);
    expect(resolveReminderHour("7")).toBe(7);
    expect(resolveReminderHour(25)).toBe(18);
    expect(resolveReminderHour(null)).toBe(18);

    expect(isValidReminderHourInput(0)).toBe(true);
    expect(isValidReminderHourInput(18)).toBe(true);
    expect(isValidReminderHourInput("23")).toBe(true);
    expect(isValidReminderHourInput(24)).toBe(false);
    expect(isValidReminderHourInput(-1)).toBe(false);
    expect(isValidReminderHourInput("abc")).toBe(false);

    expect(
      isMissingReminderHourColumnError({
        code: "PGRST204",
        message: "Could not find the 'reminder_hour' column of 'profiles'",
      })
    ).toBe(true);
    expect(
      isMissingReminderHourColumnError({
        code: "42703",
        message: "column avatar_icon does not exist",
      })
    ).toBe(false);
  });
});

describe("due plant reminders & messages", () => {
  const now = new Date("2026-12-15T07:10:00Z"); // 2026-12-15 09:10 Athens

  it("collects only due or overdue plants and sorts overdue first", () => {
    const plants: PlantRow[] = [
      makePlant({ id: "future", name: "Αλόη", next_check_date: "2026-12-18" }),
      makePlant({ id: "today", name: "Πόθος", next_check_date: "2026-12-15" }),
      makePlant({
        id: "overdue",
        name: "Βασιλικός",
        next_check_date: "2026-12-13",
        has_drainage: false,
      }),
    ];

    const due = buildDuePlantReminders(plants, now);
    expect(due.map((p) => p.id)).toEqual(["overdue", "today"]);
    expect(due[0].daysOverdue).toBe(2);
    expect(due[0].drainageTip).toBeTruthy();
    expect(due[1].daysOverdue).toBe(0);
    expect(due[1].waterDisplay).toContain("ml");
  });

  it("builds escaped Greek email HTML and test email when no plants are due", () => {
    const emptyTest = buildDailyReminderEmail([], {
      appUrl: "https://fyta.example.vercel.app",
      dateLabel: "15 Δεκ 2026",
      isTest: true,
      profileName: "Μαρία <User>",
    });
    expect(emptyTest.subject).toContain("Δοκιμαστική");
    expect(emptyTest.subject).toContain("18:00");
    expect(emptyTest.html).toContain("μόνο όταν κάποιο φυτό χρειάζεται έλεγχο");
    expect(emptyTest.html).toContain("Καλησπέρα, Μαρία &lt;User&gt;!");
    expect(emptyTest.text).toContain("Καλησπέρα, Μαρία <User>!");
    expect(emptyTest.text).toContain("18:00");

    const morningTest = buildDailyReminderEmail([], {
      appUrl: "https://fyta.example.vercel.app",
      dateLabel: "15 Δεκ 2026",
      isTest: true,
      profileName: "Μαρία",
      reminderHour: 9,
    });
    expect(morningTest.subject).toContain("09:00");
    expect(morningTest.text).toContain("Καλημέρα, Μαρία!");

    const due = buildDuePlantReminders(
      [makePlant({ name: "Φίκος <Test>", next_check_date: "2026-12-14" })],
      now
    );
    const dueEmail = buildDailyReminderEmail(due, {
      appUrl: "https://fyta.example.vercel.app",
      dateLabel: "15 Δεκ 2026",
    });
    expect(dueEmail.subject).toContain("1 φυτό για έλεγχο σήμερα");
    expect(dueEmail.html).toContain("Φίκος &lt;Test&gt;");
    expect(dueEmail.html).not.toContain("<Test>");
    expect(dueEmail.html).toContain("Καθυστέρηση 1 ημέρας");
    expect(dueEmail.text).toContain("Ποσότητα νερού:");
    expect(dueEmail.text).not.toContain("κουταλ");

    // Small XS cactus should include tablespoons in email HTML and text
    const xsCactus = buildDuePlantReminders(
      [
        makePlant({
          id: "xs1",
          name: "Μικρός Κάκτος",
          pot_size: "xs",
          pot_material: "plastic",
          next_check_date: "2026-12-15",
        }),
      ],
      now
    );
    const xsEmail = buildDailyReminderEmail(xsCactus, {
      appUrl: "https://fyta.example.vercel.app",
      dateLabel: "15 Δεκ 2026",
    });
    expect(xsEmail.html).toContain("κουταλιές της σούπας");
    expect(xsEmail.text).toContain("κουταλιές της σούπας");
  });

  it("builds push payloads for test, 1 plant, and multiple plants", () => {
    const defaultPush = buildPushPayload([], { isTest: true });
    expect(defaultPush.title).toContain("Δοκιμή");
    expect(defaultPush.body).toContain("18:00");
    expect(buildPushPayload([], { isTest: true, reminderHour: 20 }).body).toContain("20:00");

    const one = buildDuePlantReminders([makePlant({ id: "abc", name: "Μονστέρα" })], now);
    const pOne = buildPushPayload(one, { profileName: "Δημήτρης" });
    expect(pOne.title).toContain("Δημήτρης: Πότισμα σήμερα: Μονστέρα");
    expect(pOne.url).toBe("/plants/abc");

    const four = buildDuePlantReminders(
      [
        makePlant({ id: "1", name: "Αλόη" }),
        makePlant({ id: "2", name: "Βασιλικός" }),
        makePlant({ id: "3", name: "Γεράνι" }),
        makePlant({ id: "4", name: "Δεντρολίβανο" }),
      ],
      now
    );
    const pFour = buildPushPayload(four);
    expect(pFour.title).toContain("4 φυτά");
    expect(pFour.body).toContain("και 1 ακόμη");
  });
});

describe("push subscription helpers & schema detection", () => {
  it("sanitizes, merges, and removes push subscriptions", () => {
    expect(sanitizePushSubscription({ endpoint: "http://insecure.local" })).toBeNull();
    const valid = sanitizePushSubscription({
      endpoint: "https://fcm.googleapis.com/fcm/send/abc",
      expirationTime: null,
      keys: { p256dh: "key1", auth: "auth1" },
    });
    expect(valid).not.toBeNull();
    if (!valid) return;

    const merged = mergePushSubscriptions([valid], {
      ...valid,
      keys: { p256dh: "key2", auth: "auth2" },
    });
    expect(merged).toHaveLength(1);
    expect(merged[0].keys.p256dh).toBe("key2");

    const remaining = removePushSubscriptionsByEndpoint(merged, [valid.endpoint]);
    expect(remaining).toHaveLength(0);
  });

  it("detects missing column database errors", () => {
    expect(isMissingColumnError({ code: "42703", message: "column does not exist" })).toBe(
      true
    );
    expect(
      isMissingColumnError({
        code: "PGRST204",
        message: "Could not find the 'push_subscriptions' column",
      })
    ).toBe(true);
    expect(isMissingColumnError({ code: "23505", message: "duplicate key" })).toBe(false);
  });
});

describe("10/10 profile capacity admin email alert", () => {
  it("targets the configured admin email and triggers only on reaching MAX_PROFILES (10/10)", () => {
    expect(MAX_PROFILES).toBe(10);
    expect(ADMIN_CAPACITY_ALERT_EMAIL).toBe("dimitris.kalo@hotmail.gr");
    expect(shouldSendProfileLimitAlert(4, 5)).toBe(false);
    expect(shouldSendProfileLimitAlert(8, 9)).toBe(false);
    expect(shouldSendProfileLimitAlert(9, 10)).toBe(true);
    expect(shouldSendProfileLimitAlert(10, 10)).toBe(false);
  });

  it("builds the Greek limit-reached email with all profile names escaped", () => {
    const email = buildProfileLimitReachedEmail({
      totalProfiles: 10,
      maxProfiles: MAX_PROFILES,
      newestProfileName: "Ελένη <script>",
      profileNames: [
        "Δημήτρης",
        "Μαρία",
        "Γιώργος",
        "Άννα",
        "Νίκος",
        "Σοφία",
        "Κώστας",
        "Ιωάννα",
        "Πέτρος",
        "Ελένη <script>",
      ],
      appUrl: "https://fyta-app.vercel.app",
    });

    expect(email.subject).toContain("Φτάσαμε τους 10, φτιάξε και άλλους");
    expect(email.text).toContain("Φτάσαμε τους 10, φτιάξε και άλλους");
    expect(email.text).toContain("10/10");
    expect(email.text).toContain("Δημήτρης, Μαρία");
    expect(email.html).toContain("Φτάσαμε τους 10, φτιάξε και άλλους");
    expect(email.html).toContain("Ελένη &lt;script&gt;");
    expect(email.html).not.toContain("<script>");
  });
});
