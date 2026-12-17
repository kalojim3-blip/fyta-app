import type { Metadata, Viewport } from "next";
import { AppProvider } from "@/components/AppContext";
import { AuthGate } from "@/components/AuthGate";
import {
  DeferredLuffyStage,
  DeferredThemeMusicPlayer,
} from "@/components/DeferredEnhancements";
import { PwaRegister } from "@/components/PwaRegister";
import { ALL_FONT_VARIABLES } from "@/lib/fonts";
import { getAppBaseUrl } from "@/lib/notifications";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(getAppBaseUrl()),
  title: "Τα Φυτά μου",
  description: "Προσωπικός βοηθός ποτίσματος και φροντίδας φυτών",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Τα Φυτά μου",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#2D8A56",
};

const THEME_INIT_SCRIPT = `
try {
  var saved = localStorage.getItem("fyta_theme");
  if (
    saved === "emerald" ||
    saved === "amber" ||
    saved === "sky" ||
    saved === "retro" ||
    saved === "arcade" ||
    saved === "witcher"
  ) {
    document.documentElement.dataset.theme = saved;
  }
} catch (e) {}
`;

const INSTALL_PROMPT_INIT_SCRIPT = `
window.__fytaDeferredInstallPrompt = null;
window.addEventListener("beforeinstallprompt", function (e) {
  e.preventDefault();
  window.__fytaDeferredInstallPrompt = e;
  window.dispatchEvent(new Event("fyta:install-prompt-ready"));
});
window.addEventListener("appinstalled", function () {
  window.__fytaDeferredInstallPrompt = null;
  window.dispatchEvent(new Event("fyta:app-installed"));
});
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="el"
      data-theme="emerald"
      className={ALL_FONT_VARIABLES}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: INSTALL_PROMPT_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">
        <PwaRegister />
        <div className="mx-auto min-h-dvh max-w-[460px] bg-[var(--bg-page)] shadow-2xl shadow-stone-900/15 sm:border-x-2 sm:border-[var(--ink-border)]/20">
          <AppProvider>
            <DeferredThemeMusicPlayer />
            <AuthGate>{children}</AuthGate>
            <DeferredLuffyStage />
          </AppProvider>
        </div>
      </body>
    </html>
  );
}
