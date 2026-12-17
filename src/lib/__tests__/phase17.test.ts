import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  getLuffyDismissScopeKey,
  isLuffyTemporarilyHidden,
  LuffyScreen,
} from "@/lib/luffy";

describe("Phase 17 — Clean Luffy temporary dismiss logic", () => {
  it("normalizes trailing slashes and keeps route scopes distinct", () => {
    expect(getLuffyDismissScopeKey("", "today_due")).toBe("/");
    expect(getLuffyDismissScopeKey("/", "today_due")).toBe("/");
    expect(getLuffyDismissScopeKey("/", "today_done")).toBe("/");
    expect(getLuffyDismissScopeKey("/plants/", "plants_list")).toBe("/plants");
    expect(getLuffyDismissScopeKey("/plants/123/", "plant_detail")).toBe(
      "/plants/123"
    );
    expect(getLuffyDismissScopeKey("/settings", "settings")).toBe("/settings");
    expect(getLuffyDismissScopeKey("/vacation", "vacation")).toBe("/vacation");
    expect(getLuffyDismissScopeKey("/invite", "invite")).toBe("/invite");
  });

  it("separates login, register wizard, and authenticated home on /", () => {
    const loginProfiles = getLuffyDismissScopeKey("/", "login_profiles");
    const loginPin = getLuffyDismissScopeKey("/", "login_pin");
    const register = getLuffyDismissScopeKey("/", "register_wizard");
    const home = getLuffyDismissScopeKey("/", "today_due");

    expect(loginProfiles).toBe("/::login");
    expect(loginPin).toBe("/::login");
    expect(register).toBe("/::register");
    expect(home).toBe("/");

    expect(new Set([loginProfiles, register, home]).size).toBe(3);
  });

  it("keeps all add-plant wizard steps in the same dismiss scope", () => {
    const steps: LuffyScreen[] = [
      "wizard_0",
      "wizard_1",
      "wizard_2",
      "wizard_3",
      "wizard_4",
      "wizard_5",
      "wizard_6",
    ];
    const scopes = new Set(
      steps.map((step) => getLuffyDismissScopeKey("/plants/new", step))
    );
    expect(scopes.size).toBe(1);
    expect(scopes.has("/plants/new")).toBe(true);
  });

  it("hides Luffy only for the dismissed screen and restores him on screen change", () => {
    const homeScope = getLuffyDismissScopeKey("/", "today_due");
    const plantsScope = getLuffyDismissScopeKey("/plants", "plants_list");
    const settingsScope = getLuffyDismissScopeKey("/settings", "settings");

    expect(isLuffyTemporarilyHidden(null, homeScope)).toBe(false);
    expect(isLuffyTemporarilyHidden(homeScope, homeScope)).toBe(true);
    expect(isLuffyTemporarilyHidden(homeScope, plantsScope)).toBe(false);
    expect(isLuffyTemporarilyHidden(homeScope, settingsScope)).toBe(false);
  });

  it("removes the speech/hint bubble from LuffyStage and provides the X dismiss button", () => {
    const stageSource = fs.readFileSync(
      path.join(process.cwd(), "src/components/LuffyStage.tsx"),
      "utf8"
    );

    expect(stageSource).not.toContain("getLuffyHint");
    expect(stageSource).not.toContain("bubbleOpen");
    expect(stageSource).not.toContain('role="status"');

    expect(stageSource).toContain("Προσωρινή απόκρυψη Luffy");
    expect(stageSource).toContain("luffy-dismiss-btn");
    expect(stageSource).toContain("getLuffyDismissScopeKey");
    expect(stageSource).toContain("isLuffyTemporarilyHidden");
    expect(stageSource).toContain("playLuffySound");
    expect(stageSource).toContain("spawnParticles");
  });
});
