import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  lineups,
  lineupApprovals,
  playerRegistrationRequests,
  playerTransferRequests,
  players,
  playerIdentifiers,
  teamMemberships,
  competitions,
} from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getClientIp, privateJson, requireApiAuth } from "@/lib/auth";
import { createNotification, logAudit } from "@/lib/audit";
import {
  buildNameDobDedupeKey,
  findDuplicatePlayer,
  generateNextPlayerPublicId,
  hashStudentId,
  normalizeText,
} from "@/lib/player-id";

export const dynamic = "force-dynamic";

const schema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("lineup"),
    lineupId: z.number().int().positive(),
    decision: z.enum(["approved", "rejected", "locked", "unlocked"]),
    reason: z.string().trim().max(500).default(""),
  }),
  z.object({
    kind: z.literal("registration"),
    requestId: z.number().int().positive(),
    decision: z.enum(["approved", "rejected"]),
    reviewNotes: z.string().trim().max(500).default(""),
  }),
  z.object({
    kind: z.literal("transfer"),
    requestId: z.number().int().positive(),
    decision: z.enum(["approved", "rejected"]),
    reviewNotes: z.string().trim().max(500).default(""),
  }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["super_admin", "competition_admin"],
  });
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return privateJson({ error: "Invalid approval request.", details: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;
  const ip = getClientIp(req);

  if (data.kind === "lineup") {
    const [lu] = await db.select().from(lineups).where(eq(lineups.id, data.lineupId)).limit(1);
    if (!lu) return privateJson({ error: "Lineup not found." }, { status: 404 });

    if (data.decision === "rejected" && data.reason.trim().length < 3) {
      return privateJson({ error: "Please provide a clear rejection reason for the coach." }, { status: 400 });
    }

    const nextStatus = data.decision === "unlocked" ? "draft" : data.decision;

    await db.transaction(async (tx) => {
      await tx
        .update(lineups)
        .set({
          status: nextStatus,
          rejectionReason: data.decision === "rejected" ? data.reason : null,
          ...(data.decision === "approved"
            ? { approvedAt: new Date(), publishedAt: new Date() }
            : {}),
          updatedById: auth.user.id,
          updatedAt: new Date(),
        })
        .where(eq(lineups.id, lu.id));

      await tx.insert(lineupApprovals).values({
        lineupId: lu.id,
        decision: data.decision,
        reviewedById: auth.user.id,
        reason: data.reason,
      });
    });

    await createNotification({
      targetTeamId: lu.teamId,
      type: "lineup_decision",
      title: `Lineup ${data.decision.toUpperCase()} — Match #${lu.matchId}`,
      body:
        data.decision === "approved"
          ? `Your submitted ${lu.formation} lineup has been approved and cleared for publication.`
          : data.decision === "rejected"
          ? `Your lineup was rejected: ${data.reason}. Please correct and resubmit.`
          : `Your lineup status changed to ${nextStatus}. ${data.reason}`,
      linkUrl: "/coach",
    });

    await logAudit({
      actor: auth.user,
      action: `lineup.${data.decision}`,
      entityType: "lineup",
      entityId: lu.id,
      summary: `Lineup #${lu.id} (Match #${lu.matchId}, Team #${lu.teamId}) marked ${data.decision}${data.reason ? `: ${data.reason}` : ""}`,
      ipAddress: ip,
    });

    return privateJson({ ok: true, status: nextStatus });
  }

  if (data.kind === "registration") {
    const [reqRow] = await db
      .select()
      .from(playerRegistrationRequests)
      .where(eq(playerRegistrationRequests.id, data.requestId))
      .limit(1);
    if (!reqRow) return privateJson({ error: "Registration request not found." }, { status: 404 });
    if (reqRow.status !== "pending") {
      return privateJson({ error: "This registration request has already been processed." }, { status: 409 });
    }

    if (data.decision === "rejected") {
      await db
        .update(playerRegistrationRequests)
        .set({
          status: "rejected",
          reviewedById: auth.user.id,
          reviewNotes: data.reviewNotes || "Declined by competition administrator.",
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(playerRegistrationRequests.id, reqRow.id));

      await createNotification({
        targetTeamId: reqRow.teamId,
        type: "registration_decision",
        title: "Player Registration Rejected",
        body: `Registration request for ${reqRow.firstName} ${reqRow.lastName} was rejected. ${data.reviewNotes}`,
        linkUrl: "/coach",
      });

      await logAudit({
        actor: auth.user,
        action: "registration.rejected",
        entityType: "player_registration_request",
        entityId: reqRow.id,
        summary: `Rejected registration request for ${reqRow.firstName} ${reqRow.lastName}`,
        ipAddress: ip,
      });
      return privateJson({ ok: true });
    }

    // Approve new registration with duplicate & multi-team guard
    if (reqRow.requestType === "new_registration") {
      const dup = await findDuplicatePlayer({
        studentIdNumber: reqRow.studentIdNumber,
        firstName: reqRow.firstName,
        lastName: reqRow.lastName,
        dateOfBirth: reqRow.dateOfBirth,
      });
      if (dup.duplicate) {
        return privateJson(
          { error: `Cannot approve duplicate player: ${dup.reason}` },
          { status: 409 }
        );
      }

      const publicId = await generateNextPlayerPublicId("UFL");
      const firstName = normalizeText(reqRow.firstName);
      const lastName = normalizeText(reqRow.lastName);

      const createdPlayer = await db.transaction(async (tx) => {
        const [p] = await tx
          .insert(players)
          .values({
            publicId,
            firstName,
            lastName,
            fullName: `${firstName} ${lastName}`,
            dateOfBirth: reqRow.dateOfBirth,
            studentIdNumber: reqRow.studentIdNumber,
            preferredFoot: reqRow.preferredFoot || "Right",
            heightCm: reqRow.heightCm,
            primaryPosition: reqRow.primaryPosition,
            photoUrl: reqRow.photoUrl,
            registrationStatus: "approved",
            eligibilityNotes: data.reviewNotes || reqRow.notes,
          })
          .returning();

        const idRows: Array<typeof playerIdentifiers.$inferInsert> = [
          { playerId: p.id, idType: "digital_id", idValue: publicId, issuedById: auth.user.id },
        ];
        if (reqRow.studentIdNumber && reqRow.studentIdNumber.trim()) {
          idRows.push({
            playerId: p.id,
            idType: "matric_hash",
            idValue: `matric:${hashStudentId(reqRow.studentIdNumber)}`,
            issuedById: auth.user.id,
          });
        }
        const dedupe = buildNameDobDedupeKey(firstName, lastName, reqRow.dateOfBirth);
        if (dedupe) {
          idRows.push({
            playerId: p.id,
            idType: "dedupe_key",
            idValue: `person:${dedupe}`,
            issuedById: auth.user.id,
          });
        }
        await tx.insert(playerIdentifiers).values(idRows);

        await tx.insert(teamMemberships).values({
          playerId: p.id,
          teamId: reqRow.teamId,
          seasonId: reqRow.seasonId,
          competitionId: reqRow.competitionId,
          jerseyNumber: reqRow.jerseyNumber,
          squadRole: "Squad Player",
          isActive: true,
          status: "active",
        });

        await tx
          .update(playerRegistrationRequests)
          .set({
            status: "approved",
            reviewedById: auth.user.id,
            reviewNotes: data.reviewNotes || "Approved & issued permanent Digital Player ID.",
            reviewedAt: new Date(),
            createdPlayerId: p.id,
            updatedAt: new Date(),
          })
          .where(eq(playerRegistrationRequests.id, reqRow.id));

        return p;
      });

      await createNotification({
        targetTeamId: reqRow.teamId,
        type: "registration_decision",
        title: "Player Registration Approved",
        body: `${createdPlayer.fullName} is now officially registered with Digital ID ${createdPlayer.publicId}.`,
        linkUrl: `/players/${createdPlayer.publicId}`,
      });

      await logAudit({
        actor: auth.user,
        action: "registration.approved",
        entityType: "player",
        entityId: createdPlayer.id,
        summary: `Approved registration request #${reqRow.id} → ${createdPlayer.fullName} (${createdPlayer.publicId})`,
        ipAddress: ip,
      });

      return privateJson({ ok: true, player: createdPlayer });
    } else if (reqRow.existingPlayerId) {
      // Record correction approval
      await db.transaction(async (tx) => {
        await tx
          .update(players)
          .set({
            firstName: normalizeText(reqRow.firstName),
            lastName: normalizeText(reqRow.lastName),
            fullName: `${normalizeText(reqRow.firstName)} ${normalizeText(reqRow.lastName)}`,
            primaryPosition: reqRow.primaryPosition,
            heightCm: reqRow.heightCm,
            preferredFoot: reqRow.preferredFoot,
            ...(reqRow.photoUrl ? { photoUrl: reqRow.photoUrl } : {}),
            updatedAt: new Date(),
          })
          .where(eq(players.id, reqRow.existingPlayerId!));

        await tx
          .update(playerRegistrationRequests)
          .set({
            status: "approved",
            reviewedById: auth.user.id,
            reviewNotes: data.reviewNotes || "Correction applied.",
            reviewedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(playerRegistrationRequests.id, reqRow.id));
      });

      return privateJson({ ok: true });
    }
  }

  if (data.kind === "transfer") {
    const [tReq] = await db
      .select()
      .from(playerTransferRequests)
      .where(eq(playerTransferRequests.id, data.requestId))
      .limit(1);
    if (!tReq) return privateJson({ error: "Transfer request not found." }, { status: 404 });
    if (tReq.status !== "pending") {
      return privateJson({ error: "Transfer request already processed." }, { status: 409 });
    }

    if (data.decision === "rejected") {
      await db
        .update(playerTransferRequests)
        .set({
          status: "rejected",
          reviewedById: auth.user.id,
          reviewNotes: data.reviewNotes || "Transfer declined.",
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(playerTransferRequests.id, tReq.id));

      await createNotification({
        targetTeamId: tReq.toTeamId,
        type: "transfer",
        title: "Transfer Request Rejected",
        body: `Transfer request #${tReq.id} was rejected. ${data.reviewNotes}`,
        linkUrl: "/manager",
      });
      return privateJson({ ok: true });
    }

    // Check multi-team rule on target competition
    if (tReq.competitionId) {
      const [comp] = await db
        .select()
        .from(competitions)
        .where(eq(competitions.id, tReq.competitionId))
        .limit(1);
      if (comp && !comp.allowMultiTeamRegistration) {
        // Close previous active membership automatically so player is NEVER active on two teams simultaneously
      }
    }

    await db.transaction(async (tx) => {
      await tx
        .update(teamMemberships)
        .set({ isActive: false, status: "transferred", leftAt: new Date() })
        .where(and(eq(teamMemberships.playerId, tReq.playerId), eq(teamMemberships.isActive, true)));

      await tx.insert(teamMemberships).values({
        playerId: tReq.playerId,
        teamId: tReq.toTeamId,
        seasonId: tReq.seasonId,
        competitionId: tReq.competitionId,
        jerseyNumber: tReq.requestedJerseyNumber ?? 99,
        squadRole: "Squad Player",
        isActive: true,
        status: "active",
      });

      await tx
        .update(playerTransferRequests)
        .set({
          status: "approved",
          reviewedById: auth.user.id,
          reviewNotes: data.reviewNotes || "Transfer approved; historical membership preserved.",
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(playerTransferRequests.id, tReq.id));
    });

    await Promise.all([
      createNotification({
        targetTeamId: tReq.fromTeamId,
        type: "transfer",
        title: "Player Transfer Completed",
        body: `Transfer request #${tReq.id} has been approved by competition administrators.`,
        linkUrl: "/coach",
      }),
      createNotification({
        targetTeamId: tReq.toTeamId,
        type: "transfer",
        title: "Player Transfer Approved",
        body: `Incoming player transfer #${tReq.id} is approved and active in your squad.`,
        linkUrl: "/coach",
      }),
    ]);

    await logAudit({
      actor: auth.user,
      action: "transfer.approved",
      entityType: "player_transfer_request",
      entityId: tReq.id,
      summary: `Approved transfer of player #${tReq.playerId} from team #${tReq.fromTeamId} to team #${tReq.toTeamId}`,
      ipAddress: ip,
    });

    return privateJson({ ok: true });
  }

  return privateJson({ error: "Unsupported request." }, { status: 400 });
}
