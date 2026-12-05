import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users, userRoles, roles } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  attachSessionCookie,
  createSession,
  getClientIp,
  privateJson,
  verifyCsrfOrigin,
  verifyPassword,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { getPortalForRoles } from "@/lib/constants";

export const dynamic = "force-dynamic";

const loginSchema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(200),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  const ipRate = checkRateLimit(`login:ip:${ip}`, 20, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    return privateJson(
      { error: `Too many login attempts. Please wait ${ipRate.retryAfterSeconds} seconds.` },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson({ error: "Enter a valid email address and password." }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const emailRate = checkRateLimit(`login:email:${email}`, 12, 15 * 60 * 1000);
  if (!emailRate.allowed) {
    return privateJson(
      { error: `Account temporarily throttled. Retry in ${emailRate.retryAfterSeconds} seconds.` },
      { status: 429 }
    );
  }

  const [userRow] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!userRow || !verifyPassword(parsed.data.password, userRow.passwordHash)) {
    await logAudit({
      actorEmail: email,
      action: "auth.login_failed",
      entityType: "session",
      summary: `Failed login attempt for ${email}`,
      ipAddress: ip,
    });
    return privateJson({ error: "Invalid email or password." }, { status: 401 });
  }

  if (!userRow.isActive) {
    return privateJson(
      { error: "This account has been deactivated by an administrator." },
      { status: 403 }
    );
  }

  const roleRows = await db
    .select({ slug: roles.slug })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, userRow.id));

  const roleSlugs = roleRows.map((r) => r.slug);
  const { token, expiresAt } = await createSession(userRow.id, req);

  await logAudit({
    actorEmail: userRow.email,
    action: "auth.login_success",
    entityType: "user",
    entityId: userRow.id,
    summary: `Signed in (${roleSlugs.join(", ") || "no role"})`,
    ipAddress: ip,
  });

  const redirectTo = getPortalForRoles(roleSlugs);
  const res = privateJson({
    ok: true,
    redirectTo,
    mustChangePassword: userRow.mustChangePassword,
    user: {
      id: userRow.id,
      email: userRow.email,
      fullName: userRow.fullName,
      roles: roleSlugs,
    },
  });
  attachSessionCookie(res, token, expiresAt, req);
  return res;
}
