import React from "react";
import Link from "next/link";
import { Shield } from "lucide-react";
import {
  REQUIRED_FOOTER_DEDICATION,
  REQUIRED_FOOTER_POWERED_BY,
  type BrandingSettings,
} from "@/lib/constants";

/**
 * Public website footer.
 * Note: Strictly displays zero links to private administrative or coach portals.
 * Displays the exact mandatory branding statements verbatim.
 */
export function PublicFooter({ branding }: { branding: BrandingSettings }) {
  return (
    <footer className="no-print mt-20 border-t border-white/10 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3">
              {branding.logoUrl ? (
                <img
                  src={branding.logoUrl}
                  alt={branding.competitionName}
                  className="h-11 w-11 rounded-xl bg-white p-1 object-contain"
                />
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950">
                  <Shield className="h-5 w-5" />
                </div>
              )}
              <div>
                <p className="font-display text-3xl font-extrabold uppercase leading-none text-white">
                  {branding.competitionName}
                </p>
                <p className="mt-1 text-xs text-slate-400">{branding.institutionName}</p>
              </div>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
              {branding.tagline}. Designed as an installable, low-data Progressive Web App supporting
              verified digital player IDs, automatic standings, and live match updates across campus.
            </p>
            {branding.showSampleBanner && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1 text-[11px] text-slate-300">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Sample demonstration records are clearly labelled until official details are configured.
              </p>
            )}
          </div>

          <div>
            <h3 className="font-display text-xl font-bold uppercase text-white">
              Competition
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li>
                <Link href="/fixtures" className="text-slate-400 hover:text-amber-200 transition-colors">
                  Fixtures &amp; Results
                </Link>
              </li>
              <li>
                <Link href="/standings" className="text-slate-400 hover:text-amber-200 transition-colors">
                  League Standings
                </Link>
              </li>
              <li>
                <Link href="/teams" className="text-slate-400 hover:text-amber-200 transition-colors">
                  Registered Teams
                </Link>
              </li>
              <li>
                <Link href="/statistics" className="text-slate-400 hover:text-amber-200 transition-colors">
                  Leaderboards &amp; Stats
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-xl font-bold uppercase text-white">
              Media &amp; Fans
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li>
                <Link href="/news" className="text-slate-400 hover:text-amber-200 transition-colors">
                  News &amp; Announcements
                </Link>
              </li>
              <li>
                <Link href="/archives" className="text-slate-400 hover:text-amber-200 transition-colors">
                  Season Archives
                </Link>
              </li>
              <li>
                <Link href="/supporters" className="text-slate-400 hover:text-amber-200 transition-colors">
                  Supporter Hub &amp; Reminders
                </Link>
              </li>
              <li>
                <Link href="/offline" className="text-slate-400 hover:text-amber-200 transition-colors">
                  Offline &amp; Cached Access
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Exact Mandatory Branding Statements */}
        <div className="mt-10 flex flex-col gap-3 border-t border-slate-800/90 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-white">
            <span className="text-amber-300">{REQUIRED_FOOTER_DEDICATION}</span>
            <span className="hidden text-slate-600 sm:inline" aria-hidden="true">
              •
            </span>
            <span>{REQUIRED_FOOTER_POWERED_BY}</span>
          </div>
          <p className="text-[11px] text-slate-500">
            © {new Date().getFullYear()} {branding.competitionName}. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
