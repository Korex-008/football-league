import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  playerRegistrationRequests,
  playerTransferRequests,
  teamMemberships,
  players,
} from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getClientIp, privateJson, requireApiAuth } from "@/lib/auth";
import { createNotification, logAudit } from "@/lib/audit";
import { findDuplicatePlayer, hashStudentId, normalizeText } from "@/lib/player-id";
import { getActiveSeasonAndCompetition } from "@/lib/public-queries";
import { isSafeHttpOrLocalUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

const regSchema = z.object({
  kind: z.literal("registration"),
  requestType: z.enum(["new_registration", "correction"]).default("new_registration"),
  existingPlayerId: z.number().int().positive().optional().nullable(),
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  dateOfBirth: z.string().trim().max(20).optional().nullable(),
  studentIdNumber: z.string().trim().max(60).optional().nullable(),
  primaryPosition: z.enum(["GK", "DEF", "MID", "FWD"]).default("MID"),
  jerseyNumber: z.number().int().min(1).max(99),
  heightCm: z.number().int().min(120).max(230).optional().nullable(),
  preferredFoot: z.enum(["Right", "Left", "Both"]).default("Right"),
  photoUrl: z.string().trim().max(500).optional().nullable(),
  notes: z.string().trim().max(500).default(""),
});

const transferSchema = z.object({
  kind: z.literal("transfer"),
  playerPublicId: z.string().trim().min(4).max(40),
  requestedJerseyNumber: z.number().int().min(1).max(99).optional().nullable(),
  reason: z.string().trim().min(3).max(500),
});

const unionSchema = z.discriminatedUnion("kind", [regSchema, transferSchema]);

/**
 * Shared request endpoint for Coaches & Team Managers.
 * Team ID is ALWAYS derived server-side from the authenticated session's assignment — never trusted from client input.
 */
export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["coach", "team_manager"],
  });
  if ("error" in auth) return auth.error;

  const assignedTeamId = auth.user.coachTeamIds[0] ?? auth.user.managerTeamIds[0];
  if (!assignedTeamId) {
    return privateJson({ error: "No team assigned to your account." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = unionSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson({ error: "Invalid request fields.", details: parsed.error.flatten() }, { status: 400 });
  }

  const ctx = await getActiveSeasonAndCompetition();
  if (!ctx.activeSeason) {
    return privateJson({ error: "No active season is configured." }, { status: 400 });
  }

  const data = parsed.data;
  const ip = getClientIp(req);

  if (data.kind === "registration") {
    if (!isSafeHttpOrLocalUrl(data.photoUrl)) {
      return privateJson({ error: "Invalid photo URL." }, { status: 400 });
    }

    const firstName = normalizeText(data.firstName);
    const lastName = normalizeText(data.lastName);

    if (data.requestType === "new_registration") {
      const dup = await findDuplicatePlayer({
        studentIdNumber: data.studentIdNumber,
        firstName,
        lastName,
        dateOfBirth: data.dateOfBirth,
      });
      if (dup.duplicate) {
        return privateJson({ error: dup.reason }, { status: 409 });
      }
    } else if (data.existingPlayerId) {
      // Ensure the correction target actually belongs to this team!
      const [member] = await db
        .select()
        .from(teamMemberships)
        .where(
          and(
            eq(teamMemberships.playerId, data.existingPlayerId),
            eq(teamMemberships.teamId, assignedTeamId),
            eq(teamMemberships.isActive, true)
          )
        )
        .limit(1);
      if (!member) {
        return privateJson(
          { error: "Forbidden: You can only request corrections for players in your own squad." },
          { status: 403 }
        );
      }
    }

    const [created] = await db
      .insert(playerRegistrationRequests)
      .values({
        teamId: assignedTeamId,
        seasonId: ctx.activeSeason.id,
        competitionId: ctx.primaryCompetition?.id ?? null,
        requestedById: auth.user.id,
        requestType: data.requestType,
        existingPlayerId: data.existingPlayerId ?? null,
        firstName,
        lastName,
        dateOfBirth: data.dateOfBirth || null,
        studentIdNumber: data.studentIdNumber || null,
        studentIdHash: data.studentIdNumber ? hashStudentId(data.studentIdNumber) : null,
        primaryPosition: data.primaryPosition,
        jerseyNumber: data.jerseyNumber,
        heightCm: data.heightCm ?? null,
        preferredFoot: data.preferredFoot,
        photoUrl: data.photoUrl || null,
        notes: data.notes,
        status: "pending",
      })
      .returning();

    await createNotification({
      targetRole: "super_admin",
      type: "registration_decision",
      title: "New Player Registration Request",
      body: `${firstName} ${lastName} (#${data.jerseyNumber} ${data.primaryPosition}) requested by Team #${assignedTeamId}.`,
      linkUrl: "/admin",
    });

    await logAudit({
      actor: auth.user,
      action: "registration.requested",
      entityType: "player_registration_request",
      entityId: created.id,
      summary: `Submitted ${data.requestType} request for ${firstName} ${lastName} (Team #${assignedTeamId})`,
      ipAddress: ip,
    });

    return privateJson({ ok: true, request: created }, { status: 201 });
  }

  if (data.kind === "transfer") {
    const [player] = await db
      .select()
      .from(players)
      .where(eq(players.publicId, data.playerPublicId.trim().toUpperCase()))
      .limit(1);
    if (!player) {
      return privateJson({ error: `No registered player found with Digital ID '${data.playerPublicId}'.` }, { status: 404 });
    }

    const [currentMem] = await db
      .select()
      .from(teamMemberships)
      .where(and(eq(teamMemberships.playerId, player.id), eq(teamMemberships.isActive, true)))
      .limit(1);

    if (!currentMem) {
      return privateJson({ error: "This player has no active team membership to transfer from." }, { status: 400 });
    }

    if (currentMem.teamId === assignedTeamId) {
      return privateJson({ error: "This player is already registered in your squad." }, { status: 400 });
    }

    const [created] = await db
      .insert(playerTransferRequests)
      .values({
        playerId: player.id,
        fromTeamId: currentMem.teamId,
        toTeamId: assignedTeamId,
        seasonId: ctx.activeSeason.id,
        competitionId: ctx.primaryCompetition?.id ?? null,
        requestedById: auth.user.id,
        requestedJerseyNumber: data.requestedJerseyNumber ?? null,
        reason: data.reason,
        status: "pending",
      })
      .returning();

    await createNotification({
      targetRole: "super_admin",
      type: "transfer",
      title: "New Player Transfer Request",
      body: `Team #${assignedTeamId} requested transfer of ${player.fullName} (${player.publicId}) from Team #${currentMem.teamId}.`,
      linkUrl: "/admin",
    });

    await logAudit({
      actor: auth.user,
      action: "transfer.requested",
      entityType: "player_transfer_request",
      entityId: created.id,
      summary: `Requested transfer of ${player.publicId} from Team #${currentMem.teamId} to Team #${assignedTeamId}`,
      ipAddress: ip,
    });

    return privateJson({ ok: true, request: created }, { status: 201 });
  }

  return privateJson({ error: "Unsupported kind." }, { status: 400 });
}
