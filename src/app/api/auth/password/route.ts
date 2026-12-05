import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  attachSessionCookie,
  createSession,
  getClientIp,
  hashPassword,
  isStrongPassword,
  privateJson,
  requireApiAuth,
  revokeAllUserSessions,
  verifyPassword,
} from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(10).max(128),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req);
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return privateJson({ error: "Provide your current password and a strong new password." }, { status: 400 });
  }

  const strength = isStrongPassword(parsed.data.newPassword);
  if (!strength.ok) {
    return privateJson({ error: strength.message }, { status: 400 });
  }

  const [row] = await db.select().from(users).where(eq(users.id, auth.user.id)).limit(1);
  if (!row || !verifyPassword(parsed.data.currentPassword, row.passwordHash)) {
    return privateJson({ error: "Current password is incorrect." }, { status: 400 });
  }

  await db
    .update(users)
    .set({
      passwordHash: hashPassword(parsed.data.newPassword),
      mustChangePassword: false,
      updatedAt: new Date(),
    })
    .where(eq(users.id, auth.user.id));

  // Rotate sessions across all devices for security
  await revokeAllUserSessions(auth.user.id);
  const { token, expiresAt } = await createSession(auth.user.id, req);

  await logAudit({
    actor: auth.user,
    action: "auth.password_changed",
    entityType: "user",
    entityId: auth.user.id,
    summary: "Changed account password and rotated active sessions",
    ipAddress: getClientIp(req),
  });

  const res = privateJson({ ok: true, message: "Password updated and older sessions revoked." });
  attachSessionCookie(res, token, expiresAt, req);
  return res;
}
