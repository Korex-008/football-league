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

  return (
    <header className="no-print sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B1120]/90">
      {/* Optional PWA Announcement banner configured by Super Admin */}
      {branding.pwaAnnouncement && branding.pwaAnnouncement.trim().length > 0 && (
        <div className="bg-emerald-700 px-4 py-1.5 text-center text-xs font-medium text-white">
          {branding.pwaAnnouncement}
        </div>
      )}

      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Configurable Brand Crest & Name */}
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 focus:outline-none"
          aria-label={`${branding.competitionName} home`}
        >
          {branding.logoUrl ? (
            <img
              src={branding.logoUrl}
              alt={`${branding.competitionName} logo`}
              className="h-9 w-9 shrink-0 rounded-xl object-contain border border-slate-200 dark:border-slate-700 bg-white p-0.5"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B1120] text-emerald-400 ring-1 ring-emerald-500/40 dark:bg-emerald-600/20">
              <Shield className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0 leading-tight">
            <span className="block truncate font-display text-sm font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-[15px]">
              {branding.competitionName}
            </span>
            <span className="hidden truncate text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 sm:block">
              {branding.departmentName}
            </span>
          </div>
        </Link>

        {/* Primary Public Navigation — strictly zero private portal links */}
        <nav
          aria-label="Main competition navigation"
          className="hidden items-center gap-1 lg:flex"
        >
          {PUBLIC_NAV.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors whitespace-nowrap",
                  active
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Subtle Utility Actions */}
        <div className="flex items-center gap-1.5">
          <Link
            href="/supporters"
            title="Supporter Hub (Favourites, Reminders & Polls)"
            aria-label="Supporter Hub"
            className={cn(
              "inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors",
              pathname === "/supporters"
                ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                : "border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            )}
          >
            <Heart className="h-4 w-4" />
          </Link>

          <button
            type="button"
            onClick={toggleLowData}
            title={lowData ? "Disable Low-Data Mode" : "Enable Low-Data Mode"}
            aria-label={lowData ? "Disable Low-Data Mode" : "Enable Low-Data Mode"}
            aria-pressed={lowData}
            className={cn(
              "inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors",
              lowData
                ? "border-emerald-500 bg-emerald-600 text-white"
                : "border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            )}
          >
            <SignalLow className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {!isStandalone && (
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#0B1120] px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Install App</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 lg:hidden dark:border-slate-800 dark:text-slate-200"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden dark:border-slate-800 dark:bg-[#0B1120]"
        >
          <div className="grid grid-cols-2 gap-1.5">
            {PUBLIC_NAV.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors",
                    active
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                      : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/supporters"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Supporters
            </Link>
          </div>
          {!isStandalone && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                void promptInstall();
              }}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              <Download className="h-4 w-4" />
              Install Competition PWA
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
