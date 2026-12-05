import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { eq, or, inArray, desc, and } from "drizzle-orm";
import { privateJson, requireApiAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, { checkCsrf: false });
  if ("error" in auth) return auth.error;

  const { user } = auth;
  const teamIds = Array.from(new Set([...user.coachTeamIds, ...user.managerTeamIds]));

  const conditions = [eq(notifications.userId, user.id)];
  if (user.roles.length > 0) {
    conditions.push(inArray(notifications.targetRole, user.roles));
  }
  if (teamIds.length > 0) {
    conditions.push(inArray(notifications.targetTeamId, teamIds));
  }

  const rows = await db
    .select()
    .from(notifications)
    .where(or(...conditions))
    .orderBy(desc(notifications.createdAt))
    .limit(40);

  return privateJson({
    notifications: rows,
    unreadCount: rows.filter((r) => !r.isRead).length,
  });
}

const patchSchema = z.object({
  id: z.number().int().positive().optional(),
  markAll: z.boolean().optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireApiAuth(req);
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => ({}));
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson({ error: "Invalid request body." }, { status: 400 });
  }

  const { user } = auth;
  const teamIds = Array.from(new Set([...user.coachTeamIds, ...user.managerTeamIds]));
  const scope = [eq(notifications.userId, user.id)];
  if (user.roles.length > 0) scope.push(inArray(notifications.targetRole, user.roles));
  if (teamIds.length > 0) scope.push(inArray(notifications.targetTeamId, teamIds));

  if (parsed.data.markAll) {
    await db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(and(or(...scope)!, eq(notifications.isRead, false)));
    return privateJson({ ok: true });
  }

  if (parsed.data.id) {
    await db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(and(eq(notifications.id, parsed.data.id), or(...scope)!));
    return privateJson({ ok: true });
  }

  return privateJson({ error: "Specify id or markAll." }, { status: 400 });
}
