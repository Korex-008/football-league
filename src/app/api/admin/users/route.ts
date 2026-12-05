import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  users,
  roles,
  userRoles,
  coachTeamAssignments,
  teamManagerAssignments,
} from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  generateOpaqueToken,
  generateSecurePassword,
  getClientIp,
  hashPassword,
  isStrongPassword,
  privateJson,
  requireApiAuth,
  revokeAllUserSessions,
  sha256Hex,
} from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const createUserSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(40).optional().nullable(),
  roleSlug: z.enum([
    "super_admin",
    "competition_admin",
    "match_official",
    "coach",
    "team_manager",
    "news_editor",
  ]),
  assignedTeamId: z.number().int().positive().optional().nullable(),
  password: z.string().max(128).optional(),
});

const patchUserSchema = z.object({
  userId: z.number().int().positive(),
  action: z.enum(["toggle_active", "update_role_assignment", "issue_reset_token", "reset_temp_password"]),
  isActive: z.boolean().optional(),
  roleSlug: z
    .enum([
      "super_admin",
      "competition_admin",
      "match_official",
      "coach",
      "team_manager",
      "news_editor",
    ])
    .optional(),
  assignedTeamId: z.number().int().positive().optional().nullable(),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["super_admin"],
    permission: "admin.users.manage",
  });
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson(
      { error: "Invalid user input.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const [exists] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (exists) {
    return privateJson({ error: "An account with this email already exists." }, { status: 409 });
  }

  if ((parsed.data.roleSlug === "coach" || parsed.data.roleSlug === "team_manager") && !parsed.data.assignedTeamId) {
    return privateJson(
      { error: "Coaches and Team Managers must be assigned to a specific team." },
      { status: 400 }
    );
  }

  const plainPassword =
    parsed.data.password && parsed.data.password.trim().length > 0
      ? parsed.data.password
      : generateSecurePassword(14);

  const check = isStrongPassword(plainPassword);
  if (!check.ok) {
    return privateJson({ error: check.message }, { status: 400 });
  }

  const [roleRow] = await db
    .select()
    .from(roles)
    .where(eq(roles.slug, parsed.data.roleSlug))
    .limit(1);
  if (!roleRow) {
    return privateJson({ error: "Role definition not found." }, { status: 400 });
  }

  const created = await db.transaction(async (tx) => {
    const [u] = await tx
      .insert(users)
      .values({
        email,
        fullName: parsed.data.fullName,
        phone: parsed.data.phone ?? null,
        passwordHash: hashPassword(plainPassword),
        isActive: true,
        mustChangePassword: true,
      })
      .returning();

    await tx.insert(userRoles).values({
      userId: u.id,
      roleId: roleRow.id,
      grantedById: auth.user.id,
    });

    if (parsed.data.roleSlug === "coach" && parsed.data.assignedTeamId) {
      await tx.insert(coachTeamAssignments).values({
        userId: u.id,
        teamId: parsed.data.assignedTeamId,
        title: "Head Coach",
        isActive: true,
        assignedById: auth.user.id,
      });
    }

    if (parsed.data.roleSlug === "team_manager" && parsed.data.assignedTeamId) {
      await tx.insert(teamManagerAssignments).values({
        userId: u.id,
        teamId: parsed.data.assignedTeamId,
        title: "Team Manager",
        isActive: true,
        assignedById: auth.user.id,
      });
    }

    return u;
  });

  await logAudit({
    actor: auth.user,
    action: "admin.user_created",
    entityType: "user",
    entityId: created.id,
    summary: `Created ${parsed.data.roleSlug} account for ${created.email}${parsed.data.assignedTeamId ? ` (Team #${parsed.data.assignedTeamId})` : ""}`,
    ipAddress: getClientIp(req),
  });

  return privateJson(
    {
      ok: true,
      user: {
        id: created.id,
        email: created.email,
        fullName: created.fullName,
        roleSlug: parsed.data.roleSlug,
      },
      oneTimePassword: plainPassword,
      notice: "Copy and deliver this one-time password securely. It will not be displayed again.",
    },
    { status: 201 }
  );
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["super_admin"],
    permission: "admin.users.manage",
  });
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = patchUserSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson({ error: "Invalid update payload." }, { status: 400 });
  }

  const { userId, action } = parsed.data;
  const [target] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!target) return privateJson({ error: "User not found." }, { status: 404 });

  if (action === "toggle_active") {
    if (userId === auth.user.id && parsed.data.isActive === false) {
      return privateJson({ error: "You cannot deactivate your own Super Admin account." }, { status: 400 });
    }
    const nextActive = parsed.data.isActive ?? !target.isActive;
    await db
      .update(users)
      .set({ isActive: nextActive, updatedAt: new Date() })
      .where(eq(users.id, userId));
    if (!nextActive) await revokeAllUserSessions(userId);

    await logAudit({
      actor: auth.user,
      action: nextActive ? "admin.user_activated" : "admin.user_deactivated",
      entityType: "user",
      entityId: userId,
      summary: `${nextActive ? "Activated" : "Deactivated"} ${target.email}`,
      ipAddress: getClientIp(req),
    });
    return privateJson({ ok: true, isActive: nextActive });
  }

  if (action === "issue_reset_token") {
    const rawToken = generateOpaqueToken(24);
    await db
      .update(users)
      .set({
        passwordResetTokenHash: sha256Hex(rawToken),
        passwordResetExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));

    await logAudit({
      actor: auth.user,
      action: "admin.reset_token_issued",
      entityType: "user",
      entityId: userId,
      summary: `Issued 1-hour password reset token for ${target.email}`,
      ipAddress: getClientIp(req),
    });
    return privateJson({ ok: true, resetToken: rawToken, expiresInMinutes: 60 });
  }

  if (action === "reset_temp_password") {
    const temp = generateSecurePassword(14);
    await db
      .update(users)
      .set({
        passwordHash: hashPassword(temp),
        mustChangePassword: true,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
    await revokeAllUserSessions(userId);
    await logAudit({
      actor: auth.user,
      action: "admin.temp_password_issued",
      entityType: "user",
      entityId: userId,
      summary: `Rotated temporary password for ${target.email}`,
      ipAddress: getClientIp(req),
    });
    return privateJson({ ok: true, oneTimePassword: temp });
  }

  if (action === "update_role_assignment" && parsed.data.roleSlug) {
    const [roleRow] = await db
      .select()
      .from(roles)
      .where(eq(roles.slug, parsed.data.roleSlug))
      .limit(1);
    if (!roleRow) return privateJson({ error: "Role not found." }, { status: 400 });

    await db.transaction(async (tx) => {
      await tx.delete(userRoles).where(eq(userRoles.userId, userId));
      await tx.insert(userRoles).values({
        userId,
        roleId: roleRow.id,
        grantedById: auth.user.id,
      });

      await tx.delete(coachTeamAssignments).where(eq(coachTeamAssignments.userId, userId));
      await tx.delete(teamManagerAssignments).where(eq(teamManagerAssignments.userId, userId));

      if (parsed.data.roleSlug === "coach" && parsed.data.assignedTeamId) {
        await tx.insert(coachTeamAssignments).values({
          userId,
          teamId: parsed.data.assignedTeamId,
          isActive: true,
          assignedById: auth.user.id,
        });
      }
      if (parsed.data.roleSlug === "team_manager" && parsed.data.assignedTeamId) {
        await tx.insert(teamManagerAssignments).values({
          userId,
          teamId: parsed.data.assignedTeamId,
          isActive: true,
          assignedById: auth.user.id,
        });
      }
    });

    await logAudit({
      actor: auth.user,
      action: "admin.role_updated",
      entityType: "user",
      entityId: userId,
      summary: `Updated ${target.email} role to ${parsed.data.roleSlug}`,
      ipAddress: getClientIp(req),
    });
    return privateJson({ ok: true });
  }

  return privateJson({ error: "Unsupported action." }, { status: 400 });
}
