import React from "react";
import { PublicShell } from "@/components/layout/PublicShell";
import { StatisticsClient, type StatBundle } from "@/components/public/StatisticsClient";
import { getBrandingSettings } from "@/lib/settings";
import {
  getActiveSeasonAndCompetition,
  getPlayerLeaderboards,
  getTeamStatsForCompetition,
} from "@/lib/public-queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Statistics & Leaderboards",
};

export default async function StatisticsPage() {
  const [branding, ctx] = await Promise.all([
    getBrandingSettings(),
    getActiveSeasonAndCompetition(),
  ]);

  const seasonNameById = new Map(ctx.allSeasons.map((s) => [s.id, s.name]));

  const bundles: StatBundle[] = await Promise.all(
    ctx.allCompetitions.map(async (c) => {
      const [lb, tStats] = await Promise.all([
        getPlayerLeaderboards(c.id, 100),
        getTeamStatsForCompetition(c.id),
      ]);
      return {
        competitionId: c.id,
        competitionName: c.name,
        seasonName: seasonNameById.get(c.seasonId) ?? "Season",
        players: lb.all,
        teams: tStats,
      };
    })
  );

  return (
    <PublicShell>
      <div className="border-b border-slate-200 bg-[#0B1120] py-8 text-white dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
            Verified Performance Data
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">
            Statistics &amp; Leaderboards
          </h1>
          <p className="mt-1.5 text-xs text-slate-300 sm:text-sm">
            Golden Boot, assist leaders, clean sheets, appearances, discipline, and team analytics across seasons.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <StatisticsClient bundles={bundles} brandingName={branding.competitionName} />
      </div>
    </PublicShell>
  );
}
