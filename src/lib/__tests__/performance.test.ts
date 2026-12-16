import { describe, expect, it } from "vitest";
import { evaluateDevicePerf } from "@/lib/device-perf";
import { buildPlantPhotoUrl, isValidPlantPhotoPath } from "@/lib/plants-server";

describe("Device performance adaptation (1A) and stable photo URLs", () => {
  it("adapts Luffy safely for budget/older phones such as Galaxy A04s (<=4 GB RAM / <=4 cores)", () => {
    const budget = evaluateDevicePerf({
      deviceMemoryGb: 3,
      hardwareConcurrency: 4,
      saveData: false,
      effectiveType: "4g",
    });

    expect(budget.isLowEndDevice).toBe(true);
    expect(budget.isConstrainedNetwork).toBe(false);
    expect(budget.luffyFrameIntervalMs).toBe(50);
    expect(budget.luffyAllowCardJump).toBe(false);
    expect(budget.luffyMaxDpr).toBe(1.25);
    expect(budget.luffyMountDelayMs).toBe(650);
  });

  it("detects mobile Save-Data or slow 3G/2G networks to save megabytes", () => {
    const saveDataProfile = evaluateDevicePerf({
      deviceMemoryGb: 8,
      hardwareConcurrency: 8,
      saveData: true,
      effectiveType: "4g",
    });

    expect(saveDataProfile.isConstrainedNetwork).toBe(true);
    expect(saveDataProfile.luffyAllowCardJump).toBe(false);
    expect(saveDataProfile.luffyMountDelayMs).toBe(900);

    const slowNetProfile = evaluateDevicePerf({
      deviceMemoryGb: 6,
      hardwareConcurrency: 8,
      effectiveType: "3g",
    });
    expect(slowNetProfile.isConstrainedNetwork).toBe(true);
    expect(slowNetProfile.luffyFrameIntervalMs).toBe(50);
  });

  it("keeps full 30fps and card jumping on modern phones", () => {
    const modern = evaluateDevicePerf({
      deviceMemoryGb: 8,
      hardwareConcurrency: 8,
      saveData: false,
      effectiveType: "4g",
      prefersReducedMotion: false,
    });

    expect(modern.isLowEndDevice).toBe(false);
    expect(modern.isConstrainedNetwork).toBe(false);
    expect(modern.luffyFrameIntervalMs).toBe(32);
    expect(modern.luffyAllowCardJump).toBe(true);
    expect(modern.luffyMaxDpr).toBe(2);
    expect(modern.luffyMountDelayMs).toBe(350);
  });

  it("validates plant photo paths and builds stable cacheable URLs", () => {
    expect(isValidPlantPhotoPath("plants/abc-123.jpg")).toBe(true);
    expect(isValidPlantPhotoPath("plants/photo_1.webp")).toBe(true);
    expect(isValidPlantPhotoPath("plants/test.PNG")).toBe(true);

    expect(isValidPlantPhotoPath("../secret.jpg")).toBe(false);
    expect(isValidPlantPhotoPath("plants/../secret.jpg")).toBe(false);
    expect(isValidPlantPhotoPath("other/abc.jpg")).toBe(false);
    expect(isValidPlantPhotoPath("plants/sub/abc.jpg")).toBe(false);
    expect(isValidPlantPhotoPath("plants/abc.exe")).toBe(false);

    expect(buildPlantPhotoUrl(null)).toBeNull();
    expect(buildPlantPhotoUrl("plants/abc-123.jpg")).toBe(
      "/api/plants/photo?p=plants%2Fabc-123.jpg"
    );
    expect(buildPlantPhotoUrl("https://example.com/plant.jpg")).toBe(
      "https://example.com/plant.jpg"
    );
    expect(buildPlantPhotoUrl("../bad.jpg")).toBeNull();
  });
});
