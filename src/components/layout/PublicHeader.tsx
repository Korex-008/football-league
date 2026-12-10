"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  Sun,
  Moon,
  Download,
  SignalLow,
  Heart,
  Shield,
} from "lucide-react";
import { usePwa } from "@/components/pwa/PwaProvider";
import type { BrandingSettings } from "@/lib/constants";
import { cn } from "@/lib/utils";

const PUBLIC_NAV = [
  { href: "/", label: "Home" },
  { href: "/fixtures", label: "Fixtures" },
  { href: "/standings", label: "Standings" },
  { href: "/teams", label: "Teams" },
  { href: "/statistics", label: "Stats" },
  { href: "/compare", label: "Compare" },
  { href: "/news", label: "News" },
  { href: "/archives", label: "Archives" },
];

export function PublicHeader({ branding }: { branding: BrandingSettings }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const {
    theme,
    toggleTheme,
    lowData,
    toggleLowData,
    isStandalone,
    promptInstall,
  } = usePwa();

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  const iconBtn =
    "inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-200 transition-colors hover:bg-white/15 hover:text-white";

  return (
    <header className="no-print sticky top-0 z-50 border-b border-white/10 bg-slate-950/80 text-white backdrop-blur-xl">
      {branding.pwaAnnouncement && branding.pwaAnnouncement.trim().length > 0 && (
        <div className="bg-amber-300 px-4 py-1.5 text-center text-sm font-semibold text-slate-950">
          {branding.pwaAnnouncement}
        </div>
      )}

      <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-3 focus:outline-none"
          aria-label={`${branding.competitionName} home`}
        >
          {branding.logoUrl ? (
            <img
              src={branding.logoUrl}
              alt={`${branding.competitionName} logo`}
              className="h-11 w-11 shrink-0 rounded-xl bg-white object-contain p-1 ring-1 ring-white/20"
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 shadow-lg shadow-amber-500/20">
              <Shield className="h-6 w-6" />
            </div>
          )}
          <div className="min-w-0 leading-none">
            <span className="block truncate font-display text-2xl font-extrabold uppercase text-white">
              {branding.competitionName}
            </span>
            <span className="mt-1 hidden truncate text-xs text-slate-400 sm:block">
              {branding.departmentName}
            </span>
          </div>
        </Link>

        <nav aria-label="Main competition navigation" className="hidden items-center gap-1 lg:flex">
          {PUBLIC_NAV.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative whitespace-nowrap px-3.5 py-2 text-sm font-semibold transition-colors",
                  active ? "text-white" : "text-slate-400 hover:text-white"
                )}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-3.5 -bottom-[13px] h-[3px] rounded-full bg-amber-300" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/supporters"
            title="Supporter Hub (Favourites, Reminders & Polls)"
            aria-label="Supporter Hub"
            className={cn(iconBtn, pathname === "/supporters" && "border-amber-300/60 bg-amber-300/15 text-amber-200")}
          >
            <Heart className="h-4 w-4" />
          </Link>

          <button
            type="button"
            onClick={toggleLowData}
            title={lowData ? "Disable Low-Data Mode" : "Enable Low-Data Mode"}
            aria-label={lowData ? "Disable Low-Data Mode" : "Enable Low-Data Mode"}
            aria-pressed={lowData}
            className={cn(iconBtn, lowData && "border-amber-300/60 bg-amber-300 text-slate-950 hover:bg-amber-200 hover:text-slate-950")}
          >
            <SignalLow className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className={iconBtn}
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {!isStandalone && (
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-300 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-200 sm:inline-flex"
            >
              <Download className="h-4 w-4" />
              <span>Install app</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            className={cn(iconBtn, "lg:hidden")}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-white/10 bg-slate-950 px-4 py-4 lg:hidden"
        >
          <div className="grid grid-cols-2 gap-2">
            {[...PUBLIC_NAV, { href: "/supporters", label: "Supporters" }].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "rounded-xl px-4 py-3 font-display text-xl font-bold uppercase transition-colors",
                  isActive(item.href)
                    ? "bg-amber-300 text-slate-950"
                    : "bg-white/5 text-slate-200 hover:bg-white/10"
                )}
              >
                {item.label}
              </Link>
            ))}
          </div>
          {!isStandalone && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                void promptInstall();
              }}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold text-white hover:bg-white/15"
            >
              <Download className="h-4 w-4" />
              Install the app
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
