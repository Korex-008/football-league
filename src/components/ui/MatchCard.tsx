import React from "react";
import Link from "next/link";
import { MapPin, Calendar } from "lucide-react";
import { TeamBadge } from "./TeamBadge";
import { MatchStatusBadge, SamplePill } from "./StatusBadge";
import { formatKickoffTime, formatShortDate } from "@/lib/utils";

export interface MatchCardItem {
  id: number;
  competitionShortName?: string;
  competitionName?: string;
  matchdayName: string;
  kickoffAt: string;
  status: string;
  minute: number | null;
  homeScore: number;
  awayScore: number;
  homePenaltyScore?: number | null;
  awayPenaltyScore?: number | null;
  venueName: string;
  isSample?: boolean;
  homeTeam: {
    id: number;
    name: string;
    shortName: string;
    slug: string;
    logoUrl: string | null;
    primaryColor: string;
    secondaryColor: string;
  };
  awayTeam: {
    id: number;
    name: string;
    shortName: string;
    slug: string;
    logoUrl: string | null;
    primaryColor: string;
    secondaryColor: string;
  };
}

export function MatchCard({ match }: { match: MatchCardItem }) {
  const showScore =
    match.status === "live" ||
    match.status === "half_time" ||
    match.status === "full_time";
  const isLive = match.status === "live" || match.status === "half_time";

  return (
    <Link
      href={`/matches/${match.id}`}
      className={`group relative block overflow-hidden rounded-2xl border bg-white transition-all hover:-translate-y-0.5 hover:shadow-xl dark:bg-slate-900/70 ${
        isLive
          ? "border-rose-500/50 ring-1 ring-rose-500/30"
          : "border-slate-200 hover:border-amber-300/70 dark:border-white/10"
      }`}
    >
      {/* Team colour edges: home on the left, away on the right */}
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1"
        style={{ backgroundColor: match.homeTeam.primaryColor }}
      />
      <span
        aria-hidden="true"
        className="absolute inset-y-0 right-0 w-1"
        style={{ backgroundColor: match.awayTeam.primaryColor }}
      />

      <div className="flex items-center justify-between gap-2 px-5 pt-4 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate font-semibold text-slate-700 dark:text-slate-200">{match.matchdayName}</span>
          {match.isSample && <SamplePill />}
        </div>
        <MatchStatusBadge status={match.status} minute={match.minute} compact />
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-5 py-4">
        <div className="flex min-w-0 flex-col items-center gap-2 text-center">
          <TeamBadge
            name={match.homeTeam.name}
            shortName={match.homeTeam.shortName}
            logoUrl={match.homeTeam.logoUrl}
            primaryColor={match.homeTeam.primaryColor}
            secondaryColor={match.homeTeam.secondaryColor}
            size="md"
          />
          <span className="w-full truncate font-display text-lg font-bold uppercase leading-none text-slate-900 dark:text-white">
            {match.homeTeam.name.replace(" (Sample)", "")}
          </span>
        </div>

        <div className="flex min-w-[84px] flex-col items-center justify-center text-center">
          {showScore ? (
            <>
              <span
                className={`score-numeral text-5xl ${
                  isLive ? "text-rose-500 dark:text-rose-400" : "text-slate-900 dark:text-white"
                }`}
              >
                {match.homeScore}
                <span className="mx-1.5 text-slate-300 dark:text-white/25">-</span>
                {match.awayScore}
              </span>
              {match.homePenaltyScore != null && match.awayPenaltyScore != null && (
                <span className="mt-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  ({match.homePenaltyScore}-{match.awayPenaltyScore} pens)
                </span>
              )}
            </>
          ) : (
            <>
              <span className="score-numeral text-4xl text-slate-900 dark:text-white">
                {formatKickoffTime(match.kickoffAt)}
              </span>
              <span className="mt-1 text-[11px] font-medium text-amber-600 dark:text-amber-300">Kick-off</span>
            </>
          )}
        </div>

        <div className="flex min-w-0 flex-col items-center gap-2 text-center">
          <TeamBadge
            name={match.awayTeam.name}
            shortName={match.awayTeam.shortName}
            logoUrl={match.awayTeam.logoUrl}
            primaryColor={match.awayTeam.primaryColor}
            secondaryColor={match.awayTeam.secondaryColor}
            size="md"
          />
          <span className="w-full truncate font-display text-lg font-bold uppercase leading-none text-slate-900 dark:text-white">
            {match.awayTeam.name.replace(" (Sample)", "")}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-2.5 text-xs text-slate-500 dark:border-white/5 dark:bg-white/[0.03] dark:text-slate-400">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{match.venueName.replace(" (Sample)", "")}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5" />
          {formatShortDate(match.kickoffAt)}
        </span>
      </div>
    </Link>
  );
}
