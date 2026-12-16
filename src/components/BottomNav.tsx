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
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-[460px] -translate-x-1/2 border-t-2 border-[var(--ink-border)]/25 bg-[var(--nav-bg)]/95 px-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md"
    >
      <div className="grid grid-cols-4 gap-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex min-h-[52px] flex-col items-center justify-center rounded-2xl px-1 py-1 text-xs font-bold transition ${
                item.active
                  ? "border-2 border-[var(--btn-primary-border)] bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] shadow-[0_3px_0_var(--nav-active-shadow)]"
                  : "border-2 border-transparent text-[var(--ink-secondary)] active:bg-[var(--surface-soft)]"
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" strokeWidth={item.active ? 2.5 : 2.1} />
                {item.badge !== null && (
                  <span className="absolute -right-3 -top-2 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-[var(--nav-bg)] bg-[var(--accent-warm)] px-1 text-[10px] font-extrabold text-white shadow-xs">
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
