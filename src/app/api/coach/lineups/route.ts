import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  matches,
  lineups,
  lineupPlayers,
  lineupSubmissions,
  teamMemberships,
  players,
} from "@/db/schema";
import { eq, and, inArray } from "drizzle-orm";
import { getClientIp, privateJson, requireApiAuth } from "@/lib/auth";
import { createNotification, logAudit } from "@/lib/audit";
import { FORMATION_NAMES } from "@/lib/formations";

export const dynamic = "force-dynamic";

const slotSchema = z.object({
  playerId: z.number().int().positive(),
  slotType: z.enum(["starter", "substitute"]),
  positionLabel: z.string().trim().min(1).max(12),
  slotIndex: z.number().int().min(0).max(25),
  pitchX: z.number().min(4).max(96),
  pitchY: z.number().min(5).max(98),
  jerseyNumber: z.number().int().min(1).max(99),
  isCaptain: z.boolean().default(false),
  isGoalkeeper: z.boolean().default(false),
});

const lineupPayloadSchema = z.object({
  matchId: z.number().int().positive(),
  mode: z.enum(["draft", "submit"]),
  formation: z.string().refine((f) => FORMATION_NAMES.includes(f), "Unsupported formation"),
  captainPlayerId: z.number().int().positive().nullable().optional(),
  goalkeeperPlayerId: z.number().int().positive().nullable().optional(),
  coachNotes: z.string().trim().max(500).default(""),
  players: z.array(slotSchema).max(24),
  // Note: Even if a browser attempts to pass teamId, we strictly ignore/validate it against server assignment!
  teamId: z.number().int().positive().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["coach"],
    permission: "coach.lineups.write",
  });
  if ("error" in auth) return auth.error;

  const assignedIds = auth.user.coachTeamIds;
  if (assignedIds.length === 0) {
    return privateJson({ error: "No team assigned to this coach account." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = lineupPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson(
      { error: "Invalid lineup payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Reject explicit cross-team tampering attempt immediately
  if (data.teamId && !assignedIds.includes(data.teamId)) {
    return privateJson(
      { error: "Forbidden: You cannot modify another team's lineup." },
      { status: 403 }
    );
  }

  const [matchRow] = await db
    .select()
    .from(matches)
    .where(eq(matches.id, data.matchId))
    .limit(1);

  if (!matchRow) {
    return privateJson({ error: "Match not found." }, { status: 404 });
  }

  // Determine the coach's team in THIS match strictly from server-side assignment
  const coachTeamInMatch = assignedIds.find(
    (tid) => tid === matchRow.homeTeamId || tid === matchRow.awayTeamId
  );
  if (!coachTeamInMatch) {
    return privateJson(
      { error: "Forbidden: Your assigned team is not participating in this fixture." },
      { status: 403 }
    );
  }

  // Enforce lock after kickoff / live / full-time / approved-locked unless unlocked by admin
  const [existingLineup] = await db
    .select()
    .from(lineups)
    .where(and(eq(lineups.matchId, matchRow.id), eq(lineups.teamId, coachTeamInMatch)))
    .limit(1);

  if (existingLineup?.status === "locked") {
    return privateJson(
      { error: "Lineup is locked after kickoff. Only an authorised administrator can unlock it." },
      { status: 423 }
    );
  }

  if (existingLineup?.status === "approved") {
    return privateJson(
      { error: "Lineup is already officially approved. Contact a Competition Admin for changes." },
      { status: 409 }
    );
  }

  if (
    ["live", "half_time", "full_time", "cancelled"].includes(matchRow.status) ||
    matchRow.lineupLockedAt
  ) {
    return privateJson(
      { error: "Lineups are locked once a match has kicked off or concluded." },
      { status: 423 }
    );
  }

  // Prevent duplicate players inside the submitted list
  const playerIds = data.players.map((p) => p.playerId);
  if (new Set(playerIds).size !== playerIds.length) {
    return privateJson({ error: "A player cannot appear twice in the same lineup." }, { status: 400 });
  }

  // Verify EVERY selected player belongs actively to THIS coach's team and is eligible (not suspended)
  if (playerIds.length > 0) {
    const validSquad = await db
      .select({
        playerId: teamMemberships.playerId,
        jerseyNumber: teamMemberships.jerseyNumber,
        registrationStatus: players.registrationStatus,
        fullName: players.fullName,
      })
      .from(teamMemberships)
      .innerJoin(players, eq(teamMemberships.playerId, players.id))
      .where(
        and(
          eq(teamMemberships.teamId, coachTeamInMatch),
          eq(teamMemberships.isActive, true),
          inArray(teamMemberships.playerId, playerIds)
        )
      );

    if (validSquad.length !== playerIds.length) {
      return privateJson(
        { error: "Forbidden: One or more selected players do not belong to your active squad." },
        { status: 403 }
      );
    }

    const suspended = validSquad.find((p) => p.registrationStatus !== "approved");
    if (suspended && data.mode === "submit") {
      return privateJson(
        {
          error: `${suspended.fullName} is currently marked '${suspended.registrationStatus}' and cannot be submitted in an official matchday squad.`,
        },
        { status: 400 }
      );
    }
  }

  const starters = data.players.filter((p) => p.slotType === "starter");
  if (data.mode === "submit") {
    if (starters.length !== 11) {
      return privateJson(
        { error: `A starting XI must have exactly 11 players to submit (currently ${starters.length}).` },
        { status: 400 }
      );
    }
    const captainId =
      data.captainPlayerId ?? starters.find((s) => s.isCaptain)?.playerId ?? null;
    if (!captainId || !starters.some((s) => s.playerId === captainId)) {
      return privateJson(
        { error: "Please designate a team captain from your Starting XI before submitting." },
        { status: 400 }
      );
    }
    const gkId =
      data.goalkeeperPlayerId ?? starters.find((s) => s.isGoalkeeper)?.playerId ?? null;
    if (!gkId || !starters.some((s) => s.playerId === gkId)) {
      return privateJson(
        { error: "Please designate a starting goalkeeper before submitting." },
        { status: 400 }
      );
    }
  }

  const nextStatus = data.mode === "submit" ? "submitted" : "draft";
  const nextVersion = existingLineup ? existingLineup.version + 1 : 1;

  const saved = await db.transaction(async (tx) => {
    let lineupId: number;
    if (existingLineup) {
      await tx
        .update(lineups)
        .set({
          formation: data.formation,
          status: nextStatus,
          captainPlayerId: data.captainPlayerId ?? null,
          goalkeeperPlayerId: data.goalkeeperPlayerId ?? null,
          coachNotes: data.coachNotes,
          rejectionReason: data.mode === "submit" ? null : existingLineup.rejectionReason,
          version: nextVersion,
          ...(data.mode === "submit" ? { submittedAt: new Date() } : {}),
          updatedById: auth.user.id,
          updatedAt: new Date(),
        })
        .where(eq(lineups.id, existingLineup.id));
      lineupId = existingLineup.id;
      await tx.delete(lineupPlayers).where(eq(lineupPlayers.lineupId, lineupId));
    } else {
      const [ins] = await tx
        .insert(lineups)
        .values({
          matchId: matchRow.id,
          teamId: coachTeamInMatch,
          formation: data.formation,
          status: nextStatus,
          captainPlayerId: data.captainPlayerId ?? null,
          goalkeeperPlayerId: data.goalkeeperPlayerId ?? null,
          coachNotes: data.coachNotes,
          version: 1,
          ...(data.mode === "submit" ? { submittedAt: new Date() } : {}),
          updatedById: auth.user.id,
        })
        .returning();
      lineupId = ins.id;
    }

    if (data.players.length > 0) {
      await tx.insert(lineupPlayers).values(
        data.players.map((p) => ({
          lineupId,
          playerId: p.playerId,
          slotType: p.slotType,
          positionLabel: p.positionLabel,
          slotIndex: p.slotIndex,
          pitchX: Math.round(p.pitchX * 10) / 10,
          pitchY: Math.round(p.pitchY * 10) / 10,
          jerseyNumber: p.jerseyNumber,
          isCaptain: p.playerId === data.captainPlayerId || p.isCaptain,
          isGoalkeeper: p.playerId === data.goalkeeperPlayerId || p.isGoalkeeper,
        }))
      );
    }

    if (data.mode === "submit") {
      await tx.insert(lineupSubmissions).values({
        lineupId,
        version: nextVersion,
        submittedById: auth.user.id,
        formation: data.formation,
        snapshotJson: {
          formation: data.formation,
          captainPlayerId: data.captainPlayerId ?? null,
          goalkeeperPlayerId: data.goalkeeperPlayerId ?? null,
          players: data.players,
        },
        notes: data.coachNotes,
      });
    }

    return { lineupId, status: nextStatus, version: nextVersion };
  });

  if (data.mode === "submit") {
    await createNotification({
      targetRole: "super_admin",
      type: "lineup_decision",
      title: `Lineup Submitted — Match #${matchRow.id}`,
      body: `Team #${coachTeamInMatch} submitted a ${data.formation} lineup (v${saved.version}) awaiting administrator review.`,
      linkUrl: "/admin",
    });
    await createNotification({
      targetRole: "competition_admin",
      type: "lineup_decision",
      title: `Lineup Submitted — Match #${matchRow.id}`,
      body: `Team #${coachTeamInMatch} submitted a ${data.formation} lineup (v${saved.version}) awaiting administrator review.`,
      linkUrl: "/admin",
    });
  }

  await logAudit({
    actor: auth.user,
    action: data.mode === "submit" ? "lineup.submitted" : "lineup.draft_saved",
    entityType: "lineup",
    entityId: saved.lineupId,
    summary: `Coach ${data.mode === "submit" ? "submitted" : "saved draft"} ${data.formation} lineup for Match #${matchRow.id} (Team #${coachTeamInMatch}, v${saved.version})`,
    ipAddress: getClientIp(req),
  });

  // Notice: Coaches can NEVER set status = 'approved' — server always forces 'draft' or 'submitted'!
  return privateJson({ ok: true, ...saved });
}
