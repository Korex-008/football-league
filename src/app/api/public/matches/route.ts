import { NextRequest } from "next/server";
import { publicJson } from "@/lib/auth";
import { getActiveSeasonAndCompetition, getEnrichedMatches } from "@/lib/public-queries";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const compParam = sp.get("competitionId");
  const seasonParam = sp.get("seasonId");
  const teamParam = sp.get("teamId");
  const status = sp.get("status") || undefined;
  const stage = sp.get("stage") || undefined;
  const q = (sp.get("q") || "").trim().toLowerCase();
  const dateFilter = sp.get("date") || "";
  const page = Math.max(1, Number(sp.get("page") || 1) || 1);
  const pageSize = Math.min(50, Math.max(4, Number(sp.get("pageSize") || 12) || 12));

  let competitionId = compParam ? Number(compParam) : undefined;
  if (!competitionId && !seasonParam) {
    const ctx = await getActiveSeasonAndCompetition();
    competitionId = ctx.primaryCompetition?.id;
  }

  let list = await getEnrichedMatches({
    competitionId: competitionId && Number.isFinite(competitionId) ? competitionId : undefined,
    seasonId: seasonParam && Number.isFinite(Number(seasonParam)) ? Number(seasonParam) : undefined,
    teamId: teamParam && Number.isFinite(Number(teamParam)) ? Number(teamParam) : undefined,
    stage,
    order: status === "full_time" ? "desc" : "asc",
  });

  if (status === "upcoming") {
    list = list.filter((m) => m.status === "scheduled" || m.status === "postponed");
  } else if (status === "live") {
    list = list.filter((m) => m.status === "live" || m.status === "half_time");
  } else if (status === "results" || status === "full_time") {
    list = list.filter((m) => m.status === "full_time").reverse();
  } else if (status && status !== "all") {
    list = list.filter((m) => m.status === status);
  }

  if (dateFilter) {
    list = list.filter((m) => m.kickoffAt.slice(0, 10) === dateFilter);
  }

  if (q) {
    list = list.filter(
      (m) =>
        m.homeTeam.name.toLowerCase().includes(q) ||
        m.awayTeam.name.toLowerCase().includes(q) ||
        m.venueName.toLowerCase().includes(q) ||
        m.matchdayName.toLowerCase().includes(q)
    );
  }

  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const items = list.slice((safePage - 1) * pageSize, safePage * pageSize);

  return publicJson({
    items,
    total,
    page: safePage,
    pageSize,
    totalPages,
  }, 10);
}
