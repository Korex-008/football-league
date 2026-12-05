import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { seasons, competitions, venues, matchdays, competitionTeams } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getClientIp, privateJson, requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { recalculateCompetition } from "@/lib/recalculate";
import { slugify } from "@/lib/utils";

export const dynamic = "force-dynamic";

const payloadSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("season"),
    name: z.string().trim().min(2).max(100),
    startDate: z.string().trim().min(4).max(20),
    endDate: z.string().trim().min(4).max(20),
    status: z.enum(["upcoming", "active", "archived"]).default("upcoming"),
    summary: z.string().trim().max(1000).default(""),
  }),
  z.object({
    kind: z.literal("competition"),
    seasonId: z.number().int().positive(),
    name: z.string().trim().min(2).max(120),
    shortName: z.string().trim().min(2).max(12),
    format: z.enum(["league", "group_knockout", "knockout"]).default("league"),
    pointsWin: z.number().int().min(1).max(10).default(3),
    pointsDraw: z.number().int().min(0).max(5).default(1),
    pointsLoss: z.number().int().min(0).max(3).default(0),
    qualificationSpots: z.number().int().min(0).max(16).default(4),
    relegationSpots: z.number().int().min(0).max(16).default(2),
    lineupDeadlineMinutes: z.number().int().min(5).max(360).default(45),
    allowMultiTeamRegistration: z.boolean().default(false),
    tieBreakRules: z
      .array(z.enum(["points", "goal_difference", "goals_for", "head_to_head", "wins", "fair_play"]))
      .min(1)
      .default(["points", "goal_difference", "goals_for", "head_to_head", "wins", "fair_play"]),
    teamIds: z.array(z.number().int().positive()).optional(),
  }),
  z.object({
    kind: z.literal("update_competition_rules"),
    competitionId: z.number().int().positive(),
    pointsWin: z.number().int().min(1).max(10),
    pointsDraw: z.number().int().min(0).max(5),
    pointsLoss: z.number().int().min(0).max(3),
    qualificationSpots: z.number().int().min(0).max(16),
    relegationSpots: z.number().int().min(0).max(16),
    lineupDeadlineMinutes: z.number().int().min(5).max(360),
    allowMultiTeamRegistration: z.boolean(),
    tieBreakRules: z
      .array(z.enum(["points", "goal_difference", "goals_for", "head_to_head", "wins", "fair_play"]))
      .min(1),
  }),
  z.object({
    kind: z.literal("venue"),
    name: z.string().trim().min(2).max(120),
    code: z.string().trim().min(2).max(20).transform((v) => v.toUpperCase()),
    address: z.string().trim().max(200).default(""),
    surface: z.string().trim().max(80).default("Natural Turf"),
    capacity: z.number().int().min(0).max(200000).optional().nullable(),
  }),
  z.object({
    kind: z.literal("matchday"),
    competitionId: z.number().int().positive(),
    number: z.number().int().min(1).max(100),
    name: z.string().trim().min(2).max(80),
    stage: z.enum(["regular", "group", "quarter_final", "semi_final", "final"]).default("regular"),
  }),
  z.object({
    kind: z.literal("recalculate"),
    competitionId: z.number().int().positive(),
  }),
  z.object({
    kind: z.literal("archive_season"),
    seasonId: z.number().int().positive(),
    championTeamId: z.number().int().positive().optional().nullable(),
    status: z.enum(["upcoming", "active", "archived"]),
  }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["super_admin", "competition_admin"],
    permission: "competitions.manage",
  });
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson({ error: "Invalid competition request.", details: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;
  const ip = getClientIp(req);

  if (data.kind === "season") {
    const slug = `${slugify(data.name)}-${Date.now().toString().slice(-4)}`;
    const [created] = await db
      .insert(seasons)
      .values({
        name: data.name,
        slug,
        startDate: data.startDate,
        endDate: data.endDate,
        status: data.status,
        summary: data.summary,
      })
      .returning();
    await logAudit({
      actor: auth.user,
      action: "season.created",
      entityType: "season",
      entityId: created.id,
      summary: `Created season ${created.name}`,
      ipAddress: ip,
    });
    return privateJson({ ok: true, season: created }, { status: 201 });
  }

  if (data.kind === "archive_season") {
    await db
      .update(seasons)
      .set({
        status: data.status,
        championTeamId: data.championTeamId ?? null,
        updatedAt: new Date(),
      })
      .where(eq(seasons.id, data.seasonId));
    await logAudit({
      actor: auth.user,
      action: "season.status_updated",
      entityType: "season",
      entityId: data.seasonId,
      summary: `Updated season #${data.seasonId} status to ${data.status}`,
      ipAddress: ip,
    });
    return privateJson({ ok: true });
  }

  if (data.kind === "competition") {
    const slug = `${slugify(data.name)}-${Date.now().toString().slice(-4)}`;
    const [created] = await db
      .insert(competitions)
      .values({
        seasonId: data.seasonId,
        name: data.name,
        shortName: data.shortName.toUpperCase(),
        slug,
        format: data.format,
        pointsWin: data.pointsWin,
        pointsDraw: data.pointsDraw,
        pointsLoss: data.pointsLoss,
        qualificationSpots: data.qualificationSpots,
        relegationSpots: data.relegationSpots,
        lineupDeadlineMinutes: data.lineupDeadlineMinutes,
        allowMultiTeamRegistration: data.allowMultiTeamRegistration,
        tieBreakRulesJson: data.tieBreakRules,
      })
      .returning();

    if (data.teamIds && data.teamIds.length > 0) {
      await db
        .insert(competitionTeams)
        .values(data.teamIds.map((teamId, i) => ({ competitionId: created.id, teamId, seed: i + 1 })))
        .onConflictDoNothing();
      await recalculateCompetition(created.id);
    }

    await logAudit({
      actor: auth.user,
      action: "competition.created",
      entityType: "competition",
      entityId: created.id,
      summary: `Created competition ${created.name} (${created.format})`,
      ipAddress: ip,
    });
    return privateJson({ ok: true, competition: created }, { status: 201 });
  }

  if (data.kind === "update_competition_rules") {
    await db
      .update(competitions)
      .set({
        pointsWin: data.pointsWin,
        pointsDraw: data.pointsDraw,
        pointsLoss: data.pointsLoss,
        qualificationSpots: data.qualificationSpots,
        relegationSpots: data.relegationSpots,
        lineupDeadlineMinutes: data.lineupDeadlineMinutes,
        allowMultiTeamRegistration: data.allowMultiTeamRegistration,
        tieBreakRulesJson: data.tieBreakRules,
        updatedAt: new Date(),
      })
      .where(eq(competitions.id, data.competitionId));

    await recalculateCompetition(data.competitionId);

    await logAudit({
      actor: auth.user,
      action: "competition.rules_updated",
      entityType: "competition",
      entityId: data.competitionId,
      summary: `Updated tie-break & scoring rules for competition #${data.competitionId} and recalculated standings`,
      ipAddress: ip,
    });
    return privateJson({ ok: true });
  }

  if (data.kind === "venue") {
    const [created] = await db
      .insert(venues)
      .values({
        name: data.name,
        code: data.code,
        address: data.address,
        surface: data.surface,
        capacity: data.capacity ?? null,
      })
      .returning();
    await logAudit({
      actor: auth.user,
      action: "venue.created",
      entityType: "venue",
      entityId: created.id,
      summary: `Created venue ${created.name} (${created.code})`,
      ipAddress: ip,
    });
    return privateJson({ ok: true, venue: created }, { status: 201 });
  }

  if (data.kind === "matchday") {
    const [created] = await db
      .insert(matchdays)
      .values({
        competitionId: data.competitionId,
        number: data.number,
        name: data.name,
        stage: data.stage,
      })
      .returning();
    return privateJson({ ok: true, matchday: created }, { status: 201 });
  }

  if (data.kind === "recalculate") {
    await recalculateCompetition(data.competitionId);
    await logAudit({
      actor: auth.user,
      action: "standings.recalculated",
      entityType: "competition",
      entityId: data.competitionId,
      summary: `Manually recalculated standings and player statistics for competition #${data.competitionId}`,
      ipAddress: ip,
    });
    return privateJson({ ok: true });
  }

  return privateJson({ error: "Unsupported kind." }, { status: 400 });
}
