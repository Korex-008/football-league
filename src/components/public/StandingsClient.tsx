"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Download, FileText, Trophy, Info } from "lucide-react";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { FormPills, SamplePill } from "@/components/ui/StatusBadge";
import { ShareButton } from "@/components/ui/ShareAndQr";
import { TIE_BREAK_LABELS } from "@/lib/constants";
import { exportTableToPdf } from "@/lib/pdf-export";
import type { MatchCardItem } from "@/components/ui/MatchCard";

interface StandingRow {
  id: number;
  teamId: number;
  groupName: string | null;
  position: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form: string;
  cleanSheets: number;
  yellowCards: number;
  redCards: number;
  zone: string;
  teamName: string;
  teamShortName: string;
  teamSlug: string;
  teamLogoUrl: string | null;
  teamPrimaryColor: string;
  teamSecondaryColor: string;
  isSample: boolean;
}

interface CompetitionBundle {
  id: number;
  name: string;
  shortName: string;
  format: string;
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  qualificationSpots: number;
  relegationSpots: number;
  tieBreakRulesJson: string[];
  standings: StandingRow[];
  knockoutMatches: MatchCardItem[];
}

export function StandingsClient({
  bundles,
  brandingName,
}: {
  bundles: CompetitionBundle[];
  brandingName: string;
}) {
  const [activeId, setActiveId] = useState<number>(bundles[0]?.id ?? 0);
  const [openId, setOpenId] = useState<number | null>(null);
  const active = bundles.find((b) => b.id === activeId) ?? bundles[0];

  if (!active) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900">
        No active competitions found.
      </div>
    );
  }

  // Group standings if groupName exists
  const groupsMap = new Map<string, StandingRow[]>();
  for (const r of active.standings) {
    const key = r.groupName ?? "League Table";
    const list = groupsMap.get(key) ?? [];
    list.push(r);
    groupsMap.set(key, list);
  }
  const groups = Array.from(groupsMap.entries());

  const qf = active.knockoutMatches.filter((m) => (m as MatchCardItem & { stage?: string }).stage === "quarter_final");
  const sf = active.knockoutMatches.filter((m) => (m as MatchCardItem & { stage?: string }).stage === "semi_final");
  const fin = active.knockoutMatches.filter((m) => (m as MatchCardItem & { stage?: string }).stage === "final");

  const handlePdf = () => {
    exportTableToPdf({
      title: `${active.name} — Standings`,
      subtitle: `Win ${active.pointsWin} • Draw ${active.pointsDraw} • Loss ${active.pointsLoss}`,
      competitionName: brandingName,
      fileName: `ufl-standings-${active.shortName.toLowerCase()}.pdf`,
      headers: ["#", "Team", "Group", "P", "W", "D", "L", "GF", "GA", "GD", "CS", "Pts", "Form"],
      rows: active.standings.map((r) => [
        r.position,
        r.teamName,
        r.groupName ?? "-",
        r.played,
        r.won,
        r.drawn,
        r.lost,
        r.goalsFor,
        r.goalsAgainst,
        r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference,
        r.cleanSheets,
        r.points,
        r.form || "-",
      ]),
      footnote: `Tie-breakers: ${(active.tieBreakRulesJson || []).map((k) => TIE_BREAK_LABELS[k] ?? k).join(" → ")}`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Competition Selector & Exports */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {bundles.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setActiveId(b.id)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                b.id === active.id
                  ? "bg-slate-950 text-white shadow-sm dark:bg-emerald-600"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              }`}
            >
              {b.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/public/exports?type=standings&competitionId=${active.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5 text-emerald-600" /> CSV
          </a>
          <button
            type="button"
            onClick={handlePdf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <FileText className="h-3.5 w-3.5 text-emerald-600" /> PDF Table
          </button>
          <ShareButton title={`${active.name} Standings`} path="/standings" />
        </div>
      </div>

      {/* Knockout Bracket Viewer when applicable */}
      {active.knockoutMatches.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-5 flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-500" />
            <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
              Knockout Bracket
            </h2>
          </div>

          <div className="grid gap-6 overflow-x-auto pb-2 lg:grid-cols-3">
            {/* Quarter-Finals */}
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Quarter-Finals
              </p>
              {qf.map((m) => (
                <BracketMatchBox key={m.id} match={m} />
              ))}
            </div>

            {/* Semi-Finals */}
            <div className="flex flex-col justify-around space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 lg:mb-0">
                Semi-Finals
              </p>
              {sf.length > 0 ? (
                sf.map((m) => <BracketMatchBox key={m.id} match={m} />)
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400 dark:border-slate-700">
                  Awaiting quarter-final winners
                </div>
              )}
            </div>

            {/* Final */}
            <div className="flex flex-col justify-center space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
                Grand Final
              </p>
              {fin.length > 0 ? (
                fin.map((m) => <BracketMatchBox key={m.id} match={m} highlight />)
              ) : (
                <div className="rounded-xl border-2 border-dashed border-amber-400/50 bg-amber-50/40 p-6 text-center text-xs font-medium text-amber-800 dark:bg-amber-950/20 dark:text-amber-200">
                  <Trophy className="mx-auto mb-2 h-6 w-6 text-amber-500" />
                  Winner SF1 vs Winner SF2
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* League / Group Tables */}
      {active.format !== "knockout" || groups.some(([, r]) => r.some((x) => x.played > 0)) ? (
        <div className="space-y-6">
          {groups.map(([groupTitle, rows]) => (
            <div
              key={groupTitle}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
                <h2 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                  {groupTitle}
                </h2>
                <span className="font-mono text-[11px] text-slate-500">
                  {rows.length} teams • W:{active.pointsWin} D:{active.pointsDraw} L:{active.pointsLoss}
                </span>
              </div>

              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                      <th className="py-3 pl-5 pr-2 w-10">Pos</th>
                      <th className="px-2 py-3 min-w-[180px]">Team</th>
                      <th className="px-2 py-3 text-center">P</th>
                      <th className="px-2 py-3 text-center">W</th>
                      <th className="px-2 py-3 text-center">D</th>
                      <th className="px-2 py-3 text-center">L</th>
                      <th className="px-2 py-3 text-center">GF</th>
                      <th className="px-2 py-3 text-center">GA</th>
                      <th className="px-2 py-3 text-center">GD</th>
                      <th className="hidden px-2 py-3 text-center md:table-cell">CS</th>
                      <th className="px-2 py-3 text-center">Pts</th>
                      <th className="py-3 pl-2 pr-5 text-right">Last 5</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {rows.map((r, rowIdx) => (
                      <React.Fragment key={r.id}>
                      <tr
                        onClick={() => setOpenId((cur) => (cur === r.id ? null : r.id))}
                        aria-expanded={openId === r.id}
                        className="animate-rise cursor-pointer transition-colors hover:bg-slate-50/90 dark:hover:bg-slate-800/40"
                        style={{ animationDelay: `${Math.min(rowIdx, 12) * 45}ms` }}
                      >
                        <td className="relative py-3.5 pl-5 pr-2 font-mono font-bold text-slate-700 dark:text-slate-200">
                          {r.zone === "qualification" && (
                            <span
                              className="absolute left-0 top-1.5 bottom-1.5 w-1.5 rounded-r bg-emerald-500"
                              title="Qualification Zone"
                            />
                          )}
                          {r.zone === "relegation" && (
                            <span
                              className="absolute left-0 top-1.5 bottom-1.5 w-1.5 rounded-r bg-rose-500"
                              title="Elimination / Relegation Zone"
                            />
                          )}
                          {r.position}
                        </td>
                        <td className="px-2 py-3.5">
                          <Link
                            href={`/teams/${r.teamSlug}`}
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center gap-2.5 font-semibold text-slate-900 hover:text-emerald-600 dark:text-white dark:hover:text-emerald-400"
                          >
                            <TeamBadge
                              name={r.teamName}
                              shortName={r.teamShortName}
                              logoUrl={r.teamLogoUrl}
                              primaryColor={r.teamPrimaryColor}
                              secondaryColor={r.teamSecondaryColor}
                              size="sm"
                            />
                            <span className="truncate">{r.teamName.replace(" (Sample)", "")}</span>
                            {r.isSample && <SamplePill />}
                          </Link>
                        </td>
                        <td className="px-2 py-3.5 text-center font-mono tabular-nums">{r.played}</td>
                        <td className="px-2 py-3.5 text-center font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {r.won}
                        </td>
                        <td className="px-2 py-3.5 text-center font-mono tabular-nums">{r.drawn}</td>
                        <td className="px-2 py-3.5 text-center font-mono tabular-nums text-rose-600 dark:text-rose-400">
                          {r.lost}
                        </td>
                        <td className="px-2 py-3.5 text-center font-mono tabular-nums">{r.goalsFor}</td>
                        <td className="px-2 py-3.5 text-center font-mono tabular-nums">{r.goalsAgainst}</td>
                        <td
                          className={`px-2 py-3.5 text-center font-mono font-semibold tabular-nums ${
                            r.goalDifference > 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : r.goalDifference < 0
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-slate-500"
                          }`}
                        >
                          {r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}
                        </td>
                        <td className="hidden px-2 py-3.5 text-center font-mono tabular-nums md:table-cell">
                          {r.cleanSheets}
                        </td>
                        <td className="px-2 py-3.5 text-center font-mono text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                          {r.points}
                        </td>
                        <td className="py-3.5 pl-2 pr-5 text-right">
                          <FormPills form={r.form} />
                        </td>
                      </tr>
                      {openId === r.id && (
                        <tr className="bg-slate-50 dark:bg-slate-950/50">
                          <td colSpan={12} className="px-5 py-4">
                            <div className="animate-unfold grid gap-4 sm:grid-cols-3">
                              <div>
                                <p className="text-[11px] font-semibold text-slate-500">Results</p>
                                <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                                  <div className="bg-emerald-500" style={{ width: `${r.played ? (r.won / r.played) * 100 : 0}%` }} />
                                  <div className="bg-slate-400" style={{ width: `${r.played ? (r.drawn / r.played) * 100 : 0}%` }} />
                                  <div className="bg-rose-500" style={{ width: `${r.played ? (r.lost / r.played) * 100 : 0}%` }} />
                                </div>
                                <p className="mt-1.5 text-[11px] text-slate-500">
                                  {r.won} won · {r.drawn} drawn · {r.lost} lost
                                </p>
                              </div>
                              <div>
                                <p className="text-[11px] font-semibold text-slate-500">Goals</p>
                                <p className="mt-1 font-display text-3xl font-extrabold text-slate-900 dark:text-white">
                                  {r.goalsFor}
                                  <span className="mx-1.5 text-slate-400">-</span>
                                  {r.goalsAgainst}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {r.played ? (r.goalsFor / r.played).toFixed(1) : "0.0"} scored per match
                                </p>
                              </div>
                              <div className="flex items-end justify-between gap-3 sm:justify-end">
                                <div>
                                  <p className="text-[11px] font-semibold text-slate-500">Win rate</p>
                                  <p className="mt-1 font-display text-3xl font-extrabold text-amber-600 dark:text-amber-300">
                                    {r.played ? Math.round((r.won / r.played) * 100) : 0}%
                                  </p>
                                </div>
                                <Link
                                  href={`/teams/${r.teamSlug}`}
                                  className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700 dark:bg-amber-300 dark:text-slate-950 dark:hover:bg-amber-200"
                                >
                                  Team page
                                </Link>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                <div className="flex flex-wrap items-center gap-4">
                  {active.qualificationSpots > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-1.5 rounded-sm bg-emerald-500" />
                      Positions 1–{active.qualificationSpots}: Qualification / Playoff
                    </span>
                  )}
                  {active.relegationSpots > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-3 w-1.5 rounded-sm bg-rose-500" />
                      Bottom {active.relegationSpots}: Elimination / Relegation
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-slate-500">
                  Auto-calculated strictly from verified full-time match records
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Configurable Tie-Break Rules Note */}
      <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">
            Configured Tie-Break Priority Order
          </p>
          <p className="mt-1">
            {(active.tieBreakRulesJson || [])
              .map((rule, idx) => `${idx + 1}. ${TIE_BREAK_LABELS[rule] ?? rule}`)
              .join("  →  ")}
          </p>
        </div>
      </div>
    </div>
  );
}

function BracketMatchBox({
  match,
  highlight = false,
}: {
  match: MatchCardItem;
  highlight?: boolean;
}) {
  const showScore = match.status === "full_time" || match.status === "live" || match.status === "half_time";
  return (
    <Link
      href={`/matches/${match.id}`}
      className={`block overflow-hidden rounded-xl border text-xs transition hover:shadow-md ${
        highlight
          ? "border-amber-400 bg-amber-50/40 dark:bg-amber-950/20"
          : "border-slate-200 bg-slate-50/70 hover:border-emerald-500/60 dark:border-slate-800 dark:bg-slate-950/60"
      }`}
    >
      <div className="flex items-center justify-between border-b border-slate-200/70 px-3 py-2 dark:border-slate-800">
        <span className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white truncate">
          <TeamBadge
            name={match.homeTeam.name}
            shortName={match.homeTeam.shortName}
            logoUrl={match.homeTeam.logoUrl}
            primaryColor={match.homeTeam.primaryColor}
            secondaryColor={match.homeTeam.secondaryColor}
            size="xs"
          />
          <span className="truncate">{match.homeTeam.name.replace(" (Sample)", "")}</span>
        </span>
        <span className="font-mono font-extrabold text-slate-900 dark:text-white">
          {showScore ? match.homeScore : "—"}
          {match.homePenaltyScore != null && (
            <span className="ml-1 text-[10px] text-amber-600">({match.homePenaltyScore})</span>
          )}
        </span>
      </div>
      <div className="flex items-center justify-between px-3 py-2">
        <span className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white truncate">
          <TeamBadge
            name={match.awayTeam.name}
            shortName={match.awayTeam.shortName}
            logoUrl={match.awayTeam.logoUrl}
            primaryColor={match.awayTeam.primaryColor}
            secondaryColor={match.awayTeam.secondaryColor}
            size="xs"
          />
          <span className="truncate">{match.awayTeam.name.replace(" (Sample)", "")}</span>
        </span>
        <span className="font-mono font-extrabold text-slate-900 dark:text-white">
          {showScore ? match.awayScore : "—"}
          {match.awayPenaltyScore != null && (
            <span className="ml-1 text-[10px] text-amber-600">({match.awayPenaltyScore})</span>
          )}
        </span>
      </div>
    </Link>
  );
}
