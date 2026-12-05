"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, MapPin, Calendar, Radio, Trophy } from "lucide-react";
import { usePwa } from "@/components/pwa/PwaProvider";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { MatchStatusBadge, SamplePill } from "@/components/ui/StatusBadge";
import { formatKickoffTime, formatMatchDate } from "@/lib/utils";
import type { MatchCardItem } from "@/components/ui/MatchCard";

interface HomeHeroProps {
  competitionName: string;
  seasonName: string;
  departmentName: string;
  tagline: string;
  showSampleBanner: boolean;
  heroMatch: MatchCardItem | null;
  totalTeams: number;
  totalCompleted: number;
  totalGoals: number;
  liveCount: number;
}

export function HomeHeroScoreboard({
  competitionName,
  seasonName,
  departmentName,
  tagline,
  showSampleBanner,
  heroMatch: initialMatch,
  totalTeams,
  totalCompleted,
  totalGoals,
  liveCount,
}: HomeHeroProps) {
  const { lowData, isOnline } = usePwa();
  const [heroMatch, setHeroMatch] = useState<MatchCardItem | null>(initialMatch);
  const [sseConnected, setSseConnected] = useState(false);

  const isLive =
    heroMatch?.status === "live" || heroMatch?.status === "half_time";

  useEffect(() => {
    if (!heroMatch || !isLive || lowData || !isOnline) return;
    if (typeof EventSource === "undefined") return;

    const es = new EventSource(`/api/matches/${heroMatch.id}/stream`);
    es.onopen = () => setSseConnected(true);
    es.addEventListener("match_update", (ev) => {
      try {
        const update = JSON.parse((ev as MessageEvent).data);
        setHeroMatch((prev) =>
          prev
            ? {
                ...prev,
                status: update.status ?? prev.status,
                minute: update.minute ?? prev.minute,
                homeScore: update.homeScore ?? prev.homeScore,
                awayScore: update.awayScore ?? prev.awayScore,
              }
            : prev
        );
      } catch {
        // ignore parse errors
      }
    });
    es.onerror = () => setSseConnected(false);

    return () => {
      es.close();
      setSseConnected(false);
    };
  }, [heroMatch?.id, isLive, lowData, isOnline]);

  return (
    <section className="relative overflow-hidden bg-[#0B1120] text-white">
      {/* Stadium atmospheric photo (omitted when user enables Low-Data Mode) */}
      {!lowData && (
        <img
          src="/images/hero-stadium.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 mix-blend-luminosity"
        />
      )}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 70% 25%, rgba(16,185,129,0.22) 0%, rgba(11,17,32,0.88) 58%, rgba(7,11,20,0.98) 100%)",
        }}
      />

      <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          {/* Editorial Competition Overview */}
          <div className="lg:col-span-6 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                <Trophy className="h-3.5 w-3.5" />
                {seasonName}
              </span>
              {showSampleBanner && (
                <span className="inline-flex items-center rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-200">
                  Demo Sample Records
                </span>
              )}
            </div>

            <div>
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
                {competitionName}
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                {tagline}. Dedicated to the{" "}
                <span className="font-semibold text-emerald-300">{departmentName}</span>.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/fixtures"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-950/40 transition hover:bg-emerald-500"
              >
                Fixtures &amp; Results
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/standings"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-5 py-2.5 text-sm font-semibold text-slate-100 backdrop-blur transition hover:border-emerald-500/60 hover:bg-slate-800"
              >
                League Table
              </Link>
            </div>

            {/* Clean KPI Strip */}
            <div className="grid grid-cols-4 gap-3 border-t border-slate-800/90 pt-5 max-w-md">
              <div>
                <p className="font-mono text-xl font-extrabold text-white tabular-nums">{totalTeams}</p>
                <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">Teams</p>
              </div>
              <div>
                <p className="font-mono text-xl font-extrabold text-white tabular-nums">{totalCompleted}</p>
                <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">Played</p>
              </div>
              <div>
                <p className="font-mono text-xl font-extrabold text-emerald-400 tabular-nums">{totalGoals}</p>
                <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">Goals</p>
              </div>
              <div>
                <p className="font-mono text-xl font-extrabold text-rose-400 tabular-nums">{liveCount}</p>
                <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">Live</p>
              </div>
            </div>
          </div>

          {/* Broadcast Match Scoreboard Spotlight */}
          <div className="lg:col-span-6">
            {heroMatch ? (
              <div className="rounded-3xl border border-slate-700/80 bg-slate-950/75 p-5 shadow-2xl backdrop-blur-md sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
                  <div className="flex items-center gap-2 text-xs text-slate-300">
                    <span className="font-semibold text-white">{heroMatch.matchdayName}</span>
                    <span className="text-slate-600">•</span>
                    <span className="text-slate-400 truncate">
                      {heroMatch.competitionName?.replace(" (Sample)", "")}
                    </span>
                    {heroMatch.isSample && <SamplePill className="bg-slate-800 text-slate-300" />}
                  </div>
                  <div className="flex items-center gap-2">
                    {sseConnected && isLive && (
                      <span
                        title="Live SSE feed active"
                        className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400"
                      >
                        <Radio className="h-3 w-3" /> SYNC
                      </span>
                    )}
                    <MatchStatusBadge status={heroMatch.status} minute={heroMatch.minute} />
                  </div>
                </div>

                <div className="my-7 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
                  <Link
                    href={`/teams/${heroMatch.homeTeam.slug}`}
                    className="group flex flex-col items-center text-center"
                  >
                    <TeamBadge
                      name={heroMatch.homeTeam.name}
                      shortName={heroMatch.homeTeam.shortName}
                      logoUrl={heroMatch.homeTeam.logoUrl}
                      primaryColor={heroMatch.homeTeam.primaryColor}
                      secondaryColor={heroMatch.homeTeam.secondaryColor}
                      size="lg"
                      className="transition-transform group-hover:scale-105"
                    />
                    <span className="mt-3 font-display text-sm font-bold text-white group-hover:text-emerald-400 sm:text-base line-clamp-2">
                      {heroMatch.homeTeam.name.replace(" (Sample)", "")}
                    </span>
                    <span className="mt-0.5 text-[10px] uppercase tracking-wider text-slate-400">
                      Home
                    </span>
                  </Link>

                  <div className="flex flex-col items-center">
                    {heroMatch.status === "scheduled" || heroMatch.status === "postponed" ? (
                      <div className="rounded-2xl border border-slate-700 bg-slate-900 px-5 py-3 text-center">
                        <p className="font-mono text-2xl font-extrabold text-white tabular-nums sm:text-3xl">
                          {formatKickoffTime(heroMatch.kickoffAt)}
                        </p>
                        <p className="text-[10px] uppercase tracking-wider text-emerald-400">
                          Kickoff
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-slate-700/80 bg-slate-900/90 px-5 py-3 text-center shadow-inner">
                        <p className="font-mono text-3xl font-extrabold tracking-tight text-white tabular-nums sm:text-5xl">
                          {heroMatch.homeScore}
                          <span className="mx-2 text-slate-600">:</span>
                          {heroMatch.awayScore}
                        </p>
                      </div>
                    )}
                  </div>

                  <Link
                    href={`/teams/${heroMatch.awayTeam.slug}`}
                    className="group flex flex-col items-center text-center"
                  >
                    <TeamBadge
                      name={heroMatch.awayTeam.name}
                      shortName={heroMatch.awayTeam.shortName}
                      logoUrl={heroMatch.awayTeam.logoUrl}
                      primaryColor={heroMatch.awayTeam.primaryColor}
                      secondaryColor={heroMatch.awayTeam.secondaryColor}
                      size="lg"
                      className="transition-transform group-hover:scale-105"
                    />
                    <span className="mt-3 font-display text-sm font-bold text-white group-hover:text-emerald-400 sm:text-base line-clamp-2">
                      {heroMatch.awayTeam.name.replace(" (Sample)", "")}
                    </span>
                    <span className="mt-0.5 text-[10px] uppercase tracking-wider text-slate-400">
                      Away
                    </span>
                  </Link>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4 text-xs text-slate-400">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                      {heroMatch.venueName.replace(" (Sample)", "")}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                      {formatMatchDate(heroMatch.kickoffAt)}
                    </span>
                  </div>
                  <Link
                    href={`/matches/${heroMatch.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600/20 px-3 py-1.5 font-semibold text-emerald-300 ring-1 ring-emerald-500/40 transition hover:bg-emerald-600 hover:text-white"
                  >
                    Open Match Centre <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-8 text-center">
                <Trophy className="mx-auto h-10 w-10 text-emerald-400" />
                <p className="mt-3 font-display text-lg font-bold">Season Fixtures Ready</p>
                <p className="mt-1 text-xs text-slate-400">
                  Upcoming fixtures and live scoreboards will appear here once scheduled.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
