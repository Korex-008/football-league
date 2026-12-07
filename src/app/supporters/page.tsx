import React from "react";
import { db } from "@/db";
import { teams } from "@/db/schema";
import { eq, asc } from "drizzle-orm";
import { PageHero } from "@/components/layout/PageHero";
import { PublicShell } from "@/components/layout/PublicShell";
import { SupportersClient } from "@/components/public/SupportersClient";
import { getBrandingSettings } from "@/lib/settings";
import { getActiveSeasonAndCompetition, getEnrichedMatches } from "@/lib/public-queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Supporter Hub",
};

export default async function SupportersPage() {
  const [branding, ctx, activeTeams] = await Promise.all([
    getBrandingSettings(),
    getActiveSeasonAndCompetition(),
    db.select().from(teams).where(eq(teams.status, "active")).orderBy(asc(teams.name)),
  ]);

  const upcoming = ctx.primaryCompetition
    ? (await getEnrichedMatches({ competitionId: ctx.primaryCompetition.id })).filter(
        (m) => m.status === "scheduled" || m.status === "live" || m.status === "half_time"
      )
    : [];

  return (
    <PublicShell>
      <PageHero
        eyebrow={<>Fan Experience &amp; Offline Tools</>}
        title={<>Supporter Hub</>}
        sub={<>Pick your favourite team, manage match reminders, download tables, and sync queued offline polls.</>}
      />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <SupportersClient
          teams={activeTeams}
          upcomingMatches={upcoming}
          competitionId={ctx.primaryCompetition?.id ?? null}
          competitionName={branding.competitionName}
        />
      </div>
    </PublicShell>
  );
}
