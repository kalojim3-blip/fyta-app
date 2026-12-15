"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Droplets, PlusCircle, Settings, Sprout } from "lucide-react";
import { useAppContext } from "./AppContext";

export function BottomNav() {
  const pathname = usePathname();
  const { dueCount } = useAppContext();

  const items = [
    {
      href: "/",
      label: "Σήμερα",
      icon: Droplets,
      active: pathname === "/",
      badge: dueCount > 0 ? dueCount : null,
    },
    {
      href: "/plants",
      label: "Φυτά",
      icon: Sprout,
      active:
        pathname === "/plants" ||
        (pathname.startsWith("/plants/") && pathname !== "/plants/new"),
      badge: null,
    },
    {
      href: "/plants/new",
      label: "Νέο",
      icon: PlusCircle,
      active: pathname === "/plants/new",
      badge: null,
    },
    {
      href: "/settings",
      label: "Ρυθμίσεις",
      icon: Settings,
      active: pathname === "/settings",
      badge: null,
    },
  ];

  return (
    <nav
      aria-label="Κύρια πλοήγηση"
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-[460px] -translate-x-1/2 border-t border-[#DCE5E0] bg-white/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-md"
    >
      <div className="grid grid-cols-4 gap-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex min-h-[52px] flex-col items-center justify-center rounded-2xl px-1 py-1 text-xs font-semibold transition ${
                item.active
                  ? "bg-gradient-to-r from-[#059669] to-[#0D9488] text-white shadow-sm shadow-emerald-700/25"
                  : "text-[#52635A] active:bg-[#EAF1EE]"
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" strokeWidth={item.active ? 2.4 : 2} />
                {item.badge !== null && (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C2410C] px-1 text-[10px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="mt-0.5">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
