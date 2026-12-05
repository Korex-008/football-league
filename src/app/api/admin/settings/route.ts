import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { announcements } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getClientIp, privateJson, requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { updateBrandingSettings } from "@/lib/settings";
import { isSafeHttpOrLocalUrl, sanitizeHexColor } from "@/lib/utils";

export const dynamic = "force-dynamic";

const brandingSchema = z.object({
  kind: z.literal("branding"),
  competitionName: z.string().trim().min(2).max(120),
  shortName: z.string().trim().min(2).max(12),
  institutionName: z.string().trim().min(2).max(140),
  departmentName: z.string().trim().min(2).max(120),
  tagline: z.string().trim().max(240),
  primaryColor: z.string().trim(),
  accentColor: z.string().trim(),
  logoUrl: z.string().trim().max(500).default(""),
  showSampleBanner: z.boolean(),
  contactEmail: z.string().trim().max(140).default(""),
  lineupPublishMinutesBeforeKickoff: z.number().int().min(0).max(240).default(30),
  officialDirectEventPublish: z.boolean().default(false),
  requireNewsApproval: z.boolean().default(false),
  pwaAnnouncement: z.string().trim().max(260).default(""),
});

const announcementSchema = z.object({
  kind: z.literal("create_announcement"),
  title: z.string().trim().min(2).max(140),
  body: z.string().trim().min(4).max(1000),
  severity: z.enum(["info", "important", "urgent"]).default("info"),
  audience: z.enum(["public", "coaches", "officials", "all_portals"]).default("public"),
  isPwaBanner: z.boolean().default(false),
  isPinned: z.boolean().default(false),
});

const toggleAnnouncementSchema = z.object({
  kind: z.literal("toggle_announcement"),
  id: z.number().int().positive(),
  isActive: z.boolean(),
});

const unionSchema = z.discriminatedUnion("kind", [
  brandingSchema,
  announcementSchema,
  toggleAnnouncementSchema,
]);

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["super_admin", "competition_admin"],
  });
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = unionSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson({ error: "Invalid settings payload.", details: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;
  const ip = getClientIp(req);

  if (data.kind === "branding") {
    if (!auth.user.roles.includes("super_admin")) {
      return privateJson({ error: "Only Super Admin can change global branding and settings." }, { status: 403 });
    }
    if (!isSafeHttpOrLocalUrl(data.logoUrl)) {
      return privateJson({ error: "Logo URL must be a valid relative path or http(s) URL." }, { status: 400 });
    }
    const updated = await updateBrandingSettings(
      {
        competitionName: data.competitionName,
        shortName: data.shortName.toUpperCase(),
        institutionName: data.institutionName,
        departmentName: data.departmentName,
        tagline: data.tagline,
        primaryColor: sanitizeHexColor(data.primaryColor, "#059669"),
        accentColor: sanitizeHexColor(data.accentColor, "#10B981"),
        logoUrl: data.logoUrl,
        showSampleBanner: data.showSampleBanner,
        contactEmail: data.contactEmail,
        lineupPublishMinutesBeforeKickoff: data.lineupPublishMinutesBeforeKickoff,
        officialDirectEventPublish: data.officialDirectEventPublish,
        requireNewsApproval: data.requireNewsApproval,
        pwaAnnouncement: data.pwaAnnouncement,
      },
      auth.user.id
    );

    await logAudit({
      actor: auth.user,
      action: "settings.branding_updated",
      entityType: "system_settings",
      entityId: "branding",
      summary: `Updated configurable branding: ${updated.competitionName} (${updated.shortName})`,
      ipAddress: ip,
    });
    return privateJson({ ok: true, branding: updated });
  }

  if (data.kind === "create_announcement") {
    const [created] = await db
      .insert(announcements)
      .values({
        title: data.title,
        body: data.body,
        severity: data.severity,
        audience: data.audience,
        isPwaBanner: data.isPwaBanner,
        isPinned: data.isPinned,
        createdById: auth.user.id,
        isActive: true,
      })
      .returning();

    await logAudit({
      actor: auth.user,
      action: "announcement.created",
      entityType: "announcement",
      entityId: created.id,
      summary: `Created ${created.audience} announcement: ${created.title}`,
      ipAddress: ip,
    });
    return privateJson({ ok: true, announcement: created }, { status: 201 });
  }

  if (data.kind === "toggle_announcement") {
    await db
      .update(announcements)
      .set({ isActive: data.isActive })
      .where(eq(announcements.id, data.id));
    return privateJson({ ok: true });
  }

  return privateJson({ error: "Unsupported kind." }, { status: 400 });
}
