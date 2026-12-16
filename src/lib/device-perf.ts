export interface DevicePerfHints {
  deviceMemoryGb?: number;
  hardwareConcurrency?: number;
  saveData?: boolean;
  effectiveType?: string;
  prefersReducedMotion?: boolean;
}

export interface DevicePerfProfile {
  isLowEndDevice: boolean;
  isConstrainedNetwork: boolean;
  luffyFrameIntervalMs: number;
  luffyAllowCardJump: boolean;
  luffyMaxDpr: number;
  luffyMountDelayMs: number;
}

const DEFAULT_PERF_PROFILE: DevicePerfProfile = {
  isLowEndDevice: false,
  isConstrainedNetwork: false,
  luffyFrameIntervalMs: 32,
  luffyAllowCardJump: true,
  luffyMaxDpr: 2,
  luffyMountDelayMs: 350,
};

/**
 * Υπολογίζει προφίλ απόδοσης με βάση τη μνήμη, τους πυρήνες, το δίκτυο (Save-Data / 3G)
 * και την προτίμηση κίνησης, ώστε παλαιότερα/οικονομικά κινητά (π.χ. Galaxy A04s)
 * και συνδέσεις megabytes να λειτουργούν ομαλά.
 */
export function evaluateDevicePerf(hints: DevicePerfHints): DevicePerfProfile {
  const effective = typeof hints.effectiveType === "string"
    ? hints.effectiveType.toLowerCase()
    : "";

  const isConstrainedNetwork = Boolean(
    hints.saveData ||
      effective === "slow-2g" ||
      effective === "2g" ||
      effective === "3g"
  );

  const isLowEndDevice = Boolean(
    hints.prefersReducedMotion ||
      (typeof hints.deviceMemoryGb === "number" && hints.deviceMemoryGb <= 4) ||
      (typeof hints.hardwareConcurrency === "number" &&
        hints.hardwareConcurrency <= 4)
  );

  if (isLowEndDevice || isConstrainedNetwork) {
    return {
      isLowEndDevice,
      isConstrainedNetwork,
      luffyFrameIntervalMs: 50,
      luffyAllowCardJump: false,
      luffyMaxDpr: 1.25,
      luffyMountDelayMs: isConstrainedNetwork ? 900 : 650,
    };
  }

  return DEFAULT_PERF_PROFILE;
}

interface NavigatorWithHints extends Navigator {
  deviceMemory?: number;
  connection?: {
    saveData?: boolean;
    effectiveType?: string;
  };
}

export function detectBrowserDevicePerf(): DevicePerfProfile {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return DEFAULT_PERF_PROFILE;
  }

  const nav = navigator as NavigatorWithHints;
  const prefersReducedMotion = Boolean(
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );

  return evaluateDevicePerf({
    deviceMemoryGb:
      typeof nav.deviceMemory === "number" ? nav.deviceMemory : undefined,
    hardwareConcurrency:
      typeof nav.hardwareConcurrency === "number"
        ? nav.hardwareConcurrency
        : undefined,
    saveData: nav.connection?.saveData,
    effectiveType: nav.connection?.effectiveType,
    prefersReducedMotion,
  });
}
