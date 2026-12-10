import React from "react";
import Link from "next/link";
import { db } from "@/db";
import { teams } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { PublicShell } from "@/components/layout/PublicShell";
import { PageHero } from "@/components/layout/PageHero";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { StrengthBars } from "@/components/ui/StrengthBars";
import { getTeamComparison } from "@/lib/public-queries";
import { formatShortDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Compare teams" };

type Search = { a?: string; b?: string };

export default async function ComparePage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const allTeams = await db.select().from(teams).where(eq(teams.status, "active")).orderBy(asc(teams.name));
  const teamA = allTeams.find((t) => t.slug === sp.a) ?? null;
  const teamB = allTeams.find((t) => t.slug === sp.b) ?? null;
  const ready = teamA && teamB && teamA.id !== teamB.id;
  const cmp = ready ? await getTeamComparison(teamA.id, teamB.id) : null;

  const select = "w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm dark:border-slate-700 dark:bg-slate-900";
  const clean = (n: string) => n.replace(" (Sample)", "");

  return (
    <PublicShell>
      <PageHero
        eyebrow={<>Head to head</>}
        title={<>Compare teams</>}
        sub={<>Pick two teams to see their strength ratings, season records and every match they have played against each other.</>}
      />

      <div className="mx-auto max-w-5xl space-y-10 px-4 py-8 sm:px-6">
        <form method="get" className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-slate-900/60 sm:grid-cols-[1fr_1fr_auto]">
          <select name="a" defaultValue={teamA?.slug ?? ""} className={select} aria-label="First team">
            <option value="">Choose first team</option>
            {allTeams.map((t) => (
              <option key={t.id} value={t.slug}>{clean(t.name)}</option>
            ))}
          </select>
          <select name="b" defaultValue={teamB?.slug ?? ""} className={select} aria-label="Second team">
            <option value="">Choose second team</option>
            {allTeams.map((t) => (
              <option key={t.id} value={t.slug}>{clean(t.name)}</option>
            ))}
          </select>
          <button type="submit" className="rounded-xl bg-amber-300 px-6 py-3 text-sm font-bold text-slate-950 hover:bg-amber-200">
            Compare
          </button>
        </form>

        {teamA && teamB && teamA.id === teamB.id && (
          <p className="text-center text-sm text-slate-500">Choose two different teams.</p>
        )}

        {cmp && teamA && teamB && (
          <>
            {/* Face off */}
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-2xl bg-slate-950 p-6 text-white sm:p-8">
              {[teamA, teamB].map((t, i) => (
                <React.Fragment key={t.id}>
                  {i === 1 && <span className="font-display text-4xl font-extrabold text-amber-300 sm:text-6xl">VS</span>}
                  <Link href={`/teams/${t.slug}`} className="flex flex-col items-center text-center">
                    <TeamBadge name={t.name} shortName={t.shortName} logoUrl={t.logoUrl} primaryColor={t.primaryColor} secondaryColor={t.secondaryColor} size="lg" />
                    <span className="mt-3 font-display text-2xl font-extrabold uppercase leading-tight sm:text-4xl">{clean(t.name)}</span>
                  </Link>
                </React.Fragment>
              ))}
            </div>

            {/* Strength side by side */}
            <div className="grid gap-6 rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-slate-900/60 md:grid-cols-2">
              {[{ t: teamA, d: cmp.a }, { t: teamB, d: cmp.b }].map(({ t, d }) => (
                <div key={t.id}>
                  <p className="mb-3 font-display text-2xl font-bold uppercase text-slate-900 dark:text-white">{clean(t.name)}</p>
                  <StrengthBars
                    color={t.primaryColor}
                    rated={d.strength.rated}
                    rows={[
                      { label: "Attack", value: d.strength.attack },
                      { label: "Defence", value: d.strength.defence },
                      { label: "Results", value: d.strength.results },
                    ]}
                  />
                </div>
              ))}
            </div>

            {/* Season record */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900/60">
              <div className="grid grid-cols-3 border-b border-slate-100 px-5 py-3 text-xs font-semibold text-slate-500 dark:border-white/5">
                <span>{clean(teamA.shortName)}</span>
                <span className="text-center">Record</span>
                <span className="text-right">{clean(teamB.shortName)}</span>
              </div>
              {([
                ["Played", cmp.a.totals.played, cmp.b.totals.played],
                ["Won", cmp.a.totals.won, cmp.b.totals.won],
                ["Drawn", cmp.a.totals.drawn, cmp.b.totals.drawn],
                ["Lost", cmp.a.totals.lost, cmp.b.totals.lost],
                ["Goals scored", cmp.a.totals.goalsFor, cmp.b.totals.goalsFor],
                ["Goals conceded", cmp.a.totals.goalsAgainst, cmp.b.totals.goalsAgainst],
                ["Clean sheets", cmp.a.totals.cleanSheets, cmp.b.totals.cleanSheets],
              ] as Array<[string, number, number]>).map(([label, av, bv]) => (
                <div key={label} className="grid grid-cols-3 items-center border-b border-slate-100 px-5 py-3 last:border-0 dark:border-white/5">
                  <span className={`score-numeral text-3xl ${av > bv ? "text-amber-600 dark:text-amber-300" : "text-slate-900 dark:text-white"}`}>{av}</span>
                  <span className="text-center text-xs text-slate-500">{label}</span>
                  <span className={`score-numeral text-right text-3xl ${bv > av ? "text-amber-600 dark:text-amber-300" : "text-slate-900 dark:text-white"}`}>{bv}</span>
                </div>
              ))}
            </div>

            {/* Head to head */}
            <div>
              <h2 className="mb-4 font-display text-3xl font-extrabold uppercase leading-none text-slate-900 dark:text-white">
                Meetings
              </h2>
              {cmp.summary.played === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-10 text-center text-sm text-slate-500 dark:border-white/15">
                  These teams have not played each other yet.
                </div>
              ) : (
                <>
                  <div className="mb-5 grid grid-cols-3 gap-3 text-center">
                    {[
                      { label: `${clean(teamA.shortName)} wins`, v: cmp.summary.aWins },
                      { label: "Draws", v: cmp.summary.draws },
                      { label: `${clean(teamB.shortName)} wins`, v: cmp.summary.bWins },
                    ].map((x) => (
                      <div key={x.label} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-slate-900/60">
                        <p className="score-numeral text-5xl text-slate-900 dark:text-white">{x.v}</p>
                        <p className="mt-1 text-xs text-slate-500">{x.label}</p>
                      </div>
                    ))}
                  </div>
                  <ul className="space-y-2">
                    {cmp.meetings.map((m) => {
                      const home = m.homeTeamId === teamA.id ? teamA : teamB;
                      const away = m.homeTeamId === teamA.id ? teamB : teamA;
                      return (
                        <li key={m.id}>
                          <Link
                            href={`/matches/${m.id}`}
                            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm transition hover:border-amber-400 dark:border-white/10 dark:bg-slate-900/60"
                          >
                            <span className="truncate font-semibold text-slate-900 dark:text-white">{clean(home.shortName)}</span>
                            <span className="score-numeral text-2xl text-slate-900 dark:text-white">{m.homeScore} - {m.awayScore}</span>
                            <span className="truncate text-right font-semibold text-slate-900 dark:text-white">{clean(away.shortName)}</span>
                            <span className="hidden text-xs text-slate-500 sm:inline">{formatShortDate(m.kickoffAt)}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </PublicShell>
  );
}
