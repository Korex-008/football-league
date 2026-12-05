import React from "react";
import { PublicShell } from "@/components/layout/PublicShell";
import { StandingsClient } from "@/components/public/StandingsClient";
import { getBrandingSettings } from "@/lib/settings";
import {
  getActiveSeasonAndCompetition,
  getEnrichedMatches,
  getStandingsForCompetition,
} from "@/lib/public-queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "League Standings",
};

export default async function StandingsPage() {
  const [branding, ctx] = await Promise.all([
    getBrandingSettings(),
    getActiveSeasonAndCompetition(),
  ]);

  const activeComps = ctx.activeSeason
    ? ctx.allCompetitions.filter((c) => c.seasonId === ctx.activeSeason!.id)
    : ctx.allCompetitions;

  const bundles = await Promise.all(
    activeComps.map(async (comp) => {
      const [rows, compMatches] = await Promise.all([
        getStandingsForCompetition(comp.id),
        comp.format !== "league"
          ? getEnrichedMatches({ competitionId: comp.id })
          : Promise.resolve([]),
      ]);
      const knockoutMatches = compMatches.filter((m) =>
        ["quarter_final", "semi_final", "final"].includes(m.stage)
      );
      return {
        id: comp.id,
        name: comp.name,
        shortName: comp.shortName,
        format: comp.format,
        pointsWin: comp.pointsWin,
        pointsDraw: comp.pointsDraw,
        pointsLoss: comp.pointsLoss,
        qualificationSpots: comp.qualificationSpots,
        relegationSpots: comp.relegationSpots,
        tieBreakRulesJson: Array.isArray(comp.tieBreakRulesJson)
          ? comp.tieBreakRulesJson
          : ["points", "goal_difference", "goals_for"],
        standings: rows,
        knockoutMatches,
      };
    })
  );

  return (
    <PublicShell>
      <div className="border-b border-slate-200 bg-[#0B1120] py-8 text-white dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
            {ctx.activeSeason?.name ?? "Season Table"}
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-3xl">
            League Standings &amp; Brackets
          </h1>
          <p className="mt-1.5 text-xs text-slate-300 sm:text-sm">
            Automatically calculated inside PostgreSQL transactions using configurable scoring and tie-break rules.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <StandingsClient bundles={bundles} brandingName={branding.competitionName} />
      </div>
    </PublicShell>
  );
}
