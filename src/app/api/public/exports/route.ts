import { NextRequest } from "next/server";
import { db } from "@/db";
import { players, teamMemberships, teams } from "@/db/schema";
import { eq, and, asc } from "drizzle-orm";
import {
  getActiveSeasonAndCompetition,
  getEnrichedMatches,
  getPlayerLeaderboards,
  getStandingsForCompetition,
} from "@/lib/public-queries";
import { buildCsv } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const type = sp.get("type") || "standings";
  const compParam = sp.get("competitionId");
  const teamSlug = sp.get("teamSlug");

  const ctx = await getActiveSeasonAndCompetition();
  const competitionId = compParam ? Number(compParam) : ctx.primaryCompetition?.id;

  if (type === "standings" && competitionId) {
    const rows = await getStandingsForCompetition(competitionId);
    const csv = buildCsv(
      ["Pos", "Team", "Group", "P", "W", "D", "L", "GF", "GA", "GD", "Pts", "CS", "Form", "Zone"],
      rows.map((r) => [
        r.position,
        r.teamName,
        r.groupName ?? "",
        r.played,
        r.won,
        r.drawn,
        r.lost,
        r.goalsFor,
        r.goalsAgainst,
        r.goalDifference,
        r.points,
        r.cleanSheets,
        r.form,
        r.zone,
      ])
    );
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="ufl-standings-${competitionId}.csv"`,
      },
    });
  }

  if (type === "fixtures" && competitionId) {
    const list = await getEnrichedMatches({ competitionId });
    const csv = buildCsv(
      ["Match ID", "Round", "Stage", "Kickoff (UTC)", "Status", "Home Team", "Home Score", "Away Score", "Away Team", "Venue"],
      list.map((m) => [
        m.id,
        m.matchdayName,
        m.stage,
        m.kickoffAt,
        m.status,
        m.homeTeam.name,
        m.status === "scheduled" ? "" : m.homeScore,
        m.status === "scheduled" ? "" : m.awayScore,
        m.awayTeam.name,
        m.venueName,
      ])
    );
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="ufl-fixtures-${competitionId}.csv"`,
      },
    });
  }

  if (type === "stats" && competitionId) {
    const lb = await getPlayerLeaderboards(competitionId, 200);
    const csv = buildCsv(
      ["Player ID", "Player Name", "Position", "Team", "Apps", "Starts", "Mins", "Goals", "Penalties", "Assists", "Clean Sheets", "YC", "RC", "MOTM"],
      lb.all.map((p) => [
        p.publicId,
        p.fullName,
        p.primaryPosition,
        p.teamName,
        p.appearances,
        p.starts,
        p.minutesPlayed,
        p.goals,
        p.penaltyGoals,
        p.assists,
        p.cleanSheets,
        p.yellowCards,
        p.redCards,
        p.motmAwards,
      ])
    );
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="ufl-player-stats-${competitionId}.csv"`,
      },
    });
  }

  if (type === "squad" && teamSlug) {
    const [team] = await db.select().from(teams).where(eq(teams.slug, teamSlug)).limit(1);
    if (!team) return new Response("Team not found", { status: 404 });
    // Strict public fields only (NO dateOfBirth, NO studentIdNumber, NO email/phone!)
    const squad = await db
      .select({
        publicId: players.publicId,
        fullName: players.fullName,
        jerseyNumber: teamMemberships.jerseyNumber,
        primaryPosition: players.primaryPosition,
        squadRole: teamMemberships.squadRole,
        preferredFoot: players.preferredFoot,
        heightCm: players.heightCm,
        registrationStatus: players.registrationStatus,
      })
      .from(teamMemberships)
      .innerJoin(players, eq(teamMemberships.playerId, players.id))
      .where(and(eq(teamMemberships.teamId, team.id), eq(teamMemberships.isActive, true)))
      .orderBy(asc(teamMemberships.jerseyNumber));

    const csv = buildCsv(
      ["Player ID", "Jersey", "Full Name", "Position", "Role", "Foot", "Height (cm)", "Status"],
      squad.map((p) => [
        p.publicId,
        p.jerseyNumber,
        p.fullName,
        p.primaryPosition,
        p.squadRole,
        p.preferredFoot ?? "",
        p.heightCm ?? "",
        p.registrationStatus,
      ])
    );
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="ufl-squad-${team.slug}.csv"`,
      },
    });
  }

  return new Response("Unsupported export type", { status: 400 });
}
