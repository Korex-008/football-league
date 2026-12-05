import { NextRequest } from "next/server";
import { db } from "@/db";
import {
  users,
  roles,
  userRoles,
  coachTeamAssignments,
  teamManagerAssignments,
  teams,
  seasons,
  competitions,
  competitionTeams,
  venues,
  matchdays,
  players,
  teamMemberships,
  matches,
  matchEvents,
  matchOfficials,
  matchStatistics,
  lineups,
  lineupPlayers,
  playerRegistrationRequests,
  playerTransferRequests,
  newsArticles,
  announcements,
  mediaAssets,
  auditLogs,
} from "@/db/schema";
import { desc, asc, eq } from "drizzle-orm";
import { privateJson, requireApiAuth } from "@/lib/auth";
import { getBrandingSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["super_admin", "competition_admin"],
    checkCsrf: false,
  });
  if ("error" in auth) return auth.error;

  const isSuperAdmin = auth.user.roles.includes("super_admin");

  const [
    branding,
    allRoles,
    allUsers,
    allUserRoles,
    coachAssigns,
    managerAssigns,
    allTeams,
    allSeasons,
    allCompetitions,
    allCompTeams,
    allVenues,
    allMatchdays,
    allPlayers,
    allMemberships,
    allMatches,
    allMatchStats,
    allMatchOfficials,
    pendingEvents,
    allLineups,
    allLineupPlayers,
    regRequests,
    transferRequests,
    allNews,
    allAnnouncements,
    allMedia,
    recentAudit,
  ] = await Promise.all([
    getBrandingSettings(),
    db.select().from(roles).orderBy(asc(roles.id)),
    isSuperAdmin
      ? db
          .select({
            id: users.id,
            email: users.email,
            fullName: users.fullName,
            phone: users.phone,
            isActive: users.isActive,
            mustChangePassword: users.mustChangePassword,
            lastLoginAt: users.lastLoginAt,
            createdAt: users.createdAt,
          })
          .from(users)
          .orderBy(desc(users.createdAt))
      : db
          .select({
            id: users.id,
            email: users.email,
            fullName: users.fullName,
            phone: users.phone,
            isActive: users.isActive,
            mustChangePassword: users.mustChangePassword,
            lastLoginAt: users.lastLoginAt,
            createdAt: users.createdAt,
          })
          .from(users)
          .where(eq(users.isActive, true))
          .orderBy(asc(users.fullName)),
    db.select().from(userRoles),
    db.select().from(coachTeamAssignments),
    db.select().from(teamManagerAssignments),
    db.select().from(teams).orderBy(asc(teams.name)),
    db.select().from(seasons).orderBy(desc(seasons.startDate)),
    db.select().from(competitions).orderBy(desc(competitions.isPrimary), asc(competitions.id)),
    db.select().from(competitionTeams),
    db.select().from(venues).orderBy(asc(venues.name)),
    db.select().from(matchdays).orderBy(asc(matchdays.number)),
    db.select().from(players).orderBy(desc(players.createdAt)).limit(300),
    db.select().from(teamMemberships).where(eq(teamMemberships.isActive, true)),
    db.select().from(matches).orderBy(desc(matches.kickoffAt)).limit(150),
    db.select().from(matchStatistics),
    db.select().from(matchOfficials),
    db.select().from(matchEvents).where(eq(matchEvents.approvalStatus, "pending")).orderBy(desc(matchEvents.createdAt)),
    db.select().from(lineups).orderBy(desc(lineups.updatedAt)).limit(100),
    db.select().from(lineupPlayers).orderBy(asc(lineupPlayers.slotIndex)),
    db.select().from(playerRegistrationRequests).orderBy(desc(playerRegistrationRequests.createdAt)).limit(100),
    db.select().from(playerTransferRequests).orderBy(desc(playerTransferRequests.createdAt)).limit(100),
    db.select().from(newsArticles).orderBy(desc(newsArticles.createdAt)).limit(60),
    db.select().from(announcements).orderBy(desc(announcements.createdAt)).limit(60),
    db.select().from(mediaAssets).orderBy(desc(mediaAssets.createdAt)).limit(60),
    db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(100),
  ]);

  const roleById = new Map(allRoles.map((r) => [r.id, r]));
  const enrichedUsers = allUsers.map((u) => ({
    ...u,
    roles: allUserRoles
      .filter((ur) => ur.userId === u.id)
      .map((ur) => roleById.get(ur.roleId)?.slug)
      .filter((s): s is string => Boolean(s)),
    coachTeamIds: coachAssigns.filter((a) => a.userId === u.id && a.isActive).map((a) => a.teamId),
    managerTeamIds: managerAssigns.filter((a) => a.userId === u.id && a.isActive).map((a) => a.teamId),
  }));

  const membershipByPlayer = new Map(allMemberships.map((m) => [m.playerId, m]));
  const enrichedPlayers = allPlayers.map((p) => ({
    ...p,
    activeMembership: membershipByPlayer.get(p.id) ?? null,
  }));

  const playerById = new Map(allPlayers.map((p) => [p.id, p]));
  const enrichedLineups = allLineups.map((l) => ({
    ...l,
    players: allLineupPlayers
      .filter((lp) => lp.lineupId === l.id)
      .map((lp) => ({
        ...lp,
        fullName: playerById.get(lp.playerId)?.fullName ?? `Player #${lp.playerId}`,
        publicId: playerById.get(lp.playerId)?.publicId ?? "",
      })),
  }));

  const statsByMatch = new Map(allMatchStats.map((s) => [s.matchId, s]));
  const enrichedMatches = allMatches.map((m) => ({
    ...m,
    statistics: statsByMatch.get(m.id) ?? null,
    officials: allMatchOfficials.filter((o) => o.matchId === m.id),
  }));

  return privateJson({
    currentUser: auth.user,
    branding,
    roles: allRoles,
    users: enrichedUsers,
    teams: allTeams,
    seasons: allSeasons,
    competitions: allCompetitions,
    competitionTeams: allCompTeams,
    venues: allVenues,
    matchdays: allMatchdays,
    players: enrichedPlayers,
    matches: enrichedMatches,
    pendingEvents,
    lineups: enrichedLineups,
    registrationRequests: regRequests,
    transferRequests,
    newsArticles: allNews,
    announcements: allAnnouncements,
    mediaAssets: allMedia,
    auditLogs: recentAudit,
    kpis: {
      totalTeams: allTeams.length,
      totalPlayers: allPlayers.length,
      liveMatches: allMatches.filter((m) => m.status === "live" || m.status === "half_time").length,
      pendingLineups: allLineups.filter((l) => l.status === "submitted").length,
      pendingRegistrations: regRequests.filter((r) => r.status === "pending").length,
      pendingTransfers: transferRequests.filter((t) => t.status === "pending").length,
      pendingReports: allMatches.filter((m) => m.officialReportStatus === "submitted").length,
      pendingEvents: pendingEvents.length,
    },
  });
}
