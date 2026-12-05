import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  matches,
  matchEvents,
  matchStatistics,
  matchOfficials,
  teams,
  teamMemberships,
  players,
  venues,
  competitions,
} from "@/db/schema";
import { eq, inArray, and, asc, desc } from "drizzle-orm";
import {
  getAssignedOfficialMatchIds,
  getClientIp,
  privateJson,
  requireApiAuth,
} from "@/lib/auth";
import { createNotification, logAudit } from "@/lib/audit";
import { getBrandingSettings } from "@/lib/settings";
import { recalculateCompetition } from "@/lib/recalculate";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["match_official"],
    permission: "official.matches.read",
    checkCsrf: false,
  });
  if ("error" in auth) return auth.error;

  const matchIds = await getAssignedOfficialMatchIds(auth.user.id);
  if (matchIds.length === 0) {
    return privateJson({
      user: { id: auth.user.id, fullName: auth.user.fullName, email: auth.user.email },
      matches: [],
    });
  }

  const [matchRows, assignRows, eventRows, statRows, venueRows, compRows] = await Promise.all([
    db.select().from(matches).where(inArray(matches.id, matchIds)).orderBy(desc(matches.kickoffAt)),
    db.select().from(matchOfficials).where(and(eq(matchOfficials.userId, auth.user.id), inArray(matchOfficials.matchId, matchIds))),
    db.select().from(matchEvents).where(inArray(matchEvents.matchId, matchIds)).orderBy(asc(matchEvents.minute)),
    db.select().from(matchStatistics).where(inArray(matchStatistics.matchId, matchIds)),
    db.select().from(venues),
    db.select().from(competitions),
  ]);

  const teamIds = Array.from(new Set(matchRows.flatMap((m) => [m.homeTeamId, m.awayTeamId])));
  const [teamRows, squadRows] = await Promise.all([
    db.select({ id: teams.id, name: teams.name, shortName: teams.shortName, primaryColor: teams.primaryColor }).from(teams).where(inArray(teams.id, teamIds)),
    db
      .select({
        teamId: teamMemberships.teamId,
        playerId: players.id,
        fullName: players.fullName,
        publicId: players.publicId,
        jerseyNumber: teamMemberships.jerseyNumber,
        primaryPosition: players.primaryPosition,
      })
      .from(teamMemberships)
      .innerJoin(players, eq(teamMemberships.playerId, players.id))
      .where(and(inArray(teamMemberships.teamId, teamIds), eq(teamMemberships.isActive, true)))
      .orderBy(asc(teamMemberships.jerseyNumber)),
  ]);

  const teamMap = new Map(teamRows.map((t) => [t.id, t]));
  const venueMap = new Map(venueRows.map((v) => [v.id, v]));
  const compMap = new Map(compRows.map((c) => [c.id, c]));
  const statMap = new Map(statRows.map((s) => [s.matchId, s]));
  const roleMap = new Map(assignRows.map((a) => [a.matchId, a.role]));
  const playerMap = new Map(squadRows.map((p) => [p.playerId, p]));

  return privateJson({
    user: { id: auth.user.id, fullName: auth.user.fullName, email: auth.user.email },
    matches: matchRows.map((m) => ({
      ...m,
      kickoffAt: m.kickoffAt.toISOString(),
      assignedRole: roleMap.get(m.id) ?? "referee",
      venueName: m.venueId ? venueMap.get(m.venueId)?.name ?? "TBD" : "TBD",
      competitionName: compMap.get(m.competitionId)?.name ?? "Competition",
      homeTeam: teamMap.get(m.homeTeamId),
      awayTeam: teamMap.get(m.awayTeamId),
      homeSquad: squadRows.filter((p) => p.teamId === m.homeTeamId),
      awaySquad: squadRows.filter((p) => p.teamId === m.awayTeamId),
      statistics: statMap.get(m.id) ?? null,
      events: eventRows
        .filter((e) => e.matchId === m.id)
        .map((e) => ({
          ...e,
          playerName: e.playerId ? playerMap.get(e.playerId)?.fullName ?? `#${e.playerId}` : null,
          relatedPlayerName: e.relatedPlayerId
            ? playerMap.get(e.relatedPlayerId)?.fullName ?? `#${e.relatedPlayerId}`
            : null,
        })),
    })),
  });
}

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("submit_event"),
    matchId: z.number().int().positive(),
    teamId: z.number().int().positive(),
    playerId: z.number().int().positive().optional().nullable(),
    relatedPlayerId: z.number().int().positive().optional().nullable(),
    eventType: z.enum([
      "goal",
      "own_goal",
      "penalty_goal",
      "penalty_missed",
      "yellow_card",
      "red_card",
      "second_yellow",
      "substitution",
      "injury",
      "incident",
    ]),
    minute: z.number().int().min(0).max(130),
    addedTime: z.number().int().min(0).max(20).default(0),
    half: z.enum(["1H", "2H", "ET1", "ET2", "PEN"]).default("1H"),
    description: z.string().trim().max(300).default(""),
  }),
  z.object({
    action: z.literal("submit_report"),
    matchId: z.number().int().positive(),
    reportedHomeScore: z.number().int().min(0).max(50),
    reportedAwayScore: z.number().int().min(0).max(50),
    weatherNote: z.string().trim().max(120).optional(),
    attendance: z.number().int().min(0).max(200000).optional().nullable(),
    notes: z.string().trim().min(5).max(3000),
    recommendPostponement: z.boolean().default(false),
    stats: z
      .object({
        homePossession: z.number().int().min(0).max(100),
        awayPossession: z.number().int().min(0).max(100),
        homeShots: z.number().int().min(0).max(100),
        awayShots: z.number().int().min(0).max(100),
        homeShotsOnTarget: z.number().int().min(0).max(100),
        awayShotsOnTarget: z.number().int().min(0).max(100),
        homeCorners: z.number().int().min(0).max(50),
        awayCorners: z.number().int().min(0).max(50),
        homeFouls: z.number().int().min(0).max(60),
        awayFouls: z.number().int().min(0).max(60),
      })
      .optional(),
  }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["match_official"],
  });
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson({ error: "Invalid official submission.", details: parsed.error.flatten() }, { status: 400 });
  }

  const assignedMatchIds = await getAssignedOfficialMatchIds(auth.user.id);
  if (!assignedMatchIds.includes(parsed.data.matchId)) {
    return privateJson(
      { error: "Forbidden: You are not assigned as a match official for this fixture." },
      { status: 403 }
    );
  }

  const [m] = await db.select().from(matches).where(eq(matches.id, parsed.data.matchId)).limit(1);
  if (!m) return privateJson({ error: "Match not found." }, { status: 404 });

  const ip = getClientIp(req);
  const branding = await getBrandingSettings();

  if (parsed.data.action === "submit_event") {
    const approvalStatus = branding.officialDirectEventPublish ? "approved" : "pending";
    const [ev] = await db
      .insert(matchEvents)
      .values({
        matchId: m.id,
        teamId: parsed.data.teamId,
        playerId: parsed.data.playerId ?? null,
        relatedPlayerId: parsed.data.relatedPlayerId ?? null,
        eventType: parsed.data.eventType,
        minute: parsed.data.minute,
        addedTime: parsed.data.addedTime,
        half: parsed.data.half,
        description: parsed.data.description,
        approvalStatus,
        recordedById: auth.user.id,
        approvedById: approvalStatus === "approved" ? auth.user.id : null,
      })
      .returning();

    if (approvalStatus === "approved" && m.status === "full_time") {
      await recalculateCompetition(m.competitionId);
    }

    await logAudit({
      actor: auth.user,
      action: "official.event_submitted",
      entityType: "match_event",
      entityId: ev.id,
      summary: `Official submitted ${ev.eventType} (${approvalStatus}) at ${ev.minute}' for Match #${m.id}`,
      ipAddress: ip,
    });

    return privateJson({ ok: true, event: ev, approvalStatus }, { status: 201 });
  }

  if (parsed.data.action === "submit_report") {
    const report = parsed.data;
    const reportNote = `${report.recommendPostponement ? "[POSTPONEMENT/INCIDENT ALERT] " : ""}Reported Score: ${report.reportedHomeScore}-${report.reportedAwayScore}. ${report.notes}`;

    await db.transaction(async (tx) => {
      await tx
        .update(matches)
        .set({
          officialReportStatus: "submitted",
          officialReportNotes: reportNote,
          officialReportSubmittedById: auth.user.id,
          weatherNote: report.weatherNote ?? m.weatherNote,
          attendance: report.attendance ?? m.attendance,
          updatedAt: new Date(),
        })
        .where(eq(matches.id, m.id));

      if (report.stats) {
        const s = report.stats;
        await tx
          .insert(matchStatistics)
          .values({
            matchId: m.id,
            ...s,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: matchStatistics.matchId,
            set: { ...s, updatedAt: new Date() },
          });
      }
    });

    await createNotification({
      targetRole: "super_admin",
      type: "match_report",
      title: `Official Match Report Submitted — Match #${m.id}`,
      body: `${auth.user.fullName} submitted a report (${parsed.data.reportedHomeScore}-${parsed.data.reportedAwayScore}) awaiting competition admin verification.`,
      linkUrl: "/admin",
    });

    await logAudit({
      actor: auth.user,
      action: "official.report_submitted",
      entityType: "match",
      entityId: m.id,
      summary: `Submitted official report for Match #${m.id} (${parsed.data.reportedHomeScore}-${parsed.data.reportedAwayScore})`,
      ipAddress: ip,
    });

    return privateJson({ ok: true });
  }

  return privateJson({ error: "Unsupported action." }, { status: 400 });
}
