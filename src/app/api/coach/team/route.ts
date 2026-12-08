import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { teams } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getClientIp, privateJson, requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { isSafeHttpOrLocalUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

const hex = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour like #0F766E");

const schema = z.object({
  logoUrl: z.string().trim().max(500).nullable().optional(),
  primaryColor: hex.optional(),
  secondaryColor: hex.optional(),
  homeGround: z.string().trim().max(120).nullable().optional(),
  coachName: z.string().trim().max(100).nullable().optional(),
  managerName: z.string().trim().max(100).nullable().optional(),
  foundedYear: z.number().int().min(1900).max(2100).nullable().optional(),
  bio: z.string().trim().max(1200).optional(),
});

/**
 * Coaches (and team managers) edit their OWN team's profile: crest, colours,
 * home ground, staff names, founding year and bio. The team id always comes
 * from the server-side assignment, never from the request. Status, standings
 * and competition entry stay admin-only.
 */
export async function PATCH(req: NextRequest) {
  const auth = await requireApiAuth(req, { roles: ["coach", "team_manager"] });
  if ("error" in auth) return auth.error;

  const teamId = auth.user.coachTeamIds[0] ?? auth.user.managerTeamIds[0];
  if (!teamId) {
    return privateJson({ error: "No team is assigned to your account." }, { status: 403 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return privateJson({ error: parsed.error.issues[0]?.message || "Invalid team details." }, { status: 400 });
  }
  const d = parsed.data;
  if (!isSafeHttpOrLocalUrl(d.logoUrl)) {
    return privateJson({ error: "Invalid crest URL." }, { status: 400 });
  }

  const [updated] = await db
    .update(teams)
    .set({
      ...(d.logoUrl !== undefined ? { logoUrl: d.logoUrl && d.logoUrl.length > 0 ? d.logoUrl : null } : {}),
      ...(d.primaryColor !== undefined ? { primaryColor: d.primaryColor.toUpperCase() } : {}),
      ...(d.secondaryColor !== undefined ? { secondaryColor: d.secondaryColor.toUpperCase() } : {}),
      ...(d.homeGround !== undefined ? { homeGround: d.homeGround } : {}),
      ...(d.coachName !== undefined ? { coachName: d.coachName } : {}),
      ...(d.managerName !== undefined ? { managerName: d.managerName } : {}),
      ...(d.foundedYear !== undefined ? { foundedYear: d.foundedYear } : {}),
      ...(d.bio !== undefined ? { bio: d.bio } : {}),
      updatedAt: new Date(),
    })
    .where(eq(teams.id, teamId))
    .returning();

  await logAudit({
    actor: auth.user,
    action: "team.profile_updated_by_staff",
    entityType: "team",
    entityId: teamId,
    summary: `${auth.user.fullName} updated the team profile for ${updated?.name ?? `Team #${teamId}`}`,
    ipAddress: getClientIp(req),
  });

  return privateJson({ ok: true, team: updated });
}
