import { describe, expect, it } from "vitest";
import {
  buildInviteOgImageUrl,
  buildInvitePreviewMeta,
  buildInviteSharePayload,
  buildInviteUrl,
  extractQueryParamString,
  INVITE_APP_NAME,
  isSameProfileName,
  MAX_INVITER_NAME_LENGTH,
  sanitizeInviterName,
  shouldSendInviteFullAlert,
} from "@/lib/invite";
import { inferLuffyScreenFromPath, LUFFY_SCREEN_HINTS } from "@/lib/luffy";
import { buildInviteFullAlertEmail } from "@/lib/notifications";
import { MAX_PROFILES } from "@/lib/types";

describe("Phase 16 — Inviter sanitization & URL builders", () => {
  it("sanitizes unsafe characters, collapses whitespace, and caps length", () => {
    expect(sanitizeInviterName("  <script>  Δημήτρης   Κ.  \n\t ")).toBe(
      "script Δημήτρης Κ."
    );
    expect(sanitizeInviterName(null)).toBe("");
    expect(sanitizeInviterName("   ")).toBe("");

    const longName = "Α".repeat(60);
    expect(sanitizeInviterName(longName).length).toBe(MAX_INVITER_NAME_LENGTH);
  });

  it("extracts first string from query param values", () => {
    expect(extractQueryParamString("Μαρία")).toBe("Μαρία");
    expect(extractQueryParamString(["Γιάννης", "Άλλο"])).toBe("Γιάννης");
    expect(extractQueryParamString(undefined)).toBe("");
  });

  it("builds personalized invite & OG URLs with encoded Greek names", () => {
    expect(buildInviteUrl("https://fyta-app.vercel.app/", "Δημήτρης")).toBe(
      "https://fyta-app.vercel.app/invite?from=%CE%94%CE%B7%CE%BC%CE%AE%CF%84%CF%81%CE%B7%CF%82"
    );
    expect(buildInviteUrl("https://fyta-app.vercel.app", "")).toBe(
      "https://fyta-app.vercel.app/invite"
    );

    expect(buildInviteOgImageUrl("https://fyta-app.vercel.app/", "Μαρία")).toBe(
      "https://fyta-app.vercel.app/api/invite/og?from=%CE%9C%CE%B1%CF%81%CE%AF%CE%B1"
    );
    expect(buildInviteOgImageUrl("https://fyta-app.vercel.app")).toBe(
      "https://fyta-app.vercel.app/api/invite/og"
    );
  });
});

describe("Phase 16 — FytaApp metadata & share payload (Decision 2B)", () => {
  it("uses FytaApp branding in preview meta with and without inviter name", () => {
    expect(INVITE_APP_NAME).toBe("FytaApp");

    const named = buildInvitePreviewMeta("Δημήτρης");
    expect(named.inviterName).toBe("Δημήτρης");
    expect(named.title).toBe("Ο/Η Δημήτρης σε προσκάλεσε στο FytaApp!");
    expect(named.headline).toContain("FytaApp");
    expect(named.badgeText).toContain("Δημήτρης");

    const anonymous = buildInvitePreviewMeta("");
    expect(anonymous.title).toBe("Πρόσκληση στο FytaApp!");
    expect(anonymous.headline).toContain("FytaApp");
  });

  it("builds clean share payload without duplicating the URL inside text", () => {
    const payload = buildInviteSharePayload({
      baseUrl: "https://fyta-app.vercel.app",
      inviterName: "Ελένη",
    });

    expect(payload.title).toBe("Ο/Η Ελένη σε προσκάλεσε στο FytaApp!");
    expect(payload.text).toContain("FytaApp");
    expect(payload.text).not.toContain("https://");
    expect(payload.url).toBe(
      "https://fyta-app.vercel.app/invite?from=%CE%95%CE%BB%CE%AD%CE%BD%CE%B7"
    );
    expect(payload.copyUrl).toBe(payload.url);
  });
});

describe("Phase 16 — Full-capacity alert, profile matching & Luffy hints", () => {
  it("allows at most one full-capacity alert per Athens day when 10/10 slots are taken", () => {
    expect(
      shouldSendInviteFullAlert({
        profileCount: 9,
        todayYmd: "2026-12-17",
        lastSentYmd: null,
      })
    ).toBe(false);

    expect(
      shouldSendInviteFullAlert({
        profileCount: 10,
        todayYmd: "2026-12-17",
        lastSentYmd: null,
      })
    ).toBe(true);

    expect(
      shouldSendInviteFullAlert({
        profileCount: 10,
        maxProfiles: MAX_PROFILES,
        todayYmd: "2026-12-17",
        lastSentYmd: "2026-12-17",
      })
    ).toBe(false);

    expect(
      shouldSendInviteFullAlert({
        profileCount: 10,
        maxProfiles: MAX_PROFILES,
        todayYmd: "2026-12-18",
        lastSentYmd: "2026-12-17",
      })
    ).toBe(true);
  });

  it("matches profile names case-insensitively in Greek", () => {
    expect(isSameProfileName("Δημήτρης", "δημήτρης")).toBe(true);
    expect(isSameProfileName(" Μαρία ", "Μαρία")).toBe(true);
    expect(isSameProfileName("Δημήτρης", "Νίκος")).toBe(false);
    expect(isSameProfileName("", "")).toBe(false);
  });

  it("builds HTML-escaped admin email mentioning FytaApp and inviter name", () => {
    const email = buildInviteFullAlertEmail({
      inviterName: "Δημήτρης <test>",
      totalProfiles: 10,
      maxProfiles: MAX_PROFILES,
      profileNames: ["Δημήτρης", "Μαρία"],
      appUrl: "https://fyta-app.vercel.app",
    });

    expect(email.subject).toContain("FytaApp");
    expect(email.subject).toContain("10/10");
    expect(email.text).toContain("Δημήτρης test");
    expect(email.html).toContain("FytaApp");
    expect(email.html).not.toContain("<script>");
  });

  it("infers Luffy screen and provides Greek hints for /invite", () => {
    expect(inferLuffyScreenFromPath("/invite")).toBe("invite");
    expect(LUFFY_SCREEN_HINTS.invite.length).toBeGreaterThanOrEqual(3);
    expect(LUFFY_SCREEN_HINTS.invite[0]).toContain("FytaApp");
    expect(
      LUFFY_SCREEN_HINTS.settings.some((h) => h.includes("Προσκάλεσε έναν φίλο"))
    ).toBe(true);
  });
});
