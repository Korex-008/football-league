"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Heart,
  Bell,
  Download,
  RefreshCw,
  Wifi,
  WifiOff,
  Trash2,
  Smartphone,
  CheckCircle2,
} from "lucide-react";
import { usePwa } from "@/components/pwa/PwaProvider";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { MatchCard, type MatchCardItem } from "@/components/ui/MatchCard";
import {
  getFavouriteTeamSlug,
  setFavouriteTeamSlug,
  getMatchReminders,
  toggleMatchReminder,
  type StoredMatchReminder,
} from "@/lib/offline-queue";
import { downloadMatchIcs } from "@/lib/pdf-export";
import { formatDateTime } from "@/lib/utils";

interface SupportersClientProps {
  teams: Array<{
    id: number;
    name: string;
    shortName: string;
    slug: string;
    logoUrl: string | null;
    primaryColor: string;
    secondaryColor: string;
  }>;
  upcomingMatches: MatchCardItem[];
  competitionId: number | null;
  competitionName: string;
}

export function SupportersClient({
  teams,
  upcomingMatches,
  competitionId,
  competitionName,
}: SupportersClientProps) {
  const { isOnline, isStandalone, promptInstall, queuedCount, syncQueueNow, swRegistered } = usePwa();
  const [favSlug, setFavSlug] = useState<string | null>(null);
  const [reminders, setReminders] = useState<StoredMatchReminder[]>([]);
  const [notifPerm, setNotifPerm] = useState<string>("default");
  const [cachedPages, setCachedPages] = useState<string[]>([]);

  useEffect(() => {
    setFavSlug(getFavouriteTeamSlug());
    setReminders(getMatchReminders());
    if (typeof Notification !== "undefined") {
      setNotifPerm(Notification.permission);
    }

    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      const channel = new MessageChannel();
      channel.port1.onmessage = (event) => {
        if (Array.isArray(event.data?.urls)) {
          setCachedPages(event.data.urls);
        }
      };
      navigator.serviceWorker.controller.postMessage({ type: "GET_CACHED_PAGES" }, [channel.port2]);
    }
  }, []);

  const favTeam = teams.find((t) => t.slug === favSlug) ?? null;
  const favMatches = favTeam
    ? upcomingMatches.filter((m) => m.homeTeam.id === favTeam.id || m.awayTeam.id === favTeam.id)
    : [];

  const handleSelectFav = (slug: string) => {
    const next = favSlug === slug ? null : slug;
    setFavouriteTeamSlug(next);
    setFavSlug(next);
  };

  const requestPushPermission = async () => {
    if (typeof Notification === "undefined") return;
    const res = await Notification.requestPermission();
    setNotifPerm(res);
  };

  return (
    <div className="space-y-8">
      {/* PWA & Offline Status Card */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Connectivity
            </span>
            {isOnline ? (
              <Wifi className="h-4 w-4 text-emerald-600" />
            ) : (
              <WifiOff className="h-4 w-4 text-amber-500" />
            )}
          </div>
          <p className="mt-2 font-display text-lg font-extrabold text-slate-900 dark:text-white">
            {isOnline ? "Online & Live" : "Offline (Cached)"}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Service Worker: {swRegistered ? "Active" : "Registering..."} • {cachedPages.length} public pages cached
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Offline Vote Queue
            </span>
            <RefreshCw className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900 dark:text-white">
            {queuedCount}
          </p>
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
            <span>Safe supporter actions only</span>
            {queuedCount > 0 && isOnline && (
              <button
                type="button"
                onClick={() => void syncQueueNow()}
                className="font-semibold text-emerald-600 hover:underline"
              >
                Sync now
              </button>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-500/30 bg-[#0B1120] p-5 text-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Install App (PWA)
            </span>
            <Smartphone className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-xs text-slate-300">
            {isStandalone
              ? "Running in standalone app mode!"
              : "Install on Android, iOS, tablet, or desktop for instant full-screen access."}
          </p>
          {!isStandalone && (
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <Download className="h-3.5 w-3.5" /> Install / iOS Guide
            </button>
          )}
        </div>
      </div>

      {/* Favourite Team Picker */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-slate-900 dark:text-white">
          <Heart className="h-4 w-4 text-rose-500" />
          Select Your Favourite Team
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Stored privately on your device to surface your team&apos;s next fixtures right away.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {teams.map((t) => {
            const active = t.slug === favSlug;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelectFav(t.slug)}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-left text-xs font-semibold transition ${
                  active
                    ? "border-rose-500 bg-rose-50 text-rose-800 ring-2 ring-rose-500/20 dark:bg-rose-950/40 dark:text-rose-200"
                    : "border-slate-200 hover:border-emerald-400 dark:border-slate-800"
                }`}
              >
                <TeamBadge
                  name={t.name}
                  shortName={t.shortName}
                  logoUrl={t.logoUrl}
                  primaryColor={t.primaryColor}
                  secondaryColor={t.secondaryColor}
                  size="sm"
                />
                <span className="truncate">{t.name.replace(" (Sample)", "")}</span>
              </button>
            );
          })}
        </div>

        {favTeam && (
          <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Upcoming Matches for {favTeam.name.replace(" (Sample)", "")}
              </h3>
              <Link
                href={`/teams/${favTeam.slug}`}
                className="text-xs font-semibold text-emerald-600 hover:underline"
              >
                Open team profile →
              </Link>
            </div>
            {favMatches.length === 0 ? (
              <p className="text-xs text-slate-500">No upcoming matches scheduled for your team.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {favMatches.map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Reminders & Optional Push Notifications */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-slate-900 dark:text-white">
              <Bell className="h-4 w-4 text-emerald-600" />
              Saved Match Reminders ({reminders.length})
            </h2>
            {notifPerm !== "granted" ? (
              <button
                type="button"
                onClick={() => void requestPushPermission()}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 dark:border-slate-700"
              >
                Enable Browser Alerts
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                <CheckCircle2 className="h-3.5 w-3.5" /> Alerts allowed
              </span>
            )}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Browser push notifications are completely optional. You can always export any match reminder as an `.ics` calendar event.
          </p>

          {reminders.length === 0 ? (
            <p className="mt-5 rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
              No saved reminders yet. Tap &ldquo;Remind me&rdquo; on any fixture in{" "}
              <Link href="/fixtures" className="font-semibold text-emerald-600 underline">
                Fixtures
              </Link>
              .
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {reminders.map((r) => (
                <li
                  key={r.matchId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div>
                    <Link href={`/matches/${r.matchId}`} className="font-bold hover:text-emerald-600">
                      {r.label}
                    </Link>
                    <p className="font-mono text-[10px] text-slate-500">
                      {formatDateTime(r.kickoffAt)} • {r.venue}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        downloadMatchIcs({
                          id: r.matchId,
                          homeTeam: r.label.split(" vs ")[0] || "Home",
                          awayTeam: r.label.split(" vs ")[1] || "Away",
                          kickoffAt: r.kickoffAt,
                          venue: r.venue,
                          competition: competitionName,
                        })
                      }
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold dark:border-slate-700 dark:bg-slate-900"
                    >
                      .ics
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove reminder for ${r.label}`}
                      onClick={() => {
                        const res = toggleMatchReminder(r);
                        setReminders(res.all);
                      }}
                      className="rounded-md p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Downloadable Competition Sheets */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-slate-900 dark:text-white">
            <Download className="h-4 w-4 text-emerald-600" />
            Downloadable Schedules &amp; Tables
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Lightweight CSV spreadsheets suitable for low-data mobile downloads and offline viewing.
          </p>
          <div className="mt-4 space-y-2.5">
            <a
              href={`/api/public/exports?type=standings${competitionId ? `&competitionId=${competitionId}` : ""}`}
              className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-xs font-semibold hover:border-emerald-500 dark:border-slate-800"
            >
              <span>Official League Standings (CSV)</span>
              <Download className="h-4 w-4 text-emerald-600" />
            </a>
            <a
              href={`/api/public/exports?type=fixtures${competitionId ? `&competitionId=${competitionId}` : ""}`}
              className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-xs font-semibold hover:border-emerald-500 dark:border-slate-800"
            >
              <span>Complete Fixtures &amp; Results List (CSV)</span>
              <Download className="h-4 w-4 text-emerald-600" />
            </a>
            <a
              href={`/api/public/exports?type=stats${competitionId ? `&competitionId=${competitionId}` : ""}`}
              className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-xs font-semibold hover:border-emerald-500 dark:border-slate-800"
            >
              <span>Player Statistics &amp; Golden Boot (CSV)</span>
              <Download className="h-4 w-4 text-emerald-600" />
            </a>
          </div>
          <p className="mt-4 text-[11px] text-slate-500">
            Need PDF printouts? Use the &ldquo;PDF&rdquo; buttons inside{" "}
            <Link href="/standings" className="text-emerald-600 underline">Standings</Link>,{" "}
            <Link href="/fixtures" className="text-emerald-600 underline">Fixtures</Link>,{" "}
            <Link href="/statistics" className="text-emerald-600 underline">Stats</Link>, or any{" "}
            <Link href="/teams" className="text-emerald-600 underline">Team Profile</Link>.
          </p>
        </div>
      </section>
    </div>
  );
}
