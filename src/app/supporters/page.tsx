import React from "react";
import { db } from "@/db";
import { teams } from "@/db/schema";
import { eq, asc } from "drizzle-orm";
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
      <div className="border-b border-slate-200 bg-[#0B1120] py-8 text-white dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
            Fan Experience &amp; Offline Tools
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">
            Supporter Hub
          </h1>
          <p className="mt-1.5 text-xs text-slate-300 sm:text-sm">
            Pick your favourite team, manage match reminders, download tables, and sync queued offline polls.
          </p>
        </div>
      </div>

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
