import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users, roles, userRoles } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  attachSessionCookie,
  createSession,
  getClientIp,
  hasAnySuperAdmin,
  hashPassword,
  isStrongPassword,
  privateJson,
  verifyCsrfOrigin,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { ALL_PERMISSIONS, ROLE_DEFINITIONS } from "@/lib/constants";
import { permissions, rolePermissions } from "@/db/schema";

export const dynamic = "force-dynamic";

const setupSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  password: z.string().min(10).max(128),
  setupToken: z.string().optional(),
});

async function ensureRolesExist() {
  const existing = await db.select({ slug: roles.slug }).from(roles);
  if (existing.some((r) => r.slug === "super_admin")) return;

  for (const p of ALL_PERMISSIONS) {
    await db
      .insert(permissions)
      .values({ slug: p.slug, name: p.name, module: p.module, description: p.name })
      .onConflictDoNothing({ target: permissions.slug });
  }
  const allP = await db.select().from(permissions);
  const pMap = new Map(allP.map((p) => [p.slug, p.id]));
  for (const r of ROLE_DEFINITIONS) {
    await db
      .insert(roles)
      .values({ slug: r.slug, name: r.name, description: r.description, isSystem: true })
      .onConflictDoNothing({ target: roles.slug });
    const [row] = await db.select().from(roles).where(eq(roles.slug, r.slug)).limit(1);
    if (!row) continue;
    for (const pSlug of r.permissions) {
      const pid = pMap.get(pSlug);
      if (pid) {
        await db.insert(rolePermissions).values({ roleId: row.id, permissionId: pid }).onConflictDoNothing();
      }
    }
  }
}

export async function GET() {
  const initialized = await hasAnySuperAdmin();
  return privateJson({
    setupOpen: !initialized,
    requiresSetupToken: Boolean(process.env.SETUP_TOKEN && process.env.SETUP_TOKEN.trim().length > 0),
  });
}

export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  const rate = checkRateLimit(`setup:${ip}`, 10, 15 * 60 * 1000);
  if (!rate.allowed) {
    return privateJson(
      { error: `Too many setup attempts. Retry in ${rate.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  await ensureRolesExist();

  const alreadyInitialized = await hasAnySuperAdmin();
  if (alreadyInitialized) {
    return privateJson(
      { error: "First-time setup is permanently locked because a Super Admin already exists." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = setupSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson(
      { error: "Invalid input.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const expectedToken = process.env.SETUP_TOKEN?.trim();
  if (expectedToken && parsed.data.setupToken?.trim() !== expectedToken) {
    return privateJson({ error: "Invalid SETUP_TOKEN provided." }, { status: 403 });
  }

  const strength = isStrongPassword(parsed.data.password);
  if (!strength.ok) {
    return privateJson({ error: strength.message }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const [saRole] = await db.select().from(roles).where(eq(roles.slug, "super_admin")).limit(1);
  if (!saRole) {
    return privateJson({ error: "System roles are not seeded." }, { status: 500 });
  }

  const [existingEmail] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existingEmail) {
    return privateJson({ error: "An account with this email already exists." }, { status: 409 });
  }

  const createdUser = await db.transaction(async (tx) => {
    const [u] = await tx
      .insert(users)
      .values({
        email,
        fullName: parsed.data.fullName,
        passwordHash: hashPassword(parsed.data.password),
        isActive: true,
        mustChangePassword: false,
      })
      .returning();

    await tx.insert(userRoles).values({
      userId: u.id,
      roleId: saRole.id,
      grantedById: u.id,
    });

    return u;
  });

  const { token, expiresAt } = await createSession(createdUser.id, req);

  await logAudit({
    actorEmail: createdUser.email,
    action: "auth.first_admin_setup",
    entityType: "user",
    entityId: createdUser.id,
    summary: `Initial Super Admin account created via secure /setup (${createdUser.email})`,
    ipAddress: ip,
  });

  const res = privateJson(
    {
      ok: true,
      redirectTo: "/admin",
      user: {
        id: createdUser.id,
        email: createdUser.email,
        fullName: createdUser.fullName,
        roles: ["super_admin"],
      },
    },
    { status: 201 }
  );
  attachSessionCookie(res, token, expiresAt, req);
  return res;
}
