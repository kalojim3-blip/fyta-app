import type { Metadata, Viewport } from "next";
import { AppProvider } from "@/components/AppContext";
import { AuthGate } from "@/components/AuthGate";
import { PwaRegister } from "@/components/PwaRegister";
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
  themeColor: "#047857",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="el">
      <body className="min-h-dvh antialiased">
        <PwaRegister />
        <div className="mx-auto min-h-dvh max-w-[460px] bg-[#F4F6F5] shadow-xl shadow-stone-900/10">
          <AppProvider>
            <AuthGate>{children}</AuthGate>
          </AppProvider>
        </div>
      </body>
    </html>
  );
}
