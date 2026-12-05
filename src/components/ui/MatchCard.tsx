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
      className={`group block rounded-2xl border bg-white p-4 transition-all hover:shadow-md dark:bg-slate-900 ${
        isLive
          ? "border-rose-500/40 ring-1 ring-rose-500/20 hover:border-rose-500"
          : "border-slate-200 hover:border-emerald-500/60 dark:border-slate-800 dark:hover:border-emerald-500/50"
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <div className="flex min-w-0 items-center gap-1.5 truncate">
          <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
            {match.matchdayName}
          </span>
          {match.isSample && <SamplePill />}
        </div>
        <MatchStatusBadge status={match.status} minute={match.minute} compact />
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        {/* Home */}
        <div className="flex min-w-0 items-center justify-end gap-2.5 text-right">
          <span className="truncate font-display text-xs font-bold text-slate-900 group-hover:text-emerald-700 dark:text-white dark:group-hover:text-emerald-400 sm:text-sm">
            {match.homeTeam.name.replace(" (Sample)", "")}
          </span>
          <TeamBadge
            name={match.homeTeam.name}
            shortName={match.homeTeam.shortName}
            logoUrl={match.homeTeam.logoUrl}
            primaryColor={match.homeTeam.primaryColor}
            secondaryColor={match.homeTeam.secondaryColor}
            size="sm"
          />
        </div>

        {/* Score / Kickoff Time */}
        <div className="flex flex-col items-center justify-center rounded-xl bg-slate-100 px-3 py-1.5 dark:bg-slate-800/90 min-w-[70px]">
          {showScore ? (
            <>
              <span className="font-mono text-base font-extrabold tracking-tight text-slate-900 dark:text-white tabular-nums">
                {match.homeScore} - {match.awayScore}
              </span>
              {match.homePenaltyScore != null && match.awayPenaltyScore != null && (
                <span className="font-mono text-[9px] font-semibold text-slate-500 dark:text-slate-400">
                  ({match.homePenaltyScore}-{match.awayPenaltyScore} pen)
                </span>
              )}
            </>
          ) : (
            <span className="font-mono text-sm font-bold text-slate-800 dark:text-slate-100 tabular-nums">
              {formatKickoffTime(match.kickoffAt)}
            </span>
          )}
        </div>

        {/* Away */}
        <div className="flex min-w-0 items-center justify-start gap-2.5 text-left">
          <TeamBadge
            name={match.awayTeam.name}
            shortName={match.awayTeam.shortName}
            logoUrl={match.awayTeam.logoUrl}
            primaryColor={match.awayTeam.primaryColor}
            secondaryColor={match.awayTeam.secondaryColor}
            size="sm"
          />
          <span className="truncate font-display text-xs font-bold text-slate-900 group-hover:text-emerald-700 dark:text-white dark:group-hover:text-emerald-400 sm:text-sm">
            {match.awayTeam.name.replace(" (Sample)", "")}
          </span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
        <span className="inline-flex items-center gap-1 truncate">
          <MapPin className="h-3 w-3 shrink-0" />
          <span className="truncate">{match.venueName.replace(" (Sample)", "")}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 font-mono">
          <Calendar className="h-3 w-3" />
          {formatShortDate(match.kickoffAt)}
        </span>
      </div>
    </Link>
  );
}
