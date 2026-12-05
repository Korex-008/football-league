import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  players,
  playerIdentifiers,
  teamMemberships,
  competitions,
} from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getClientIp, privateJson, requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import {
  buildNameDobDedupeKey,
  findDuplicatePlayer,
  generateNextPlayerPublicId,
  hashStudentId,
  normalizeText,
} from "@/lib/player-id";
import { isSafeHttpOrLocalUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

const createPlayerSchema = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  dateOfBirth: z.string().trim().max(20).optional().nullable(),
  studentIdNumber: z.string().trim().max(60).optional().nullable(),
  email: z.string().trim().max(160).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  nationality: z.string().trim().max(60).optional().nullable(),
  preferredFoot: z.enum(["Right", "Left", "Both"]).default("Right"),
  heightCm: z.number().int().min(120).max(230).optional().nullable(),
  primaryPosition: z.enum(["GK", "DEF", "MID", "FWD"]).default("MID"),
  secondaryPosition: z.string().trim().max(20).optional().nullable(),
  photoUrl: z.string().trim().max(500).optional().nullable(),
  teamId: z.number().int().positive(),
  seasonId: z.number().int().positive(),
  competitionId: z.number().int().positive().optional().nullable(),
  jerseyNumber: z.number().int().min(1).max(99),
  squadRole: z.string().trim().max(60).default("Squad Player"),
  eligibilityNotes: z.string().trim().max(500).optional().nullable(),
  isSample: z.boolean().default(false),
});

const patchPlayerSchema = z.object({
  id: z.number().int().positive(),
  registrationStatus: z.enum(["pending", "approved", "suspended", "archived"]).optional(),
  primaryPosition: z.enum(["GK", "DEF", "MID", "FWD"]).optional(),
  photoUrl: z.string().trim().max(500).optional().nullable(),
  eligibilityNotes: z.string().trim().max(500).optional().nullable(),
  transferToTeamId: z.number().int().positive().optional().nullable(),
  seasonId: z.number().int().positive().optional().nullable(),
  jerseyNumber: z.number().int().min(1).max(99).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["super_admin", "competition_admin"],
    permission: "players.manage",
  });
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = createPlayerSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson({ error: "Invalid player data.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  if (!isSafeHttpOrLocalUrl(parsed.data.photoUrl)) {
    return privateJson({ error: "Invalid photo URL." }, { status: 400 });
  }

  const firstName = normalizeText(parsed.data.firstName);
  const lastName = normalizeText(parsed.data.lastName);

  // Strict duplicate prevention
  const dup = await findDuplicatePlayer({
    studentIdNumber: parsed.data.studentIdNumber,
    firstName,
    lastName,
    dateOfBirth: parsed.data.dateOfBirth,
  });
  if (dup.duplicate) {
    return privateJson({ error: dup.reason, existingPublicId: dup.publicId }, { status: 409 });
  }

  // Enforce jersey uniqueness within team active squad
  const [jerseyClash] = await db
    .select()
    .from(teamMemberships)
    .where(
      and(
        eq(teamMemberships.teamId, parsed.data.teamId),
        eq(teamMemberships.seasonId, parsed.data.seasonId),
        eq(teamMemberships.jerseyNumber, parsed.data.jerseyNumber),
        eq(teamMemberships.isActive, true)
      )
    )
    .limit(1);

  if (jerseyClash) {
    return privateJson(
      { error: `Jersey #${parsed.data.jerseyNumber} is already assigned to an active player in this squad.` },
      { status: 409 }
    );
  }

  // Optional max squad size validation
  if (parsed.data.competitionId) {
    const [comp] = await db
      .select()
      .from(competitions)
      .where(eq(competitions.id, parsed.data.competitionId))
      .limit(1);
    if (comp) {
      const currentSquad = await db
        .select({ id: teamMemberships.id })
        .from(teamMemberships)
        .where(and(eq(teamMemberships.teamId, parsed.data.teamId), eq(teamMemberships.isActive, true)));
      if (currentSquad.length >= comp.maxSquadSize) {
        return privateJson(
          { error: `Squad has reached the maximum allowed size (${comp.maxSquadSize}).` },
          { status: 400 }
        );
      }
    }
  }

  const publicId = await generateNextPlayerPublicId("UFL");
  const fullName = `${firstName} ${lastName}`;

  const created = await db.transaction(async (tx) => {
    const [p] = await tx
      .insert(players)
      .values({
        publicId,
        firstName,
        lastName,
        fullName,
        dateOfBirth: parsed.data.dateOfBirth || null,
        studentIdNumber: parsed.data.studentIdNumber || null,
        email: parsed.data.email || null,
        phone: parsed.data.phone || null,
        nationality: parsed.data.nationality || null,
        preferredFoot: parsed.data.preferredFoot,
        heightCm: parsed.data.heightCm ?? null,
        primaryPosition: parsed.data.primaryPosition,
        secondaryPosition: parsed.data.secondaryPosition || null,
        photoUrl: parsed.data.photoUrl || null,
        registrationStatus: "approved",
        eligibilityNotes: parsed.data.eligibilityNotes || null,
        isSample: parsed.data.isSample,
      })
      .returning();

    const idRows: Array<typeof playerIdentifiers.$inferInsert> = [
      { playerId: p.id, idType: "digital_id", idValue: publicId, issuedById: auth.user.id },
    ];
    if (parsed.data.studentIdNumber && parsed.data.studentIdNumber.trim()) {
      idRows.push({
        playerId: p.id,
        idType: "matric_hash",
        idValue: `matric:${hashStudentId(parsed.data.studentIdNumber)}`,
        issuedById: auth.user.id,
      });
    }
    const dedupe = buildNameDobDedupeKey(firstName, lastName, parsed.data.dateOfBirth);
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
      teamId: parsed.data.teamId,
      seasonId: parsed.data.seasonId,
      competitionId: parsed.data.competitionId ?? null,
      jerseyNumber: parsed.data.jerseyNumber,
      squadRole: parsed.data.squadRole,
      isActive: true,
      status: "active",
    });

    return p;
  });

  await logAudit({
    actor: auth.user,
    action: "player.registered",
    entityType: "player",
    entityId: created.id,
    summary: `Registered player ${created.fullName} (${created.publicId}) to team #${parsed.data.teamId}`,
    ipAddress: getClientIp(req),
  });

  return privateJson({ ok: true, player: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["super_admin", "competition_admin"],
    permission: "players.manage",
  });
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = patchPlayerSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson({ error: "Invalid player update payload." }, { status: 400 });
  }

  const [existing] = await db.select().from(players).where(eq(players.id, parsed.data.id)).limit(1);
  if (!existing) return privateJson({ error: "Player not found." }, { status: 404 });

  if (!isSafeHttpOrLocalUrl(parsed.data.photoUrl)) {
    return privateJson({ error: "Invalid photo URL." }, { status: 400 });
  }

  await db.transaction(async (tx) => {
    await tx
      .update(players)
      .set({
        ...(parsed.data.registrationStatus ? { registrationStatus: parsed.data.registrationStatus } : {}),
        ...(parsed.data.primaryPosition ? { primaryPosition: parsed.data.primaryPosition } : {}),
        ...(parsed.data.photoUrl !== undefined ? { photoUrl: parsed.data.photoUrl || null } : {}),
        ...(parsed.data.eligibilityNotes !== undefined
          ? { eligibilityNotes: parsed.data.eligibilityNotes }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(players.id, existing.id));

    if (parsed.data.registrationStatus === "suspended") {
      await tx
        .update(teamMemberships)
        .set({ status: "suspended" })
        .where(and(eq(teamMemberships.playerId, existing.id), eq(teamMemberships.isActive, true)));
    } else if (parsed.data.registrationStatus === "approved") {
      await tx
        .update(teamMemberships)
        .set({ status: "active" })
        .where(and(eq(teamMemberships.playerId, existing.id), eq(teamMemberships.isActive, true)));
    }

    // Direct admin transfer — preserves prior team membership history!
    if (parsed.data.transferToTeamId && parsed.data.seasonId) {
      await tx
        .update(teamMemberships)
        .set({ isActive: false, status: "transferred", leftAt: new Date() })
        .where(and(eq(teamMemberships.playerId, existing.id), eq(teamMemberships.isActive, true)));

      await tx.insert(teamMemberships).values({
        playerId: existing.id,
        teamId: parsed.data.transferToTeamId,
        seasonId: parsed.data.seasonId,
        jerseyNumber: parsed.data.jerseyNumber ?? 99,
        squadRole: "Squad Player",
        isActive: true,
        status: "active",
      });
    }
  });

  await logAudit({
    actor: auth.user,
    action: parsed.data.transferToTeamId ? "player.transferred" : "player.updated",
    entityType: "player",
    entityId: existing.id,
    summary: parsed.data.transferToTeamId
      ? `Transferred ${existing.fullName} (${existing.publicId}) to team #${parsed.data.transferToTeamId}`
      : `Updated ${existing.fullName} (${existing.publicId}) status=${parsed.data.registrationStatus ?? existing.registrationStatus}`,
    ipAddress: getClientIp(req),
  });

  return privateJson({ ok: true });
}
