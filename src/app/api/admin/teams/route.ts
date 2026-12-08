import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { teams, competitionTeams, matches, teamMemberships } from "@/db/schema";
import { eq, or, count } from "drizzle-orm";
import { getClientIp, privateJson, requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { isSafeHttpOrLocalUrl, sanitizeHexColor, slugify } from "@/lib/utils";
import { recalculateCompetition } from "@/lib/recalculate";

export const dynamic = "force-dynamic";

const teamSchema = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().trim().min(2).max(100),
  shortName: z.string().trim().min(2).max(6).transform((s) => s.toUpperCase()),
  logoUrl: z.string().trim().max(500).optional().nullable(),
  primaryColor: z.string().trim().default("#059669"),
  secondaryColor: z.string().trim().default("#0F172A"),
  department: z.string().trim().max(120).default("Configurable Department"),
  foundedYear: z.number().int().min(1900).max(2100).optional().nullable(),
  homeGround: z.string().trim().max(120).optional().nullable(),
  coachName: z.string().trim().max(100).optional().nullable(),
  managerName: z.string().trim().max(100).optional().nullable(),
  bio: z.string().trim().max(1200).default(""),
  status: z.enum(["active", "archived", "suspended"]).default("active"),
  isSample: z.boolean().default(false),
  competitionId: z.number().int().positive().optional().nullable(),
  groupName: z.string().trim().max(40).optional().nullable(),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["super_admin", "competition_admin"],
    permission: "teams.manage",
  });
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = teamSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson({ error: "Invalid team data.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  if (!isSafeHttpOrLocalUrl(parsed.data.logoUrl)) {
    return privateJson({ error: "Logo URL must be a relative path or http(s) URL." }, { status: 400 });
  }

  const baseSlug = slugify(parsed.data.name) || `team-${Date.now()}`;
  const [existingSlug] = await db.select().from(teams).where(eq(teams.slug, baseSlug)).limit(1);
  const slug = existingSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

  const [created] = await db
    .insert(teams)
    .values({
      name: parsed.data.name,
      shortName: parsed.data.shortName,
      slug,
      logoUrl: parsed.data.logoUrl || null,
      primaryColor: sanitizeHexColor(parsed.data.primaryColor, "#059669"),
      secondaryColor: sanitizeHexColor(parsed.data.secondaryColor, "#0F172A"),
      department: parsed.data.department,
      foundedYear: parsed.data.foundedYear ?? null,
      homeGround: parsed.data.homeGround ?? null,
      coachName: parsed.data.coachName ?? null,
      managerName: parsed.data.managerName ?? null,
      bio: parsed.data.bio,
      status: parsed.data.status,
      isSample: parsed.data.isSample,
    })
    .returning();

  if (parsed.data.competitionId) {
    await db
      .insert(competitionTeams)
      .values({
        competitionId: parsed.data.competitionId,
        teamId: created.id,
        groupName: parsed.data.groupName || null,
      })
      .onConflictDoNothing();
    await recalculateCompetition(parsed.data.competitionId);
  }

  await logAudit({
    actor: auth.user,
    action: "team.created",
    entityType: "team",
    entityId: created.id,
    summary: `Created team ${created.name} (${created.shortName})`,
    ipAddress: getClientIp(req),
  });

  return privateJson({ ok: true, team: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["super_admin", "competition_admin"],
    permission: "teams.manage",
  });
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = teamSchema.safeParse(body);
  if (!parsed.success || !parsed.data.id) {
    return privateJson({ error: "Invalid team update payload." }, { status: 400 });
  }

  if (!isSafeHttpOrLocalUrl(parsed.data.logoUrl)) {
    return privateJson({ error: "Logo URL must be a valid relative or http(s) URL." }, { status: 400 });
  }

  const [updated] = await db
    .update(teams)
    .set({
      name: parsed.data.name,
      shortName: parsed.data.shortName,
      logoUrl: parsed.data.logoUrl || null,
      primaryColor: sanitizeHexColor(parsed.data.primaryColor, "#059669"),
      secondaryColor: sanitizeHexColor(parsed.data.secondaryColor, "#0F172A"),
      department: parsed.data.department,
      foundedYear: parsed.data.foundedYear ?? null,
      homeGround: parsed.data.homeGround ?? null,
      coachName: parsed.data.coachName ?? null,
      managerName: parsed.data.managerName ?? null,
      bio: parsed.data.bio,
      status: parsed.data.status,
      isSample: parsed.data.isSample,
      updatedAt: new Date(),
    })
    .where(eq(teams.id, parsed.data.id))
    .returning();

  if (!updated) return privateJson({ error: "Team not found." }, { status: 404 });

  if (parsed.data.competitionId) {
    await db
      .insert(competitionTeams)
      .values({
        competitionId: parsed.data.competitionId,
        teamId: updated.id,
        groupName: parsed.data.groupName || null,
      })
      .onConflictDoNothing();
    await recalculateCompetition(parsed.data.competitionId);
  }

  await logAudit({
    actor: auth.user,
    action: "team.updated",
    entityType: "team",
    entityId: updated.id,
    summary: `Updated team ${updated.name} (status: ${updated.status})`,
    ipAddress: getClientIp(req),
  });

  return privateJson({ ok: true, team: updated });
}

/**
 * Permanently delete a team. Only allowed when the team has no matches and no
 * squad members, so history is never lost. Otherwise the admin should archive it.
 */
export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["super_admin"],
    permission: "teams.manage",
  });
  if ("error" in auth) return auth.error;

  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return privateJson({ error: "A valid team id is required." }, { status: 400 });
  }

  const [team] = await db.select().from(teams).where(eq(teams.id, id)).limit(1);
  if (!team) return privateJson({ error: "Team not found." }, { status: 404 });

  const [{ value: matchCount }] = await db
    .select({ value: count() })
    .from(matches)
    .where(or(eq(matches.homeTeamId, id), eq(matches.awayTeamId, id)));
  const [{ value: squadCount }] = await db
    .select({ value: count() })
    .from(teamMemberships)
    .where(eq(teamMemberships.teamId, id));

  if (matchCount > 0 || squadCount > 0) {
    return privateJson(
      {
        error: `${team.name} has ${matchCount} match(es) and ${squadCount} squad record(s), so it can't be deleted permanently. Archive it instead.`,
      },
      { status: 409 }
    );
  }

  await db.delete(teams).where(eq(teams.id, id));

  await logAudit({
    actor: auth.user,
    action: "team.deleted",
    entityType: "team",
    entityId: id,
    summary: `Permanently deleted team ${team.name}`,
    ipAddress: getClientIp(req),
  });

  return privateJson({ ok: true });
}
