import React from "react";
import Link from "next/link";
import { db } from "@/db";
import { teams, teamMemberships } from "@/db/schema";
import { eq, asc, sql } from "drizzle-orm";
import { Tilt } from "@/components/motion/Tilt";
import { PageHero } from "@/components/layout/PageHero";
import { PublicShell } from "@/components/layout/PublicShell";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { FormPills, SamplePill } from "@/components/ui/StatusBadge";
import { FavouriteTeamButton } from "@/components/public/FavouriteTeamButton";
import {
  getActiveSeasonAndCompetition,
  getStandingsForCompetition,
} from "@/lib/public-queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Teams Directory",
};

export default async function TeamsPage() {
  const [ctx, allTeams, squadCounts] = await Promise.all([
    getActiveSeasonAndCompetition(),
    db.select().from(teams).where(eq(teams.status, "active")).orderBy(asc(teams.name)),
    db
      .select({
        teamId: teamMemberships.teamId,
        count: sql<number>`count(*)::int`,
      })
      .from(teamMemberships)
      .where(eq(teamMemberships.isActive, true))
      .groupBy(teamMemberships.teamId),
  ]);

  const table = ctx.primaryCompetition
    ? await getStandingsForCompetition(ctx.primaryCompetition.id)
    : [];
  const standingByTeam = new Map(table.map((r) => [r.teamId, r]));
  const countByTeam = new Map(squadCounts.map((c) => [c.teamId, c.count]));

  return (
    <PublicShell>
      <PageHero
        eyebrow={<>{ctx.activeSeason?.name ?? "Registered Clubs"}</>}
        title={<>Registered Teams</>}
        sub={<>Explore team colours, badges, coaches, squad rosters, standings positions, and QR profiles.</>}
      />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {allTeams.map((team) => {
            const st = standingByTeam.get(team.id);
            const squadSize = countByTeam.get(team.id) ?? 0;

            return (
              <Tilt key={team.id}>
              <div
                className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-amber-400/60 hover:shadow-xl dark:border-slate-800 dark:bg-slate-900"
              >
                <div
                  className="h-2 w-full"
                  style={{
                    background: `linear-gradient(90deg, ${team.primaryColor}, ${team.secondaryColor})`,
                  }}
                />
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/teams/${team.slug}`}>
                      <TeamBadge
                        name={team.name}
                        shortName={team.shortName}
                        logoUrl={team.logoUrl}
                        primaryColor={team.primaryColor}
                        secondaryColor={team.secondaryColor}
                        size="lg"
                      />
                    </Link>
                    <div className="flex items-center gap-1.5">
                      {st && (
                        <span className="rounded-lg bg-slate-900 px-2 py-1 font-mono text-xs font-bold text-white dark:bg-slate-800">
                          #{st.position}
                        </span>
                      )}
                      <FavouriteTeamButton slug={team.slug} teamName={team.name} compact />
                    </div>
                  </div>

                  <Link href={`/teams/${team.slug}`} className="mt-4 block">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate font-display text-2xl font-extrabold uppercase leading-none text-slate-900 group-hover:text-amber-600 dark:text-white dark:group-hover:text-amber-200">
                        {team.name.replace(" (Sample)", "")}
                      </h2>
                      {team.isSample && <SamplePill />}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                      {team.department}
                    </p>
                  </Link>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center dark:bg-slate-950/60">
                    <div>
                      <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                        {squadSize}
                      </p>
                      <p className="text-[10px] text-slate-500">Squad</p>
                    </div>
                    <div>
                      <p className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">
                        {st?.points ?? 0}
                      </p>
                      <p className="text-[10px] text-slate-500">Pts</p>
                    </div>
                    <div>
                      <p className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                        {st ? (st.goalDifference > 0 ? `+${st.goalDifference}` : st.goalDifference) : 0}
                      </p>
                      <p className="text-[10px] text-slate-500">GD</p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                    <FormPills form={st?.form ?? ""} />
                    <Link
                      href={`/teams/${team.slug}`}
                      className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                    >
                      Profile →
                    </Link>
                  </div>
                </div>
              </div>
              </Tilt>
            );
          })}
        </div>
      </div>
    </PublicShell>
  );
}
