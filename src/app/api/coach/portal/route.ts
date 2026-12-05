import { NextRequest } from "next/server";
import { db } from "@/db";
import {
  teams,
  teamMemberships,
  players,
  matches,
  lineups,
  lineupPlayers,
  lineupSubmissions,
  lineupApprovals,
  playerRegistrationRequests,
  playerTransferRequests,
  teamStatistics,
  playerStatistics,
  standings,
  announcements,
  competitions,
  venues,
  matchdays,
} from "@/db/schema";
import { eq, and, or, inArray, desc, asc } from "drizzle-orm";
import { privateJson, requireApiAuth } from "@/lib/auth";
import { getActiveSeasonAndCompetition } from "@/lib/public-queries";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["coach"],
    permission: "coach.team.read",
    checkCsrf: false,
  });
  if ("error" in auth) return auth.error;

  // NEVER trust a teamId from query params unless verified against server-side assignment
  const assignedIds = auth.user.coachTeamIds;
  if (assignedIds.length === 0) {
    return privateJson(
      {
        error: "No team is currently assigned to your coach account. Contact the Super Admin.",
        team: null,
      },
      { status: 403 }
    );
  }

  const requestedTeamId = Number(req.nextUrl.searchParams.get("teamId") || 0);
  if (requestedTeamId && !assignedIds.includes(requestedTeamId)) {
    return privateJson(
      { error: "Forbidden: You are not authorised to view another team's private information." },
      { status: 403 }
    );
  }

  const activeTeamId = requestedTeamId && assignedIds.includes(requestedTeamId) ? requestedTeamId : assignedIds[0];

  const [
    [team],
    ctx,
    squadRows,
    teamMatches,
    allTeamsBasic,
    teamLineups,
    regReqs,
    transferReqs,
    coachAnnouncements,
    allComps,
    allVenues,
    allMds,
  ] = await Promise.all([
    db.select().from(teams).where(eq(teams.id, activeTeamId)).limit(1),
    getActiveSeasonAndCompetition(),
    db
      .select({
        membershipId: teamMemberships.id,
        playerId: players.id,
        publicId: players.publicId,
        firstName: players.firstName,
        lastName: players.lastName,
        fullName: players.fullName,
        primaryPosition: players.primaryPosition,
        secondaryPosition: players.secondaryPosition,
        preferredFoot: players.preferredFoot,
        heightCm: players.heightCm,
        photoUrl: players.photoUrl,
        registrationStatus: players.registrationStatus,
        jerseyNumber: teamMemberships.jerseyNumber,
        squadRole: teamMemberships.squadRole,
        membershipStatus: teamMemberships.status,
      })
      .from(teamMemberships)
      .innerJoin(players, eq(teamMemberships.playerId, players.id))
      .where(and(eq(teamMemberships.teamId, activeTeamId), eq(teamMemberships.isActive, true)))
      .orderBy(asc(teamMemberships.jerseyNumber)),
    db
      .select()
      .from(matches)
      .where(or(eq(matches.homeTeamId, activeTeamId), eq(matches.awayTeamId, activeTeamId)))
      .orderBy(asc(matches.kickoffAt)),
    db
      .select({
        id: teams.id,
        name: teams.name,
        shortName: teams.shortName,
        primaryColor: teams.primaryColor,
        logoUrl: teams.logoUrl,
      })
      .from(teams)
      .where(eq(teams.status, "active")),
    db
      .select()
      .from(lineups)
      .where(eq(lineups.teamId, activeTeamId))
      .orderBy(desc(lineups.updatedAt)),
    db
      .select()
      .from(playerRegistrationRequests)
      .where(eq(playerRegistrationRequests.teamId, activeTeamId))
      .orderBy(desc(playerRegistrationRequests.createdAt)),
    db
      .select()
      .from(playerTransferRequests)
      .where(
        or(
          eq(playerTransferRequests.fromTeamId, activeTeamId),
          eq(playerTransferRequests.toTeamId, activeTeamId)
        )
      )
      .orderBy(desc(playerTransferRequests.createdAt)),
    db
      .select()
      .from(announcements)
      .where(
        and(
          eq(announcements.isActive, true),
          inArray(announcements.audience, ["coaches", "all_portals", "public"])
        )
      )
      .orderBy(desc(announcements.isPinned), desc(announcements.createdAt))
      .limit(8),
    db.select().from(competitions),
    db.select().from(venues),
    db.select().from(matchdays),
  ]);

  const lineupIds = teamLineups.map((l) => l.id);
  const [lpRows, subRows, apprRows] =
    lineupIds.length > 0
      ? await Promise.all([
          db
            .select()
            .from(lineupPlayers)
            .where(inArray(lineupPlayers.lineupId, lineupIds))
            .orderBy(asc(lineupPlayers.slotIndex)),
          db
            .select()
            .from(lineupSubmissions)
            .where(inArray(lineupSubmissions.lineupId, lineupIds))
            .orderBy(desc(lineupSubmissions.createdAt)),
          db
            .select()
            .from(lineupApprovals)
            .where(inArray(lineupApprovals.lineupId, lineupIds))
            .orderBy(desc(lineupApprovals.createdAt)),
        ])
      : [[], [], []];

  const primaryCompId = ctx.primaryCompetition?.id;
  const [standingRow, teamStatRow, playerStatRows] = primaryCompId
    ? await Promise.all([
        db
          .select()
          .from(standings)
          .where(and(eq(standings.competitionId, primaryCompId), eq(standings.teamId, activeTeamId)))
          .limit(1),
        db
          .select()
          .from(teamStatistics)
          .where(
            and(eq(teamStatistics.competitionId, primaryCompId), eq(teamStatistics.teamId, activeTeamId))
          )
          .limit(1),
        db
          .select()
          .from(playerStatistics)
          .where(
            and(
              eq(playerStatistics.competitionId, primaryCompId),
              eq(playerStatistics.teamId, activeTeamId)
            )
          ),
      ])
    : [[], [], []];

  const teamById = new Map(allTeamsBasic.map((t) => [t.id, t]));
  const compById = new Map(allComps.map((c) => [c.id, c]));
  const venueById = new Map(allVenues.map((v) => [v.id, v]));
  const mdById = new Map(allMds.map((md) => [md.id, md]));

  const formattedMatches = teamMatches.map((m) => {
    const comp = compById.get(m.competitionId);
    const deadlineMin = comp?.lineupDeadlineMinutes ?? 45;
    const deadlineAt = new Date(m.kickoffAt.getTime() - deadlineMin * 60 * 1000);
    const isPastKickoff = Date.now() >= m.kickoffAt.getTime();
    return {
      ...m,
      kickoffAt: m.kickoffAt.toISOString(),
      deadlineAt: deadlineAt.toISOString(),
      lineupDeadlineMinutes: deadlineMin,
      isLocked:
        Boolean(m.lineupLockedAt) ||
        isPastKickoff ||
        ["live", "half_time", "full_time", "cancelled"].includes(m.status),
      competitionName: comp?.name ?? "Competition",
      venueName: m.venueId ? venueById.get(m.venueId)?.name ?? "TBD" : "TBD",
      matchdayName: m.matchdayId ? mdById.get(m.matchdayId)?.name ?? m.stage : m.stage,
      homeTeam: teamById.get(m.homeTeamId) ?? null,
      awayTeam: teamById.get(m.awayTeamId) ?? null,
    };
  });

  const formattedLineups = teamLineups.map((l) => ({
    ...l,
    players: lpRows.filter((lp) => lp.lineupId === l.id),
    submissions: subRows.filter((s) => s.lineupId === l.id),
    approvals: apprRows.filter((a) => a.lineupId === l.id),
  }));

  // Public list of other teams' active players for transfer request targeting (public fields only)
  const otherTeams = allTeamsBasic.filter((t) => t.id !== activeTeamId);

  return privateJson({
    user: {
      id: auth.user.id,
      fullName: auth.user.fullName,
      email: auth.user.email,
      assignedTeamIds: assignedIds,
    },
    team,
    activeSeason: ctx.activeSeason,
    primaryCompetition: ctx.primaryCompetition,
    squad: squadRows,
    matches: formattedMatches,
    lineups: formattedLineups,
    registrationRequests: regReqs,
    transferRequests: transferReqs,
    standing: standingRow[0] ?? null,
    teamStatistics: teamStatRow[0] ?? null,
    playerStatistics: playerStatRows,
    announcements: coachAnnouncements,
    otherTeams,
  });
}
