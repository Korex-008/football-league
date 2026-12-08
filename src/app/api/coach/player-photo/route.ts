import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { players, teamMemberships } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getClientIp, privateJson, requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { isSafeHttpOrLocalUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

const schema = z.object({
  playerId: z.number().int().positive(),
  photoUrl: z.string().trim().max(500).nullable(),
});

/** Coaches and managers may set the photo of players who are in their OWN team's squad. */
export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, { roles: ["coach", "team_manager"] });
  if ("error" in auth) return auth.error;

  const teamId = auth.user.coachTeamIds[0] ?? auth.user.managerTeamIds[0];
  if (!teamId) {
    return privateJson({ error: "No team is assigned to your account." }, { status: 403 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !isSafeHttpOrLocalUrl(parsed.data.photoUrl)) {
    return privateJson({ error: "Invalid photo details." }, { status: 400 });
  }
  const { playerId } = parsed.data;
  const photoUrl = parsed.data.photoUrl && parsed.data.photoUrl.length > 0 ? parsed.data.photoUrl : null;

  const [member] = await db
    .select({ id: teamMemberships.id })
    .from(teamMemberships)
    .where(
      and(
        eq(teamMemberships.teamId, teamId),
        eq(teamMemberships.playerId, playerId),
        eq(teamMemberships.isActive, true)
      )
    )
    .limit(1);
  if (!member) {
    return privateJson({ error: "That player is not in your squad." }, { status: 403 });
  }

  const [updated] = await db
    .update(players)
    .set({ photoUrl, updatedAt: new Date() })
    .where(eq(players.id, playerId))
    .returning({ id: players.id, fullName: players.fullName });

  await logAudit({
    actor: auth.user,
    action: "player.photo_updated_by_staff",
    entityType: "player",
    entityId: playerId,
    summary: `${auth.user.fullName} updated the photo of ${updated?.fullName ?? `player #${playerId}`}`,
    ipAddress: getClientIp(req),
  });

  return privateJson({ ok: true, photoUrl });
}
