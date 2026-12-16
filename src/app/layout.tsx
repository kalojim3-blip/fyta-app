import type { Metadata, Viewport } from "next";
import { AppProvider } from "@/components/AppContext";
import { AuthGate } from "@/components/AuthGate";
import { LuffyStage } from "@/components/LuffyStage";
import { PwaRegister } from "@/components/PwaRegister";
import { ThemeMusicPlayer } from "@/components/ThemeMusicPlayer";
import "./globals.css";

export const metadata: Metadata = {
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
  maximumScale: 1,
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="el" data-theme="emerald" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Alegreya:wght@400;500;700&family=EB+Garamond:wght@600;700;800&family=Playpen+Sans:wght@600;700;800&family=Press+Start+2P&family=Ubuntu+Mono:wght@400;700&family=Ubuntu:wght@400;500;700&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">
        <PwaRegister />
        <div className="mx-auto min-h-dvh max-w-[460px] bg-[var(--bg-page)] shadow-2xl shadow-stone-900/15 sm:border-x-2 sm:border-[var(--ink-border)]/20">
          <AppProvider>
            <ThemeMusicPlayer />
            <AuthGate>{children}</AuthGate>
            <LuffyStage />
          </AppProvider>
        </div>
      </body>
    </html>
  );
}
