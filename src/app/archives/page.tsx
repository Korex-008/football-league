import React from "react";
import Link from "next/link";
import { db } from "@/db";
import { seasons, competitions, teams } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { Trophy, Award, Calendar } from "lucide-react";
import { PublicShell } from "@/components/layout/PublicShell";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { SamplePill } from "@/components/ui/StatusBadge";
import { MatchCard } from "@/components/ui/MatchCard";
import {
  getEnrichedMatches,
  getPlayerLeaderboards,
  getStandingsForCompetition,
} from "@/lib/public-queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Season Archives",
};

export default async function ArchivesPage({
  searchParams,
}: {
  searchParams: Promise<{ season?: string }>;
}) {
  const sp = await searchParams;
  const [allSeasons, allTeams] = await Promise.all([
    db.select().from(seasons).orderBy(desc(seasons.startDate)),
    db.select().from(teams),
  ]);

  const teamMap = new Map(allTeams.map((t) => [t.id, t]));
  const archivedSeasons = allSeasons.filter((s) => s.status === "archived");
  const displayList = archivedSeasons.length > 0 ? archivedSeasons : allSeasons;
  const selected =
    (sp.season ? allSeasons.find((s) => s.slug === sp.season) : displayList[0]) ??
    allSeasons[0] ??
    null;

  const seasonComps = selected
    ? await db.select().from(competitions).where(eq(competitions.seasonId, selected.id))
    : [];
  const primaryComp = seasonComps[0] ?? null;

  const [table, lb, pastMatches] = primaryComp
    ? await Promise.all([
        getStandingsForCompetition(primaryComp.id),
        getPlayerLeaderboards(primaryComp.id, 5),
        getEnrichedMatches({ competitionId: primaryComp.id, status: "full_time", limit: 12, order: "desc" }),
      ])
    : [[], { topScorers: [], topAssists: [] }, []];

  const champion = selected?.championTeamId ? teamMap.get(selected.championTeamId) : null;

  return (
    <PublicShell>
      <div className="border-b border-slate-200 bg-[#0B1120] py-8 text-white dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
            Historical Competition Records
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">
            Season Archives &amp; Past Winners
          </h1>
          <p className="mt-1.5 text-xs text-slate-300 sm:text-sm">
            Preserved champions, historical standings tables, archived match results, and career statistics.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
        {/* Season Switcher */}
        <div className="flex flex-wrap gap-2">
          {allSeasons.map((s) => (
            <Link
              key={s.id}
              href={`/archives?season=${s.slug}`}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                selected?.id === s.id
                  ? "bg-[#0B1120] text-white dark:bg-emerald-600"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              {s.name}
              <span className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] uppercase">
                {s.status}
              </span>
            </Link>
          ))}
        </div>

        {selected && (
          <>
            {/* Champion & Season Summary Card */}
            <div className="rounded-3xl border border-amber-300/60 bg-gradient-to-r from-[#0B1120] via-slate-900 to-amber-950/60 p-6 text-white shadow-lg sm:p-8">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      <Trophy className="h-3.5 w-3.5" />
                      {selected.status === "archived" ? "Season Champion" : "Season In Progress"}
                    </span>
                    {selected.isSample && <SamplePill className="bg-white/15 text-white" />}
                  </div>
                  <h2 className="mt-3 font-display text-2xl font-extrabold">{selected.name}</h2>
                  <p className="mt-1 text-xs text-slate-300">
                    {selected.startDate} → {selected.endDate}
                  </p>
                  {selected.summary && (
                    <p className="mt-3 max-w-2xl text-xs leading-relaxed text-slate-300">
                      {selected.summary}
                    </p>
                  )}
                </div>

                {champion && (
                  <Link
                    href={`/teams/${champion.slug}`}
                    className="flex items-center gap-4 rounded-2xl border border-amber-400/40 bg-black/30 p-4 backdrop-blur transition hover:border-amber-300"
                  >
                    <TeamBadge
                      name={champion.name}
                      shortName={champion.shortName}
                      logoUrl={champion.logoUrl}
                      primaryColor={champion.primaryColor}
                      secondaryColor={champion.secondaryColor}
                      size="lg"
                    />
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        Title Holders
                      </p>
                      <p className="font-display text-base font-extrabold text-white">
                        {champion.name}
                      </p>
                    </div>
                  </Link>
                )}
              </div>
            </div>

            {/* Historical Standings + Top Scorers */}
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-8">
                <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                  <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                    Final / Recorded Table — {primaryComp?.name ?? selected.name}
                  </h3>
                </div>
                <div className="overflow-x-auto scrollbar-thin">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                        <th className="py-3 pl-5 pr-2">#</th>
                        <th className="px-2 py-3">Team</th>
                        <th className="px-2 py-3 text-center">P</th>
                        <th className="px-2 py-3 text-center">W</th>
                        <th className="px-2 py-3 text-center">D</th>
                        <th className="px-2 py-3 text-center">L</th>
                        <th className="px-2 py-3 text-center">GD</th>
                        <th className="py-3 pl-2 pr-5 text-center">Pts</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {table.map((r) => (
                        <tr key={r.id}>
                          <td className="py-3 pl-5 pr-2 font-mono font-bold">{r.position}</td>
                          <td className="px-2 py-3">
                            <Link href={`/teams/${r.teamSlug}`} className="flex items-center gap-2 font-semibold hover:text-emerald-600">
                              <TeamBadge
                                name={r.teamName}
                                shortName={r.teamShortName}
                                primaryColor={r.teamPrimaryColor}
                                size="xs"
                              />
                              {r.teamName}
                            </Link>
                          </td>
                          <td className="px-2 py-3 text-center font-mono">{r.played}</td>
                          <td className="px-2 py-3 text-center font-mono">{r.won}</td>
                          <td className="px-2 py-3 text-center font-mono">{r.drawn}</td>
                          <td className="px-2 py-3 text-center font-mono">{r.lost}</td>
                          <td className="px-2 py-3 text-center font-mono">{r.goalDifference}</td>
                          <td className="py-3 pl-2 pr-5 text-center font-mono font-extrabold">{r.points}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-4 h-fit">
                <h3 className="flex items-center gap-2 font-display text-sm font-extrabold text-slate-900 dark:text-white mb-4">
                  <Award className="h-4 w-4 text-amber-500" /> Top Scorers
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {lb.topScorers.map((p, i) => (
                    <Link
                      key={p.playerId}
                      href={`/players/${p.publicId}`}
                      className="flex items-center justify-between py-2.5 text-xs hover:text-emerald-600"
                    >
                      <span>
                        <span className="mr-2 font-mono text-slate-400">{i + 1}.</span>
                        <strong>{p.fullName}</strong>{" "}
                        <span className="text-slate-500">({p.teamShortName})</span>
                      </span>
                      <span className="font-mono font-extrabold text-emerald-600">{p.goals}G</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {/* Historical Results */}
            <section>
              <h3 className="mb-3 font-display text-base font-extrabold text-slate-900 dark:text-white">
                Archived Match Results ({pastMatches.length})
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {pastMatches.map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </PublicShell>
  );
}
