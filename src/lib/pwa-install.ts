export type InstallPromptOutcome = "accepted" | "dismissed";

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: InstallPromptOutcome;
    platform: string;
  }>;
  prompt(): Promise<void>;
}

declare global {
  interface Window {
    __fytaDeferredInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

export type InAppBrowserName =
  | "Messenger"
  | "Instagram"
  | "Facebook"
  | "Viber"
  | "TikTok"
  | "WebView"
  | null;

export interface BrowserInstallEnvironment {
  isAndroid: boolean;
  isIos: boolean;
  isInApp: boolean;
  isAndroidInApp: boolean;
  inAppName: InAppBrowserName;
}

export type InstallCardMode =
  | "installed"
  | "native_prompt"
  | "android_in_app"
  | "ios_in_app"
  | "ios_guide"
  | "manual_hint";

/**
 * Εντοπίζει το περιβάλλον περιήγησης (Android / iOS / in-app browser όπως Messenger ή Instagram).
 */
export function detectBrowserInstallEnvironment(
  userAgent: string,
  maxTouchPoints?: number
): BrowserInstallEnvironment {
  const ua = typeof userAgent === "string" ? userAgent : "";
  const isAndroid = /Android/i.test(ua);
  const isIos =
    /iPhone|iPad|iPod/i.test(ua) ||
    (typeof maxTouchPoints === "number" && maxTouchPoints > 1 && /Macintosh/i.test(ua));

  let inAppName: InAppBrowserName = null;
  if (/FBAN\/Messenger|MessengerForAndroid|MessengeriOS|FB_IAB\/MESSENGER|Orca-Android/i.test(ua)) {
    inAppName = "Messenger";
  } else if (/Instagram/i.test(ua)) {
    inAppName = "Instagram";
  } else if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) {
    inAppName = "Facebook";
  } else if (/Viber/i.test(ua)) {
    inAppName = "Viber";
  } else if (/BytedanceWebview|Musical_ly|TikTok/i.test(ua)) {
    inAppName = "TikTok";
  } else if (isAndroid && /\bwv\b|; wv\)/i.test(ua)) {
    inAppName = "WebView";
  }

  const isInApp = inAppName !== null;
  const isAndroidInApp = isAndroid && isInApp;

  return {
    isAndroid,
    isIos,
    isInApp,
    isAndroidInApp,
    inAppName,
  };
}

/**
 * Κατασκευάζει Android intent URL για άμεσο άνοιγμα στον κανονικό Chrome.
 */
export function buildAndroidChromeIntentUrl(rawUrl: string): string | null {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    const scheme = parsed.protocol.slice(0, -1);
    const fallbackUrl = encodeURIComponent(parsed.toString());
    return `intent://${parsed.host}${parsed.pathname}${parsed.search}${parsed.hash}#Intent;scheme=${scheme};package=com.android.chrome;S.browser_fallback_url=${fallbackUrl};end`;
  } catch {
    return null;
  }
}

export function detectIsStandalone(params: {
  matchMediaStandalone?: boolean;
  matchMediaFullscreen?: boolean;
  navigatorStandalone?: boolean;
  referrer?: string;
}): boolean {
  if (params.matchMediaStandalone || params.matchMediaFullscreen) {
    return true;
  }
  if (params.navigatorStandalone === true) {
    return true;
  }
  if (typeof params.referrer === "string" && params.referrer.startsWith("android-app://")) {
    return true;
  }
  return false;
}

export function isAppInstalledStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const matchMediaStandalone =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  const matchMediaFullscreen =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: fullscreen)").matches;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const navigatorStandalone = nav?.standalone === true;
  const referrer = typeof document !== "undefined" ? document.referrer : "";

  return detectIsStandalone({
    matchMediaStandalone,
    matchMediaFullscreen,
    navigatorStandalone,
    referrer,
  });
}

export function shouldShowPostRegisterInstallPrompt(params: {
  isInstalled: boolean;
  hasNativePrompt: boolean;
  isIos: boolean;
  isAndroidInApp: boolean;
}): boolean {
  if (params.isInstalled) return false;
  return Boolean(params.hasNativePrompt || params.isIos || params.isAndroidInApp);
}

export function resolveInstallCardMode(params: {
  isInstalled: boolean;
  hasNativePrompt: boolean;
  isIos: boolean;
  isAndroidInApp: boolean;
  isIosInApp?: boolean;
}): InstallCardMode {
  if (params.isInstalled) return "installed";
  if (params.hasNativePrompt) return "native_prompt";
  if (params.isAndroidInApp) return "android_in_app";
  if (params.isIos && params.isIosInApp) return "ios_in_app";
  if (params.isIos) return "ios_guide";
  return "manual_hint";
}
