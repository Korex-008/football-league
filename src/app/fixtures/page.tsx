import React from "react";
import { db } from "@/db";
import { teams } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { PublicShell } from "@/components/layout/PublicShell";
import { FixturesClient } from "@/components/public/FixturesClient";
import { getBrandingSettings } from "@/lib/settings";
import { getActiveSeasonAndCompetition, getEnrichedMatches } from "@/lib/public-queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Fixtures & Results",
};

export default async function FixturesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const sp = await searchParams;
  const [branding, ctx, activeTeams] = await Promise.all([
    getBrandingSettings(),
    getActiveSeasonAndCompetition(),
    db.select().from(teams).where(eq(teams.status, "active")).orderBy(asc(teams.name)),
  ]);

  const seasonMatches = ctx.activeSeason
    ? await getEnrichedMatches({ seasonId: ctx.activeSeason.id })
    : await getEnrichedMatches();

  const activeComps = ctx.activeSeason
    ? ctx.allCompetitions.filter((c) => c.seasonId === ctx.activeSeason!.id)
    : ctx.allCompetitions;

  return (
    <PublicShell>
      <div className="border-b border-slate-200 bg-[#0B1120] py-8 text-white dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
            {ctx.activeSeason?.name ?? "Official Schedule"}
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">
            Fixtures &amp; Results
          </h1>
          <p className="mt-1.5 text-xs text-slate-300 sm:text-sm">
            Filter by team, round, stage, or date. Export official schedules as CSV or PDF, or add
            kickoff reminders to your calendar.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <FixturesClient
          initialMatches={seasonMatches}
          competitions={activeComps.map((c) => ({
            id: c.id,
            name: c.name,
            shortName: c.shortName,
          }))}
          teams={activeTeams.map((t) => ({ id: t.id, name: t.name, shortName: t.shortName }))}
          competitionName={branding.competitionName}
          initialStatus={sp.status || "all"}
        />
      </div>
    </PublicShell>
  );
}
