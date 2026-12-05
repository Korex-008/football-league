import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  matches,
  matchEvents,
  matchStatistics,
  matchOfficials,
  lineups,
  users,
} from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getClientIp, privateJson, requireApiAuth } from "@/lib/auth";
import { createNotification, logAudit } from "@/lib/audit";
import { recalculateCompetition } from "@/lib/recalculate";
import { isSafeHttpOrLocalUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

const createFixtureSchema = z.object({
  action: z.literal("create_fixture"),
  competitionId: z.number().int().positive(),
  seasonId: z.number().int().positive(),
  matchdayId: z.number().int().positive().optional().nullable(),
  venueId: z.number().int().positive().optional().nullable(),
  homeTeamId: z.number().int().positive(),
  awayTeamId: z.number().int().positive(),
  stage: z.enum(["regular", "group", "quarter_final", "semi_final", "final"]).default("regular"),
  groupName: z.string().trim().max(40).optional().nullable(),
  bracketSlot: z.string().trim().max(20).optional().nullable(),
  kickoffAt: z.string().min(10),
  refereeName: z.string().trim().max(100).optional().nullable(),
  isFeatured: z.boolean().default(false),
});

const updateScoreSchema = z.object({
  action: z.literal("update_score"),
  matchId: z.number().int().positive(),
  status: z.enum(["scheduled", "live", "half_time", "full_time", "postponed", "cancelled"]),
  minute: z.number().int().min(0).max(150).optional().nullable(),
  homeScore: z.number().int().min(0).max(50),
  awayScore: z.number().int().min(0).max(50),
  homeHalftimeScore: z.number().int().min(0).max(50).optional().nullable(),
  awayHalftimeScore: z.number().int().min(0).max(50).optional().nullable(),
  homePenaltyScore: z.number().int().min(0).max(30).optional().nullable(),
  awayPenaltyScore: z.number().int().min(0).max(30).optional().nullable(),
  motmPlayerId: z.number().int().positive().optional().nullable(),
  attendance: z.number().int().min(0).max(200000).optional().nullable(),
  reportSummary: z.string().trim().max(3000).optional().nullable(),
  highlightUrl: z.string().trim().max(500).optional().nullable(),
  isFeatured: z.boolean().optional(),
  lockLineups: z.boolean().optional(),
});

const addEventSchema = z.object({
  action: z.literal("add_event"),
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
  autoIncrementScore: z.boolean().default(true),
});

const reviewEventSchema = z.object({
  action: z.literal("review_event"),
  eventId: z.number().int().positive(),
  decision: z.enum(["approved", "rejected"]),
});

const assignOfficialSchema = z.object({
  action: z.literal("assign_official"),
  matchId: z.number().int().positive(),
  userId: z.number().int().positive().optional().nullable(),
  officialName: z.string().trim().min(2).max(100),
  role: z
    .enum(["referee", "assistant_1", "assistant_2", "fourth_official", "match_commissioner"])
    .default("referee"),
});

const updateStatsSchema = z.object({
  action: z.literal("update_stats"),
  matchId: z.number().int().positive(),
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
  homeOffsides: z.number().int().min(0).max(30).default(0),
  awayOffsides: z.number().int().min(0).max(30).default(0),
  homeSaves: z.number().int().min(0).max(50).default(0),
  awaySaves: z.number().int().min(0).max(50).default(0),
});

const reviewReportSchema = z.object({
  action: z.literal("review_official_report"),
  matchId: z.number().int().positive(),
  decision: z.enum(["approved", "rejected"]),
  notes: z.string().trim().max(1000).optional(),
  approvePendingEvents: z.boolean().default(true),
});

const unionSchema = z.discriminatedUnion("action", [
  createFixtureSchema,
  updateScoreSchema,
  addEventSchema,
  reviewEventSchema,
  assignOfficialSchema,
  updateStatsSchema,
  reviewReportSchema,
]);

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["super_admin", "competition_admin"],
  });
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = unionSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson({ error: "Invalid match action payload.", details: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;
  const ip = getClientIp(req);

  if (data.action === "create_fixture") {
    if (data.homeTeamId === data.awayTeamId) {
      return privateJson({ error: "Home and away teams must be different." }, { status: 400 });
    }
    const kickoff = new Date(data.kickoffAt);
    if (Number.isNaN(kickoff.getTime())) {
      return privateJson({ error: "Invalid kickoff date/time." }, { status: 400 });
    }

    const [created] = await db
      .insert(matches)
      .values({
        competitionId: data.competitionId,
        seasonId: data.seasonId,
        matchdayId: data.matchdayId ?? null,
        venueId: data.venueId ?? null,
        homeTeamId: data.homeTeamId,
        awayTeamId: data.awayTeamId,
        stage: data.stage,
        groupName: data.groupName || null,
        bracketSlot: data.bracketSlot || null,
        kickoffAt: kickoff,
        status: "scheduled",
        refereeName: data.refereeName || null,
        isFeatured: data.isFeatured,
      })
      .returning();

    // Notify both teams' coaches/managers
    await Promise.all([
      createNotification({
        targetTeamId: data.homeTeamId,
        type: "fixture",
        title: "New Fixture Scheduled",
        body: `Match #${created.id} has been scheduled for ${kickoff.toUTCString()}. Submit your lineup ahead of the deadline.`,
        linkUrl: `/coach`,
      }),
      createNotification({
        targetTeamId: data.awayTeamId,
        type: "fixture",
        title: "New Fixture Scheduled",
        body: `Match #${created.id} has been scheduled for ${kickoff.toUTCString()}. Submit your lineup ahead of the deadline.`,
        linkUrl: `/coach`,
      }),
    ]);

    await logAudit({
      actor: auth.user,
      action: "match.created",
      entityType: "match",
      entityId: created.id,
      summary: `Scheduled Match #${created.id} (Team #${data.homeTeamId} vs Team #${data.awayTeamId})`,
      ipAddress: ip,
    });

    return privateJson({ ok: true, match: created }, { status: 201 });
  }

  if (data.action === "update_score") {
    if (!isSafeHttpOrLocalUrl(data.highlightUrl)) {
      return privateJson({ error: "Invalid highlight URL." }, { status: 400 });
    }
    const [existing] = await db.select().from(matches).where(eq(matches.id, data.matchId)).limit(1);
    if (!existing) return privateJson({ error: "Match not found." }, { status: 404 });

    const shouldLock =
      data.lockLineups ||
      data.status === "live" ||
      data.status === "half_time" ||
      data.status === "full_time";

    await db.transaction(async (tx) => {
      await tx
        .update(matches)
        .set({
          status: data.status,
          minute: data.minute ?? (data.status === "full_time" ? 90 : existing.minute),
          homeScore: data.homeScore,
          awayScore: data.awayScore,
          homeHalftimeScore: data.homeHalftimeScore ?? existing.homeHalftimeScore,
          awayHalftimeScore: data.awayHalftimeScore ?? existing.awayHalftimeScore,
          homePenaltyScore: data.homePenaltyScore ?? existing.homePenaltyScore,
          awayPenaltyScore: data.awayPenaltyScore ?? existing.awayPenaltyScore,
          motmPlayerId: data.motmPlayerId !== undefined ? data.motmPlayerId : existing.motmPlayerId,
          attendance: data.attendance !== undefined ? data.attendance : existing.attendance,
          reportSummary: data.reportSummary !== undefined ? data.reportSummary : existing.reportSummary,
          highlightUrl: data.highlightUrl !== undefined ? data.highlightUrl : existing.highlightUrl,
          isFeatured: data.isFeatured !== undefined ? data.isFeatured : existing.isFeatured,
          ...(shouldLock && !existing.lineupLockedAt ? { lineupLockedAt: new Date() } : {}),
          updatedAt: new Date(),
        })
        .where(eq(matches.id, data.matchId));

      if (shouldLock) {
        await tx
          .update(lineups)
          .set({ status: "locked", updatedAt: new Date() })
          .where(and(eq(lineups.matchId, data.matchId), eq(lineups.status, "approved")));
      }
    });

    // Always recalculate when match enters/leaves full_time or updates full_time score
    if (existing.status === "full_time" || data.status === "full_time") {
      await recalculateCompetition(existing.competitionId);
    }

    await logAudit({
      actor: auth.user,
      action: "match.score_updated",
      entityType: "match",
      entityId: data.matchId,
      summary: `Updated Match #${data.matchId}: ${data.homeScore}-${data.awayScore} (${data.status}${data.minute != null ? ` ${data.minute}'` : ""})`,
      ipAddress: ip,
    });

    return privateJson({ ok: true });
  }

  if (data.action === "add_event") {
    const [m] = await db.select().from(matches).where(eq(matches.id, data.matchId)).limit(1);
    if (!m) return privateJson({ error: "Match not found." }, { status: 404 });

    await db.transaction(async (tx) => {
      await tx.insert(matchEvents).values({
        matchId: data.matchId,
        teamId: data.teamId,
        playerId: data.playerId ?? null,
        relatedPlayerId: data.relatedPlayerId ?? null,
        eventType: data.eventType,
        minute: data.minute,
        addedTime: data.addedTime,
        half: data.half,
        description: data.description,
        approvalStatus: "approved",
        recordedById: auth.user.id,
        approvedById: auth.user.id,
      });

      if (data.autoIncrementScore) {
        if (data.eventType === "goal" || data.eventType === "penalty_goal") {
          const isHome = data.teamId === m.homeTeamId;
          await tx
            .update(matches)
            .set({
              homeScore: isHome ? m.homeScore + 1 : m.homeScore,
              awayScore: isHome ? m.awayScore : m.awayScore + 1,
              minute: Math.max(m.minute ?? 0, data.minute),
              updatedAt: new Date(),
            })
            .where(eq(matches.id, m.id));
        } else if (data.eventType === "own_goal") {
          // Own goal credits opponent
          const isHomeOwn = data.teamId === m.homeTeamId;
          await tx
            .update(matches)
            .set({
              homeScore: isHomeOwn ? m.homeScore : m.homeScore + 1,
              awayScore: isHomeOwn ? m.awayScore + 1 : m.awayScore,
              updatedAt: new Date(),
            })
            .where(eq(matches.id, m.id));
        }
      }
    });

    if (m.status === "full_time") {
      await recalculateCompetition(m.competitionId);
    }

    await logAudit({
      actor: auth.user,
      action: "match.event_recorded",
      entityType: "match",
      entityId: m.id,
      summary: `Recorded ${data.eventType} at ${data.minute}' in Match #${m.id}`,
      ipAddress: ip,
    });

    return privateJson({ ok: true }, { status: 201 });
  }

  if (data.action === "review_event") {
    const [ev] = await db.select().from(matchEvents).where(eq(matchEvents.id, data.eventId)).limit(1);
    if (!ev) return privateJson({ error: "Event not found." }, { status: 404 });

    await db
      .update(matchEvents)
      .set({ approvalStatus: data.decision, approvedById: auth.user.id })
      .where(eq(matchEvents.id, ev.id));

    const [m] = await db.select().from(matches).where(eq(matches.id, ev.matchId)).limit(1);
    if (m && m.status === "full_time") {
      await recalculateCompetition(m.competitionId);
    }

    await logAudit({
      actor: auth.user,
      action: `match.event_${data.decision}`,
      entityType: "match_event",
      entityId: ev.id,
      summary: `${data.decision} ${ev.eventType} event in Match #${ev.matchId}`,
      ipAddress: ip,
    });
    return privateJson({ ok: true });
  }

  if (data.action === "assign_official") {
    let resolvedName = data.officialName;
    if (data.userId) {
      const [u] = await db.select({ fullName: users.fullName }).from(users).where(eq(users.id, data.userId)).limit(1);
      if (u && !resolvedName) resolvedName = u.fullName;
    }

    await db.insert(matchOfficials).values({
      matchId: data.matchId,
      userId: data.userId ?? null,
      role: data.role,
      officialName: resolvedName,
      assignedById: auth.user.id,
    });

    if (data.role === "referee") {
      await db
        .update(matches)
        .set({ refereeName: resolvedName, updatedAt: new Date() })
        .where(eq(matches.id, data.matchId));
    }

    if (data.userId) {
      await createNotification({
        userId: data.userId,
        type: "fixture",
        title: "Match Official Assignment",
        body: `You have been assigned as ${data.role.replace("_", " ")} for Match #${data.matchId}.`,
        linkUrl: "/official",
      });
    }

    await logAudit({
      actor: auth.user,
      action: "match.official_assigned",
      entityType: "match",
      entityId: data.matchId,
      summary: `Assigned ${resolvedName} (${data.role}) to Match #${data.matchId}`,
      ipAddress: ip,
    });
    return privateJson({ ok: true }, { status: 201 });
  }

  if (data.action === "update_stats") {
    await db
      .insert(matchStatistics)
      .values({
        matchId: data.matchId,
        homePossession: data.homePossession,
        awayPossession: data.awayPossession,
        homeShots: data.homeShots,
        awayShots: data.awayShots,
        homeShotsOnTarget: data.homeShotsOnTarget,
        awayShotsOnTarget: data.awayShotsOnTarget,
        homeCorners: data.homeCorners,
        awayCorners: data.awayCorners,
        homeFouls: data.homeFouls,
        awayFouls: data.awayFouls,
        homeOffsides: data.homeOffsides,
        awayOffsides: data.awayOffsides,
        homeSaves: data.homeSaves,
        awaySaves: data.awaySaves,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: matchStatistics.matchId,
        set: {
          homePossession: data.homePossession,
          awayPossession: data.awayPossession,
          homeShots: data.homeShots,
          awayShots: data.awayShots,
          homeShotsOnTarget: data.homeShotsOnTarget,
          awayShotsOnTarget: data.awayShotsOnTarget,
          homeCorners: data.homeCorners,
          awayCorners: data.awayCorners,
          homeFouls: data.homeFouls,
          awayFouls: data.awayFouls,
          homeOffsides: data.homeOffsides,
          awayOffsides: data.awayOffsides,
          homeSaves: data.homeSaves,
          awaySaves: data.awaySaves,
          updatedAt: new Date(),
        },
      });
    return privateJson({ ok: true });
  }

  if (data.action === "review_official_report") {
    const [m] = await db.select().from(matches).where(eq(matches.id, data.matchId)).limit(1);
    if (!m) return privateJson({ error: "Match not found." }, { status: 404 });

    await db.transaction(async (tx) => {
      await tx
        .update(matches)
        .set({
          officialReportStatus: data.decision,
          officialReportReviewedById: auth.user.id,
          ...(data.decision === "approved" ? { status: "full_time", minute: 90 } : {}),
          updatedAt: new Date(),
        })
        .where(eq(matches.id, m.id));

      if (data.decision === "approved" && data.approvePendingEvents) {
        await tx
          .update(matchEvents)
          .set({ approvalStatus: "approved", approvedById: auth.user.id })
          .where(and(eq(matchEvents.matchId, m.id), eq(matchEvents.approvalStatus, "pending")));
      }
    });

    if (data.decision === "approved") {
      await recalculateCompetition(m.competitionId);
    }

    if (m.officialReportSubmittedById) {
      await createNotification({
        userId: m.officialReportSubmittedById,
        type: "match_report",
        title: `Match Report ${data.decision === "approved" ? "Approved" : "Returned"}`,
        body: `Your official report for Match #${m.id} was ${data.decision}.${data.notes ? ` Note: ${data.notes}` : ""}`,
        linkUrl: "/official",
      });
    }

    await logAudit({
      actor: auth.user,
      action: `match.report_${data.decision}`,
      entityType: "match",
      entityId: m.id,
      summary: `${data.decision} official match report for Match #${m.id}`,
      ipAddress: ip,
    });

    return privateJson({ ok: true });
  }

  return privateJson({ error: "Unsupported action." }, { status: 400 });
}
