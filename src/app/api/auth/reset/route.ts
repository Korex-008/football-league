import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { and, eq, gt } from "drizzle-orm";
import {
  generateOpaqueToken,
  getClientIp,
  hashPassword,
  isStrongPassword,
  privateJson,
  revokeAllUserSessions,
  sha256Hex,
  verifyCsrfOrigin,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const requestSchema = z.object({
  mode: z.literal("request"),
  email: z.string().trim().email(),
});

const confirmSchema = z.object({
  mode: z.literal("confirm"),
  token: z.string().min(20).max(200),
  newPassword: z.string().min(10).max(128),
});

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  const rate = checkRateLimit(`reset:${ip}`, 10, 15 * 60 * 1000);
  if (!rate.allowed) {
    return privateJson(
      { error: `Too many requests. Retry in ${rate.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  if (body?.mode === "confirm") {
    const parsed = confirmSchema.safeParse(body);
    if (!parsed.success) {
      return privateJson({ error: "Provide a valid reset token and strong password." }, { status: 400 });
    }
    const strength = isStrongPassword(parsed.data.newPassword);
    if (!strength.ok) {
      return privateJson({ error: strength.message }, { status: 400 });
    }

    const tokenHash = sha256Hex(parsed.data.token.trim());
    const [userRow] = await db
      .select()
      .from(users)
      .where(
        and(
          eq(users.passwordResetTokenHash, tokenHash),
          gt(users.passwordResetExpiresAt, new Date())
        )
      )
      .limit(1);

    if (!userRow) {
      return privateJson({ error: "Reset token is invalid or has expired." }, { status: 400 });
    }

    await db
      .update(users)
      .set({
        passwordHash: hashPassword(parsed.data.newPassword),
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        mustChangePassword: false,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userRow.id));

    await revokeAllUserSessions(userRow.id);

    await logAudit({
      actorEmail: userRow.email,
      action: "auth.password_reset_completed",
      entityType: "user",
      entityId: userRow.id,
      summary: "Completed password reset via cryptographic token",
      ipAddress: ip,
    });

    return privateJson({ ok: true, message: "Password has been reset. You may now sign in." });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson({ error: "Enter a valid email address." }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const [userRow] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  if (userRow && userRow.isActive) {
    const rawToken = generateOpaqueToken(28);
    const expires = new Date(Date.now() + 60 * 60 * 1000);
    await db
      .update(users)
      .set({
        passwordResetTokenHash: sha256Hex(rawToken),
        passwordResetExpiresAt: expires,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userRow.id));

    await logAudit({
      actorEmail: email,
      action: "auth.password_reset_requested",
      entityType: "user",
      entityId: userRow.id,
      summary: "Generated 1-hour password reset token hash (contact Super Admin or configured SMTP to deliver token)",
      ipAddress: ip,
    });

    if (process.env.NODE_ENV !== "production") {
      console.info(`[UFL dev password reset] email=${email} token=${rawToken}`);
    }
  }

  // Always return generic response to prevent account enumeration
  return privateJson({
    ok: true,
    message:
      "If an active account matches that email, a reset request has been registered. Because email SMTP is optional, Super Admins can also generate a secure reset token directly inside the Admin portal.",
  });
}
