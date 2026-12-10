"use client";

import React, { useEffect, useState } from "react";
import { CountUp } from "@/components/motion/CountUp";
import { Countdown } from "@/components/motion/Countdown";
import { GoalFlash } from "@/components/motion/GoalFlash";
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

  const isUpcoming =
    heroMatch?.status === "scheduled" || heroMatch?.status === "postponed";

  return (
    <section className="relative overflow-hidden bg-slate-950 text-white">
      {heroMatch && (
        <GoalFlash
          homeScore={heroMatch.homeScore ?? 0}
          awayScore={heroMatch.awayScore ?? 0}
          homeName={heroMatch.homeTeam.name}
          awayName={heroMatch.awayTeam.name}
          homeColor={heroMatch.homeTeam.primaryColor}
          awayColor={heroMatch.awayTeam.primaryColor}
          enabled={isLive}
        />
      )}
      {/* Floodlit pitch, drawn in CSS/SVG so it never depends on a photo file */}
      <div className={`pitch-stripes pointer-events-none absolute inset-0 ${lowData ? "" : "pitch-stripes-pan"}`} aria-hidden="true" />
      {!lowData && (
        <>
          <div className="beam left-[-8%]" aria-hidden="true" />
          <div className="beam beam-b right-[-8%]" aria-hidden="true" />
        </>
      )}
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(60% 70% at 12% -10%, rgba(255,236,190,0.20) 0%, rgba(8,18,29,0) 60%), radial-gradient(55% 65% at 95% -5%, rgba(255,236,190,0.14) 0%, rgba(8,18,29,0) 60%), linear-gradient(180deg, rgba(15,89,56,0.55) 0%, rgba(8,18,29,0.96) 78%)",
        }}
      />
      {!lowData && (
        <svg
          className="pointer-events-none absolute -right-24 top-1/2 hidden h-[135%] -translate-y-1/2 text-white/[0.07] lg:block"
          viewBox="0 0 400 600"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          aria-hidden="true"
        >
          <rect x="20" y="20" width="360" height="560" rx="6" />
          <line x1="20" y1="300" x2="380" y2="300" />
          <circle cx="200" cy="300" r="62" />
          <circle cx="200" cy="300" r="4" fill="currentColor" />
          <rect x="100" y="20" width="200" height="90" />
          <rect x="150" y="20" width="100" height="36" />
          <rect x="100" y="490" width="200" height="90" />
          <rect x="150" y="544" width="100" height="36" />
        </svg>
      )}

      <div className="relative mx-auto max-w-7xl px-4 pb-14 pt-10 sm:px-6 lg:pb-16 lg:pt-14">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          {/* Competition headline */}
          <div className="space-y-6 lg:col-span-6">
            <div className="animate-rise flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-300/10 px-3 py-1 text-xs font-semibold text-amber-200">
                <Trophy className="h-3.5 w-3.5" />
                {seasonName}
              </span>
              {showSampleBanner && (
                <span className="inline-flex items-center rounded-full border border-slate-600 bg-slate-800/70 px-2.5 py-1 text-xs font-medium text-slate-300">
                  Demo records
                </span>
              )}
            </div>

            <div className="animate-rise" style={{ animationDelay: "120ms" }}>
              <h1 className="font-display text-6xl font-extrabold uppercase leading-[0.88] text-white sm:text-7xl lg:text-8xl">
                {competitionName}
              </h1>
              <p className="mt-5 max-w-md text-base leading-relaxed text-slate-300">
                {tagline}. Played for the{" "}
                <span className="font-semibold text-white">{departmentName}</span>.
              </p>
            </div>

            <div className="animate-rise flex flex-wrap items-center gap-3" style={{ animationDelay: "260ms" }}>
              <Link
                href="/fixtures"
                className="inline-flex items-center gap-2 rounded-lg bg-amber-300 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-black/30 transition hover:bg-amber-200"
              >
                See fixtures and results
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/standings"
                className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition hover:border-white/40 hover:bg-white/10"
              >
                League table
              </Link>
            </div>

            <dl className="animate-rise flex max-w-md divide-x divide-white/10 border-t border-white/10 pt-5" style={{ animationDelay: "380ms" }}>
              {[
                { label: "Teams", value: totalTeams, tone: "text-white" },
                { label: "Played", value: totalCompleted, tone: "text-white" },
                { label: "Goals", value: totalGoals, tone: "text-amber-300" },
                { label: "Live now", value: liveCount, tone: liveCount > 0 ? "text-rose-400" : "text-white" },
              ].map((k, idx) => (
                <div key={k.label} className={idx === 0 ? "pr-5" : "px-5"}>
                  <dd className={`score-numeral text-4xl ${k.tone}`}><CountUp value={k.value} /></dd>
                  <dt className="mt-1.5 text-xs text-slate-400">{k.label}</dt>
                </div>
              ))}
            </dl>
          </div>

          {/* Scoreboard */}
          <div className="lg:col-span-6">
            {heroMatch ? (
              <div className="animate-board-in overflow-hidden rounded-2xl border border-white/15 bg-slate-950/80 shadow-2xl shadow-black/50 backdrop-blur-md">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-white/[0.04] px-5 py-3">
                  <div className="flex min-w-0 items-center gap-2 text-sm text-slate-300">
                    <span className="font-semibold text-white">{heroMatch.matchdayName}</span>
                    <span className="truncate text-slate-400">
                      {heroMatch.competitionName?.replace(" (Sample)", "")}
                    </span>
                    {heroMatch.isSample && <SamplePill className="bg-slate-800 text-slate-300" />}
                  </div>
                  <div className="flex items-center gap-2">
                    {sseConnected && isLive && (
                      <span title="Live updates connected" className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                        <Radio className="h-3 w-3" /> Live feed
                      </span>
                    )}
                    <MatchStatusBadge status={heroMatch.status} minute={heroMatch.minute} />
                  </div>
                </div>

                {isUpcoming && (
                  <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-amber-300/20 bg-amber-300/10 px-5 py-2.5 text-sm text-amber-100">
                    <span className="font-semibold">Kick-off in</span>
                    <Countdown target={heroMatch.kickoffAt} />
                  </div>
                )}

                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-8 sm:gap-6 sm:px-7">
                  <Link href={`/teams/${heroMatch.homeTeam.slug}`} className="group flex flex-col items-center text-center">
                    <TeamBadge
                      name={heroMatch.homeTeam.name}
                      shortName={heroMatch.homeTeam.shortName}
                      logoUrl={heroMatch.homeTeam.logoUrl}
                      primaryColor={heroMatch.homeTeam.primaryColor}
                      secondaryColor={heroMatch.homeTeam.secondaryColor}
                      size="lg"
                      className="transition-transform group-hover:scale-105"
                    />
                    <span className="mt-3 line-clamp-2 font-display text-xl font-bold leading-tight text-white group-hover:text-amber-200 sm:text-2xl">
                      {heroMatch.homeTeam.name.replace(" (Sample)", "")}
                    </span>
                    <span className="mt-1 text-xs text-slate-400">Home</span>
                  </Link>

                  {isUpcoming ? (
                    <div className="text-center">
                      <p className="score-numeral text-5xl text-white sm:text-6xl">
                        {formatKickoffTime(heroMatch.kickoffAt)}
                      </p>
                      <p className="mt-2 text-xs font-medium text-amber-300">Kick-off</p>
                    </div>
                  ) : (
                    <p className="score-numeral flex items-center gap-3 text-7xl text-white sm:gap-4 sm:text-8xl">
                      <span key={`h${heroMatch.homeScore}`} className="animate-pop">{heroMatch.homeScore}</span>
                      <span className="h-14 w-px bg-white/20 sm:h-20" aria-hidden="true" />
                      <span key={`a${heroMatch.awayScore}`} className="animate-pop">{heroMatch.awayScore}</span>
                    </p>
                  )}

                  <Link href={`/teams/${heroMatch.awayTeam.slug}`} className="group flex flex-col items-center text-center">
                    <TeamBadge
                      name={heroMatch.awayTeam.name}
                      shortName={heroMatch.awayTeam.shortName}
                      logoUrl={heroMatch.awayTeam.logoUrl}
                      primaryColor={heroMatch.awayTeam.primaryColor}
                      secondaryColor={heroMatch.awayTeam.secondaryColor}
                      size="lg"
                      className="transition-transform group-hover:scale-105"
                    />
                    <span className="mt-3 line-clamp-2 font-display text-xl font-bold leading-tight text-white group-hover:text-amber-200 sm:text-2xl">
                      {heroMatch.awayTeam.name.replace(" (Sample)", "")}
                    </span>
                    <span className="mt-1 text-xs text-slate-400">Away</span>
                  </Link>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-3.5 text-sm text-slate-300">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-amber-300" />
                      {heroMatch.venueName.replace(" (Sample)", "")}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-amber-300" />
                      {formatMatchDate(heroMatch.kickoffAt)}
                    </span>
                  </div>
                  <Link
                    href={`/matches/${heroMatch.id}`}
                    className="inline-flex items-center gap-1.5 font-semibold text-amber-200 transition hover:text-white"
                  >
                    Match centre <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="animate-board-in rounded-2xl border border-white/15 bg-slate-950/70 p-10 text-center backdrop-blur-md">
                <Trophy className="mx-auto h-10 w-10 text-amber-300" />
                <p className="mt-4 font-display text-3xl font-bold">First whistle soon</p>
                <p className="mx-auto mt-2 max-w-xs text-sm text-slate-400">
                  Scheduled matches and live scores will show up on this board.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
