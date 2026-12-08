import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { teams } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getClientIp, privateJson, requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const schema = z.object({
  id: z.number().int().positive(),
  status: z.enum(["active", "archived"]),
});

/** Archive a team (hides it from the public site, keeps its history) or restore it. */
export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["super_admin", "competition_admin"],
    permission: "teams.manage",
  });
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return privateJson({ error: "Invalid request." }, { status: 400 });
  }

  const [updated] = await db
    .update(teams)
    .set({ status: parsed.data.status, updatedAt: new Date() })
    .where(eq(teams.id, parsed.data.id))
    .returning();
  if (!updated) return privateJson({ error: "Team not found." }, { status: 404 });

  await logAudit({
    actor: auth.user,
    action: parsed.data.status === "archived" ? "team.archived" : "team.restored",
    entityType: "team",
    entityId: updated.id,
    summary: `${parsed.data.status === "archived" ? "Archived" : "Restored"} team ${updated.name}`,
    ipAddress: getClientIp(req),
  });

  return privateJson({ ok: true, team: updated });
}
