"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Award, Sparkles, Shield, Activity, AlertTriangle, Download, FileText } from "lucide-react";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { exportTableToPdf } from "@/lib/pdf-export";

interface PlayerStatRow {
  playerId: number;
  publicId: string;
  fullName: string;
  primaryPosition: string;
  teamId: number;
  teamName: string;
  teamShortName: string;
  teamSlug: string;
  teamPrimaryColor: string;
  teamLogoUrl: string | null;
  appearances: number;
  starts: number;
  minutesPlayed: number;
  goals: number;
  penaltyGoals: number;
  assists: number;
  cleanSheets: number;
  yellowCards: number;
  redCards: number;
  motmAwards: number;
}

interface TeamStatRow {
  teamId: number;
  teamName: string;
  teamShortName: string;
  teamSlug: string;
  teamPrimaryColor: string;
  teamLogoUrl: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  cleanSheets: number;
  avgPossession: number;
  totalShots: number;
  yellowCards: number;
  redCards: number;
}

export interface StatBundle {
  competitionId: number;
  competitionName: string;
  seasonName: string;
  players: PlayerStatRow[];
  teams: TeamStatRow[];
}

export function StatisticsClient({
  bundles,
  brandingName,
}: {
  bundles: StatBundle[];
  brandingName: string;
}) {
  const [compId, setCompId] = useState<number>(bundles[0]?.competitionId ?? 0);
  const [teamFilter, setTeamFilter] = useState<string>("all");
  const [tab, setTab] = useState<
    "goals" | "assists" | "clean_sheets" | "appearances" | "discipline" | "teams"
  >("goals");

  const active = bundles.find((b) => b.competitionId === compId) ?? bundles[0];

  const filteredPlayers = useMemo(() => {
    if (!active) return [];
    const base =
      teamFilter === "all"
        ? active.players
        : active.players.filter((p) => String(p.teamId) === teamFilter);

    switch (tab) {
      case "goals":
        return [...base].filter((p) => p.goals > 0).sort((a, b) => b.goals - a.goals || b.assists - a.assists);
      case "assists":
        return [...base].filter((p) => p.assists > 0).sort((a, b) => b.assists - a.assists || b.goals - a.goals);
      case "clean_sheets":
        return [...base]
          .filter((p) => p.cleanSheets > 0)
          .sort((a, b) => b.cleanSheets - a.cleanSheets || b.appearances - a.appearances);
      case "appearances":
        return [...base].sort((a, b) => b.appearances - a.appearances || b.minutesPlayed - a.minutesPlayed);
      case "discipline":
        return [...base]
          .filter((p) => p.yellowCards > 0 || p.redCards > 0)
          .sort((a, b) => b.redCards * 3 + b.yellowCards - (a.redCards * 3 + a.yellowCards));
      default:
        return base;
    }
  }, [active, teamFilter, tab]);

  if (!active) {
    return <p className="text-xs text-slate-500">No competition statistics available yet.</p>;
  }

  const handleExportPdf = () => {
    if (tab === "teams") {
      exportTableToPdf({
        title: `${active.competitionName} — Team Performance Statistics`,
        subtitle: active.seasonName,
        competitionName: brandingName,
        fileName: "ufl-team-statistics.pdf",
        headers: ["Team", "P", "W", "D", "L", "GF", "GA", "CS", "Poss%", "Shots", "YC", "RC"],
        rows: active.teams.map((t) => [
          t.teamName,
          t.played,
          t.won,
          t.drawn,
          t.lost,
          t.goalsFor,
          t.goalsAgainst,
          t.cleanSheets,
          `${t.avgPossession}%`,
          t.totalShots,
          t.yellowCards,
          t.redCards,
        ]),
      });
    } else {
      exportTableToPdf({
        title: `${active.competitionName} — Player Statistics (${tab.replace("_", " ")})`,
        subtitle: active.seasonName,
        competitionName: brandingName,
        fileName: `ufl-stats-${tab}.pdf`,
        headers: ["#", "ID", "Player", "Pos", "Team", "Apps", "G", "Pen", "A", "CS", "YC", "RC", "MOTM"],
        rows: filteredPlayers.slice(0, 50).map((p, i) => [
          i + 1,
          p.publicId,
          p.fullName,
          p.primaryPosition,
          p.teamShortName,
          p.appearances,
          p.goals,
          p.penaltyGoals,
          p.assists,
          p.cleanSheets,
          p.yellowCards,
          p.redCards,
          p.motmAwards,
        ]),
      });
    }
  };

  const totalGoals = active.teams.reduce((s, t) => s + t.goalsFor, 0);
  const totalMatches = Math.round(active.teams.reduce((s, t) => s + t.played, 0) / 2);
  const totalCards = active.teams.reduce((s, t) => s + t.yellowCards + t.redCards, 0);
  const totalCs = active.teams.reduce((s, t) => s + t.cleanSheets, 0);

  return (
    <div className="space-y-6">
      {/* Season KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Total Goals", val: totalGoals, sub: totalMatches ? `${(totalGoals / totalMatches).toFixed(2)} / match` : "0.00" },
          { label: "Verified Matches", val: totalMatches, sub: active.seasonName },
          { label: "Clean Sheets", val: totalCs, sub: "Team shutouts" },
          { label: "Total Cards", val: totalCards, sub: "Yellow + Red" },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="font-mono text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {k.val}
            </p>
            <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{k.label}</p>
            <p className="text-[10px] text-slate-500">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Filters & Exports */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={compId}
            onChange={(e) => {
              setCompId(Number(e.target.value));
              setTeamFilter("all");
            }}
            aria-label="Select season and competition"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            {bundles.map((b) => (
              <option key={b.competitionId} value={b.competitionId}>
                {b.seasonName} — {b.competitionName}
              </option>
            ))}
          </select>

          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            aria-label="Filter by team"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="all">All Teams</option>
            {active.teams.map((t) => (
              <option key={t.teamId} value={String(t.teamId)}>
                {t.teamName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={`/api/public/exports?type=stats&competitionId=${active.competitionId}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5 text-emerald-600" /> CSV
          </a>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <FileText className="h-3.5 w-3.5 text-emerald-600" /> PDF
          </button>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-1.5" role="tablist">
        {[
          { id: "goals", label: "Golden Boot", icon: Award },
          { id: "assists", label: "Assists", icon: Sparkles },
          { id: "clean_sheets", label: "Clean Sheets", icon: Shield },
          { id: "appearances", label: "Appearances", icon: Activity },
          { id: "discipline", label: "Disciplinary", icon: AlertTriangle },
          { id: "teams", label: "Team Performance", icon: Shield },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                tab === item.id
                  ? "bg-slate-950 text-white dark:bg-emerald-600"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Leaderboard Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {tab === "teams" ? (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                  <th className="py-3 pl-5 pr-2">Team</th>
                  <th className="px-2 py-3 text-center">P</th>
                  <th className="px-2 py-3 text-center">GF</th>
                  <th className="px-2 py-3 text-center">GA</th>
                  <th className="px-2 py-3 text-center">CS</th>
                  <th className="px-2 py-3 text-center">Avg Poss</th>
                  <th className="px-2 py-3 text-center">Shots</th>
                  <th className="px-2 py-3 text-center">YC</th>
                  <th className="py-3 pl-2 pr-5 text-center">RC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {active.teams.map((t) => (
                  <tr key={t.teamId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 pl-5 pr-2">
                      <Link
                        href={`/teams/${t.teamSlug}`}
                        className="flex items-center gap-2.5 font-semibold text-slate-900 hover:text-emerald-600 dark:text-white"
                      >
                        <TeamBadge
                          name={t.teamName}
                          shortName={t.teamShortName}
                          logoUrl={t.teamLogoUrl}
                          primaryColor={t.teamPrimaryColor}
                          size="xs"
                        />
                        {t.teamName.replace(" (Sample)", "")}
                      </Link>
                    </td>
                    <td className="px-2 py-3 text-center font-mono">{t.played}</td>
                    <td className="px-2 py-3 text-center font-mono font-bold text-emerald-600">{t.goalsFor}</td>
                    <td className="px-2 py-3 text-center font-mono">{t.goalsAgainst}</td>
                    <td className="px-2 py-3 text-center font-mono">{t.cleanSheets}</td>
                    <td className="px-2 py-3 text-center font-mono">{t.avgPossession}%</td>
                    <td className="px-2 py-3 text-center font-mono">{t.totalShots}</td>
                    <td className="px-2 py-3 text-center font-mono text-amber-600">{t.yellowCards}</td>
                    <td className="py-3 pl-2 pr-5 text-center font-mono text-rose-600">{t.redCards}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : filteredPlayers.length === 0 ? (
          <p className="p-10 text-center text-xs text-slate-500">
            No player statistics recorded in this category yet.
          </p>
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                  <th className="py-3 pl-5 pr-2 w-10">#</th>
                  <th className="px-2 py-3">Player</th>
                  <th className="px-2 py-3">Team</th>
                  <th className="px-2 py-3 text-center">Apps</th>
                  <th className="px-2 py-3 text-center">Mins</th>
                  <th className="px-2 py-3 text-center">Goals</th>
                  <th className="px-2 py-3 text-center">Assists</th>
                  <th className="px-2 py-3 text-center">CS</th>
                  <th className="px-2 py-3 text-center">YC</th>
                  <th className="px-2 py-3 text-center">RC</th>
                  <th className="py-3 pl-2 pr-5 text-center">MOTM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredPlayers.slice(0, 40).map((p, idx) => (
                  <tr key={`${p.playerId}-${p.teamId}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 pl-5 pr-2 font-mono font-bold text-slate-500">{idx + 1}</td>
                    <td className="px-2 py-3">
                      <Link
                        href={`/players/${p.publicId}`}
                        className="font-bold text-slate-900 hover:text-emerald-600 dark:text-white"
                      >
                        {p.fullName}
                      </Link>
                      <p className="font-mono text-[10px] text-slate-500">
                        {p.publicId} • {p.primaryPosition}
                      </p>
                    </td>
                    <td className="px-2 py-3">
                      <Link href={`/teams/${p.teamSlug}`} className="inline-flex items-center gap-1.5 font-semibold hover:text-emerald-600">
                        <TeamBadge
                          name={p.teamName}
                          shortName={p.teamShortName}
                          logoUrl={p.teamLogoUrl}
                          primaryColor={p.teamPrimaryColor}
                          size="xs"
                        />
                        <span>{p.teamShortName}</span>
                      </Link>
                    </td>
                    <td className="px-2 py-3 text-center font-mono">{p.appearances}</td>
                    <td className="px-2 py-3 text-center font-mono text-slate-500">{p.minutesPlayed}</td>
                    <td className={`px-2 py-3 text-center font-mono ${tab === "goals" ? "text-sm font-extrabold text-emerald-600" : ""}`}>
                      {p.goals}
                      {p.penaltyGoals > 0 && <span className="text-[10px] text-slate-400"> ({p.penaltyGoals}P)</span>}
                    </td>
                    <td className={`px-2 py-3 text-center font-mono ${tab === "assists" ? "text-sm font-extrabold text-emerald-600" : ""}`}>
                      {p.assists}
                    </td>
                    <td className={`px-2 py-3 text-center font-mono ${tab === "clean_sheets" ? "text-sm font-extrabold text-emerald-600" : ""}`}>
                      {p.cleanSheets}
                    </td>
                    <td className="px-2 py-3 text-center font-mono text-amber-600 font-semibold">{p.yellowCards}</td>
                    <td className="px-2 py-3 text-center font-mono text-rose-600 font-semibold">{p.redCards}</td>
                    <td className="py-3 pl-2 pr-5 text-center font-mono">{p.motmAwards}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
