import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  teams,
  teamMemberships,
  players,
  playerRegistrationRequests,
  playerTransferRequests,
} from "@/db/schema";
import { eq, and, or, asc, desc } from "drizzle-orm";
import { getClientIp, privateJson, requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getEnrichedMatches } from "@/lib/public-queries";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["team_manager"],
    permission: "manager.team.read",
    checkCsrf: false,
  });
  if ("error" in auth) return auth.error;

  const assignedIds = auth.user.managerTeamIds;
  if (assignedIds.length === 0) {
    return privateJson(
      { error: "No team is assigned to your Team Manager account." },
      { status: 403 }
    );
  }

  const teamId = assignedIds[0];

  const [[team], squad, fixtures, regRequests, transferRequests] = await Promise.all([
    db.select().from(teams).where(eq(teams.id, teamId)).limit(1),
    db
      .select({
        playerId: players.id,
        publicId: players.publicId,
        fullName: players.fullName,
        primaryPosition: players.primaryPosition,
        preferredFoot: players.preferredFoot,
        heightCm: players.heightCm,
        registrationStatus: players.registrationStatus,
        jerseyNumber: teamMemberships.jerseyNumber,
        squadRole: teamMemberships.squadRole,
        photoUrl: players.photoUrl,
      })
      .from(teamMemberships)
      .innerJoin(players, eq(teamMemberships.playerId, players.id))
      .where(and(eq(teamMemberships.teamId, teamId), eq(teamMemberships.isActive, true)))
      .orderBy(asc(teamMemberships.jerseyNumber)),
    getEnrichedMatches({ teamId }),
    db
      .select()
      .from(playerRegistrationRequests)
      .where(eq(playerRegistrationRequests.teamId, teamId))
      .orderBy(desc(playerRegistrationRequests.createdAt)),
    db
      .select()
      .from(playerTransferRequests)
      .where(
        or(
          eq(playerTransferRequests.fromTeamId, teamId),
          eq(playerTransferRequests.toTeamId, teamId)
        )
      )
      .orderBy(desc(playerTransferRequests.createdAt)),
  ]);

  return privateJson({
    user: { id: auth.user.id, fullName: auth.user.fullName, email: auth.user.email },
    team,
    squad,
    fixtures,
    registrationRequests: regRequests,
    transferRequests,
  });
}

const permittedUpdateSchema = z.object({
  homeGround: z.string().trim().max(120).optional().nullable(),
  bio: z.string().trim().max(1000).optional(),
  managerName: z.string().trim().max(100).optional().nullable(),
  coachName: z.string().trim().max(100).optional().nullable(),
});

/**
 * Team managers may ONLY update permitted descriptive metadata on their OWN server-assigned team.
 * They cannot alter team status, official standings, scores, or bypass admin approvals.
 */
export async function PATCH(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["team_manager"],
    permission: "manager.team.update_permitted",
  });
  if ("error" in auth) return auth.error;

  const teamId = auth.user.managerTeamIds[0];
  if (!teamId) {
    return privateJson({ error: "No assigned team found." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = permittedUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson({ error: "Invalid team details." }, { status: 400 });
  }

  const [updated] = await db
    .update(teams)
    .set({
      ...(parsed.data.homeGround !== undefined ? { homeGround: parsed.data.homeGround } : {}),
      ...(parsed.data.bio !== undefined ? { bio: parsed.data.bio } : {}),
      ...(parsed.data.managerName !== undefined ? { managerName: parsed.data.managerName } : {}),
      ...(parsed.data.coachName !== undefined ? { coachName: parsed.data.coachName } : {}),
      updatedAt: new Date(),
    })
    .where(eq(teams.id, teamId))
    .returning();

  await logAudit({
    actor: auth.user,
    action: "manager.team_info_updated",
    entityType: "team",
    entityId: teamId,
    summary: `Team manager updated permitted details for ${updated?.name ?? `Team #${teamId}`}`,
    ipAddress: getClientIp(req),
  });

  return privateJson({ ok: true, team: updated });
}
