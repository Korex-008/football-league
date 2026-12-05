import crypto from "crypto";
import { cookies, headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  users,
  sessions,
  userRoles,
  roles,
  rolePermissions,
  permissions,
  coachTeamAssignments,
  teamManagerAssignments,
  matchOfficials,
} from "@/db/schema";
import { eq, and, isNull, gt, inArray } from "drizzle-orm";
import type { RoleSlug } from "./constants";

export const SESSION_COOKIE_NAME = "ufl_session";
const SESSION_TTL_DAYS = 7;
const SCRYPT_KEYLEN = 64;
const SCRYPT_COST = 16384; // 2^14

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  roles: RoleSlug[];
  permissions: string[];
  coachTeamIds: number[];
  managerTeamIds: number[];
  sessionId: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto
    .scryptSync(password, salt, SCRYPT_KEYLEN, { N: SCRYPT_COST, r: 8, p: 1 })
    .toString("hex");
  return `scrypt$${SCRYPT_COST}$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  try {
    const parts = storedHash.split("$");
    if (parts.length !== 4 || parts[0] !== "scrypt") return false;
    const cost = Number(parts[1]);
    const salt = parts[2];
    const expectedHex = parts[3];
    if (!Number.isFinite(cost) || !salt || !expectedHex) return false;
    const expected = Buffer.from(expectedHex, "hex");
    const derived = crypto.scryptSync(password, salt, expected.length, {
      N: cost,
      r: 8,
      p: 1,
    });
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function generateSecurePassword(length = 14): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*-_";
  const all = upper + lower + digits + symbols;
  const pick = (pool: string) => pool[crypto.randomInt(0, pool.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < length) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export function isStrongPassword(password: string): { ok: boolean; message?: string } {
  if (password.length < 10) {
    return { ok: false, message: "Password must be at least 10 characters long." };
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      ok: false,
      message: "Password must include uppercase, lowercase, and at least one number.",
    };
  }
  return { ok: true };
}

export function getClientIp(req?: NextRequest | Request): string {
  if (!req) return "unknown";
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim().slice(0, 64);
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim().slice(0, 64);
  return "127.0.0.1";
}

export function verifyCsrfOrigin(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;

  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");

  // Allow non-browser API tests when neither Origin nor Referer is present with same-origin cookies handled carefully
  if (!origin) {
    const referer = req.headers.get("referer");
    if (!referer) return true;
    try {
      const refUrl = new URL(referer);
      if (host && refUrl.host === host) return true;
      const appUrl = process.env.NEXT_PUBLIC_APP_URL;
      if (appUrl && refUrl.host === new URL(appUrl).host) return true;
      return false;
    } catch {
      return false;
    }
  }

  try {
    const originUrl = new URL(origin);
    if (host && originUrl.host === host) return true;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (appUrl && originUrl.host === new URL(appUrl).host) return true;
    if (
      process.env.NODE_ENV !== "production" &&
      (originUrl.hostname === "localhost" || originUrl.hostname === "127.0.0.1")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function createSession(
  userId: number,
  req?: Request
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateOpaqueToken(32);
  const tokenHash = sha256Hex(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  const ipAddress = getClientIp(req);
  const userAgent = req?.headers.get("user-agent")?.slice(0, 250) ?? null;

  await db.insert(sessions).values({
    tokenHash,
    userId,
    expiresAt,
    ipAddress,
    userAgent,
  });

  await db
    .update(users)
    .set({ lastLoginAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, userId));

  return { token, expiresAt };
}

export function attachSessionCookie(
  res: NextResponse,
  token: string,
  expiresAt: Date,
  req?: Request
): void {
  const forwardedProto = req?.headers.get("x-forwarded-proto");
  const isHttps =
    forwardedProto === "https" ||
    (req?.url ? req.url.startsWith("https://") : false);

  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/",
    maxAge: 0,
  });
}

export function privateJson(data: unknown, init?: ResponseInit): NextResponse {
  const res = NextResponse.json(data, init);
  res.headers.set(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, private, max-age=0"
  );
  res.headers.set("Pragma", "no-cache");
  return res;
}

export function publicJson(data: unknown, maxAgeSeconds = 15, init?: ResponseInit): NextResponse {
  const res = NextResponse.json(data, init);
  res.headers.set(
    "Cache-Control",
    `public, max-age=${maxAgeSeconds}, stale-while-revalidate=${maxAgeSeconds * 3}`
  );
  return res;
}

async function resolveAuthUserByToken(rawToken: string | undefined): Promise<AuthUser | null> {
  if (!rawToken || rawToken.length < 20) return null;
  const tokenHash = sha256Hex(rawToken);
  const now = new Date();

  const [sessionRow] = await db
    .select({
      sessionId: sessions.id,
      userId: sessions.userId,
      expiresAt: sessions.expiresAt,
      email: users.email,
      fullName: users.fullName,
      phone: users.phone,
      avatarUrl: users.avatarUrl,
      isActive: users.isActive,
      mustChangePassword: users.mustChangePassword,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, now)
      )
    )
    .limit(1);

  if (!sessionRow || !sessionRow.isActive) return null;

  const userRoleRows = await db
    .select({ roleId: roles.id, slug: roles.slug })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, sessionRow.userId));

  const roleIds = userRoleRows.map((r) => r.roleId);
  const roleSlugs = userRoleRows.map((r) => r.slug as RoleSlug);

  let permSlugs: string[] = [];
  if (roleIds.length > 0) {
    const permRows = await db
      .select({ slug: permissions.slug })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(inArray(rolePermissions.roleId, roleIds));
    permSlugs = Array.from(new Set(permRows.map((p) => p.slug)));
  }

  const [coachRows, managerRows] = await Promise.all([
    db
      .select({ teamId: coachTeamAssignments.teamId })
      .from(coachTeamAssignments)
      .where(
        and(
          eq(coachTeamAssignments.userId, sessionRow.userId),
          eq(coachTeamAssignments.isActive, true)
        )
      ),
    db
      .select({ teamId: teamManagerAssignments.teamId })
      .from(teamManagerAssignments)
      .where(
        and(
          eq(teamManagerAssignments.userId, sessionRow.userId),
          eq(teamManagerAssignments.isActive, true)
        )
      ),
  ]);

  return {
    id: sessionRow.userId,
    email: sessionRow.email,
    fullName: sessionRow.fullName,
    phone: sessionRow.phone,
    avatarUrl: sessionRow.avatarUrl,
    isActive: sessionRow.isActive,
    mustChangePassword: sessionRow.mustChangePassword,
    roles: roleSlugs,
    permissions: permSlugs,
    coachTeamIds: coachRows.map((r) => r.teamId),
    managerTeamIds: managerRows.map((r) => r.teamId),
    sessionId: sessionRow.sessionId,
  };
}

export async function getCurrentUser(req?: NextRequest): Promise<AuthUser | null> {
  try {
    if (req) {
      const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
      return await resolveAuthUserByToken(token);
    }
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    return await resolveAuthUserByToken(token);
  } catch {
    return null;
  }
}

export async function revokeSessionByToken(rawToken: string | undefined): Promise<void> {
  if (!rawToken) return;
  const tokenHash = sha256Hex(rawToken);
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(eq(sessions.tokenHash, tokenHash));
}

export async function revokeAllUserSessions(userId: number): Promise<void> {
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
}

export function hasRole(user: AuthUser | null, allowed: RoleSlug[]): boolean {
  if (!user) return false;
  return user.roles.some((r) => allowed.includes(r));
}

export function hasPermission(user: AuthUser | null, perm: string): boolean {
  if (!user) return false;
  if (user.roles.includes("super_admin")) return true;
  return user.permissions.includes(perm);
}

export async function requireApiAuth(
  req: NextRequest,
  opts?: {
    roles?: RoleSlug[];
    permission?: string;
    checkCsrf?: boolean;
  }
): Promise<{ user: AuthUser } | { error: NextResponse }> {
  if (opts?.checkCsrf !== false && !verifyCsrfOrigin(req)) {
    return { error: privateJson({ error: "Invalid request origin (CSRF check failed)." }, { status: 403 }) };
  }

  const user = await getCurrentUser(req);
  if (!user) {
    return { error: privateJson({ error: "Authentication required." }, { status: 401 }) };
  }

  if (opts?.roles && opts.roles.length > 0 && !hasRole(user, opts.roles)) {
    return { error: privateJson({ error: "Insufficient role privileges." }, { status: 403 }) };
  }

  if (opts?.permission && !hasPermission(user, opts.permission)) {
    return { error: privateJson({ error: `Missing permission: ${opts.permission}` }, { status: 403 }) };
  }

  return { user };
}

export async function getAssignedOfficialMatchIds(userId: number): Promise<number[]> {
  const rows = await db
    .select({ matchId: matchOfficials.matchId })
    .from(matchOfficials)
    .where(eq(matchOfficials.userId, userId));
  return Array.from(new Set(rows.map((r) => r.matchId)));
}

export async function hasAnySuperAdmin(): Promise<boolean> {
  const [row] = await db
    .select({ id: userRoles.id })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(roles.slug, "super_admin"))
    .limit(1);
  return Boolean(row);
}

export async function getRequestOriginHeader(): Promise<string> {
  try {
    const h = await headers();
    const proto = h.get("x-forwarded-proto") || "http";
    const host = h.get("x-forwarded-host") || h.get("host");
    if (host) return `${proto}://${host}`;
  } catch {
    // ignore
  }
  return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
}
