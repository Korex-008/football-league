import React from "react";
import { db } from "@/db";
import { teams } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { PageHero } from "@/components/layout/PageHero";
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
      <PageHero
        eyebrow={<>{ctx.activeSeason?.name ?? "Official Schedule"}</>}
        title={<>Fixtures &amp; Results</>}
        sub={<>Filter by team, round, stage, or date. Export official schedules as CSV or PDF, or add
            kickoff reminders to your calendar.</>}
      />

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
