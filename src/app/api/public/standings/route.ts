import { NextRequest } from "next/server";
import { publicJson } from "@/lib/auth";
import {
  getActiveSeasonAndCompetition,
  getEnrichedMatches,
  getStandingsForCompetition,
} from "@/lib/public-queries";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const compParam = sp.get("competitionId");
  const ctx = await getActiveSeasonAndCompetition();

  const targetComp =
    (compParam
      ? ctx.allCompetitions.find((c) => c.id === Number(compParam))
      : ctx.primaryCompetition) ?? ctx.primaryCompetition;

  if (!targetComp) {
    return publicJson({ competition: null, standings: [], knockoutMatches: [] });
  }

  const [rows, compMatches] = await Promise.all([
    getStandingsForCompetition(targetComp.id),
    targetComp.format !== "league"
      ? getEnrichedMatches({ competitionId: targetComp.id })
      : Promise.resolve([]),
  ]);

  const knockoutMatches = compMatches.filter((m) =>
    ["quarter_final", "semi_final", "final", "round_of_16", "third_place"].includes(m.stage)
  );

  return publicJson({
    competition: targetComp,
    standings: rows,
    knockoutMatches,
  }, 15);
}
