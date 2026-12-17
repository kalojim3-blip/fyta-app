import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildAndroidChromeIntentUrl,
  detectBrowserInstallEnvironment,
  detectIsStandalone,
  resolveInstallCardMode,
  shouldShowPostRegisterInstallPrompt,
} from "@/lib/pwa-install";

describe("Phase 19 — 1-Tap PWA Install & Android In-App Browser", () => {
  it("detects Android in-app browsers accurately", () => {
    const messengerUa =
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36 [FBAN/MessengerForAndroid;FBAV/465.0.0.10.108;]";
    expect(detectBrowserInstallEnvironment(messengerUa)).toEqual({
      isAndroid: true,
      isIos: false,
      isInApp: true,
      isAndroidInApp: true,
      inAppName: "Messenger",
    });

    const instagramUa =
      "Mozilla/5.0 (Linux; Android 13; SM-A546B) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.0.0 Mobile Safari/537.36 Instagram 336.0.0.35.90 Android";
    expect(detectBrowserInstallEnvironment(instagramUa)).toEqual({
      isAndroid: true,
      isIos: false,
      isInApp: true,
      isAndroidInApp: true,
      inAppName: "Instagram",
    });

    const facebookUa =
      "Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36 [FBAN/FB4A;FBAV/460.0.0.30.109;]";
    expect(detectBrowserInstallEnvironment(facebookUa)).toEqual({
      isAndroid: true,
      isIos: false,
      isInApp: true,
      isAndroidInApp: true,
      inAppName: "Facebook",
    });

    const viberUa =
      "Mozilla/5.0 (Linux; Android 12; Redmi Note 11) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 Viber/22.0.0.0";
    expect(detectBrowserInstallEnvironment(viberUa)).toEqual({
      isAndroid: true,
      isIos: false,
      isInApp: true,
      isAndroidInApp: true,
      inAppName: "Viber",
    });

    const webviewUa =
      "Mozilla/5.0 (Linux; Android 13; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/125.0.0.0 Mobile Safari/537.36";
    expect(detectBrowserInstallEnvironment(webviewUa)).toEqual({
      isAndroid: true,
      isIos: false,
      isInApp: true,
      isAndroidInApp: true,
      inAppName: "WebView",
    });
  });

  it("distinguishes standard Android Chrome, iOS, iPadOS, and Desktop", () => {
    const androidChrome =
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
    expect(detectBrowserInstallEnvironment(androidChrome)).toEqual({
      isAndroid: true,
      isIos: false,
      isInApp: false,
      isAndroidInApp: false,
      inAppName: null,
    });

    const iphoneSafari =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
    expect(detectBrowserInstallEnvironment(iphoneSafari)).toEqual({
      isAndroid: false,
      isIos: true,
      isInApp: false,
      isAndroidInApp: false,
      inAppName: null,
    });

    const iosInstagram =
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 Instagram 330.0.0.20.92";
    expect(detectBrowserInstallEnvironment(iosInstagram)).toEqual({
      isAndroid: false,
      isIos: true,
      isInApp: true,
      isAndroidInApp: false,
      inAppName: "Instagram",
    });

    const ipadDesktopUa =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15";
    expect(detectBrowserInstallEnvironment(ipadDesktopUa, 5)).toEqual({
      isAndroid: false,
      isIos: true,
      isInApp: false,
      isAndroidInApp: false,
      inAppName: null,
    });

    const desktopChrome =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
    expect(detectBrowserInstallEnvironment(desktopChrome, 0)).toEqual({
      isAndroid: false,
      isIos: false,
      isInApp: false,
      isAndroidInApp: false,
      inAppName: null,
    });
  });

  it("builds valid Android Chrome intent URLs and rejects unsafe schemes", () => {
    const url = buildAndroidChromeIntentUrl(
      "https://fyta-app.vercel.app/invite?from=%CE%94%CE%B7%CE%BC%CE%AE%CF%84%CF%81%CE%B7%CF%82"
    );
    expect(url).toBe(
      "intent://fyta-app.vercel.app/invite?from=%CE%94%CE%B7%CE%BC%CE%AE%CF%84%CF%81%CE%B7%CF%82#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Ffyta-app.vercel.app%2Finvite%3Ffrom%3D%25CE%2594%25CE%25B7%25CE%25BC%25CE%25AE%25CF%2584%25CF%2581%25CE%25B7%25CF%2582;end"
    );

    const httpUrl = buildAndroidChromeIntentUrl("http://localhost:3000/invite#top");
    expect(httpUrl).toBe(
      "intent://localhost:3000/invite#top#Intent;scheme=http;package=com.android.chrome;S.browser_fallback_url=http%3A%2F%2Flocalhost%3A3000%2Finvite%23top;end"
    );

    expect(buildAndroidChromeIntentUrl("")).toBeNull();
    expect(buildAndroidChromeIntentUrl("javascript:alert(1)")).toBeNull();
    expect(buildAndroidChromeIntentUrl("not-a-valid-url")).toBeNull();
  });

  it("detects standalone mode across Android TWA, display-mode, and iOS", () => {
    expect(detectIsStandalone({ matchMediaStandalone: true })).toBe(true);
    expect(detectIsStandalone({ matchMediaFullscreen: true })).toBe(true);
    expect(detectIsStandalone({ navigatorStandalone: true })).toBe(true);
    expect(
      detectIsStandalone({ referrer: "android-app://com.android.chrome" })
    ).toBe(true);
    expect(
      detectIsStandalone({
        matchMediaStandalone: false,
        matchMediaFullscreen: false,
        navigatorStandalone: false,
        referrer: "https://fyta-app.vercel.app/",
      })
    ).toBe(false);
  });

  it("resolves post-registration install prompt and Settings install card modes", () => {
    expect(
      shouldShowPostRegisterInstallPrompt({
        isInstalled: true,
        hasNativePrompt: true,
        isIos: false,
        isAndroidInApp: false,
      })
    ).toBe(false);

    expect(
      shouldShowPostRegisterInstallPrompt({
        isInstalled: false,
        hasNativePrompt: true,
        isIos: false,
        isAndroidInApp: false,
      })
    ).toBe(true);

    expect(
      shouldShowPostRegisterInstallPrompt({
        isInstalled: false,
        hasNativePrompt: false,
        isIos: true,
        isAndroidInApp: false,
      })
    ).toBe(true);

    expect(
      shouldShowPostRegisterInstallPrompt({
        isInstalled: false,
        hasNativePrompt: false,
        isIos: false,
        isAndroidInApp: true,
      })
    ).toBe(true);

    expect(
      shouldShowPostRegisterInstallPrompt({
        isInstalled: false,
        hasNativePrompt: false,
        isIos: false,
        isAndroidInApp: false,
      })
    ).toBe(false);

    expect(
      resolveInstallCardMode({
        isInstalled: true,
        hasNativePrompt: true,
        isIos: true,
        isAndroidInApp: true,
      })
    ).toBe("installed");

    expect(
      resolveInstallCardMode({
        isInstalled: false,
        hasNativePrompt: true,
        isIos: false,
        isAndroidInApp: false,
      })
    ).toBe("native_prompt");

    expect(
      resolveInstallCardMode({
        isInstalled: false,
        hasNativePrompt: false,
        isIos: false,
        isAndroidInApp: true,
      })
    ).toBe("android_in_app");

    expect(
      resolveInstallCardMode({
        isInstalled: false,
        hasNativePrompt: false,
        isIos: true,
        isAndroidInApp: false,
      })
    ).toBe("ios_guide");

    expect(
      resolveInstallCardMode({
        isInstalled: false,
        hasNativePrompt: false,
        isIos: false,
        isAndroidInApp: false,
      })
    ).toBe("manual_hint");
  });

  it("includes early install prompt capture, manifest updates, and UI hooks", () => {
    const layoutSource = fs.readFileSync(
      path.join(process.cwd(), "src/app/layout.tsx"),
      "utf8"
    );
    expect(layoutSource).toContain("beforeinstallprompt");
    expect(layoutSource).toContain("__fytaDeferredInstallPrompt");
    expect(layoutSource).toContain("e.preventDefault()");

    const manifestRaw = fs.readFileSync(
      path.join(process.cwd(), "public/manifest.webmanifest"),
      "utf8"
    );
    const manifest = JSON.parse(manifestRaw) as {
      id?: string;
      icons?: Array<{ purpose?: string }>;
    };
    expect(manifest.id).toBe("/");
    expect(manifest.icons?.some((i) => i.purpose === "any")).toBe(true);
    expect(manifest.icons?.some((i) => i.purpose === "maskable")).toBe(true);

    const settingsSource = fs.readFileSync(
      path.join(process.cwd(), "src/app/settings/page.tsx"),
      "utf8"
    );
    expect(settingsSource).toContain("InstallAppCard");
  });
});
