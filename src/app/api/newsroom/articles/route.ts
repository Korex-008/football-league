import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { newsArticles, announcements, mediaAssets, matches } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getClientIp, privateJson, requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getBrandingSettings } from "@/lib/settings";
import { isSafeHttpOrLocalUrl, slugify } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["news_editor", "super_admin", "competition_admin"],
    permission: "news.manage",
    checkCsrf: false,
  });
  if ("error" in auth) return auth.error;

  const [articles, allAnnouncements, media, recentMatches, branding] = await Promise.all([
    db.select().from(newsArticles).orderBy(desc(newsArticles.createdAt)).limit(80),
    db.select().from(announcements).orderBy(desc(announcements.createdAt)).limit(50),
    db.select().from(mediaAssets).orderBy(desc(mediaAssets.createdAt)).limit(60),
    db
      .select({ id: matches.id, status: matches.status, kickoffAt: matches.kickoffAt })
      .from(matches)
      .orderBy(desc(matches.kickoffAt))
      .limit(30),
    getBrandingSettings(),
  ]);

  return privateJson({
    user: {
      id: auth.user.id,
      fullName: auth.user.fullName,
      email: auth.user.email,
      roles: auth.user.roles,
    },
    requireNewsApproval: branding.requireNewsApproval,
    articles,
    announcements: allAnnouncements,
    mediaAssets: media,
    matches: recentMatches,
  });
}

const articleSchema = z.object({
  kind: z.literal("article").default("article"),
  id: z.number().int().positive().optional(),
  title: z.string().trim().min(4).max(180),
  excerpt: z.string().trim().min(10).max(400),
  content: z.string().trim().min(20).max(15000),
  category: z.enum(["preview", "report", "announcement", "interview", "media"]),
  coverImageUrl: z.string().trim().max(500).optional().nullable(),
  videoUrl: z.string().trim().max(500).optional().nullable(),
  matchId: z.number().int().positive().optional().nullable(),
  status: z.enum(["draft", "pending_review", "published", "archived"]).default("draft"),
  isFeatured: z.boolean().default(false),
});

const annSchema = z.object({
  kind: z.literal("announcement"),
  title: z.string().trim().min(3).max(140),
  body: z.string().trim().min(5).max(1000),
  severity: z.enum(["info", "important", "urgent"]).default("info"),
  isPinned: z.boolean().default(false),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["news_editor", "super_admin", "competition_admin"],
    permission: "news.manage",
  });
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const ip = getClientIp(req);

  if (body?.kind === "announcement") {
    const parsed = annSchema.safeParse(body);
    if (!parsed.success) {
      return privateJson({ error: "Invalid announcement fields." }, { status: 400 });
    }
    const [created] = await db
      .insert(announcements)
      .values({
        title: parsed.data.title,
        body: parsed.data.body,
        severity: parsed.data.severity,
        audience: "public",
        isPinned: parsed.data.isPinned,
        createdById: auth.user.id,
        isActive: true,
      })
      .returning();

    await logAudit({
      actor: auth.user,
      action: "announcement.created",
      entityType: "announcement",
      entityId: created.id,
      summary: `Published public announcement: ${created.title}`,
      ipAddress: ip,
    });
    return privateJson({ ok: true, announcement: created }, { status: 201 });
  }

  const parsed = articleSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson(
      { error: "Invalid article fields.", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  if (!isSafeHttpOrLocalUrl(parsed.data.coverImageUrl) || !isSafeHttpOrLocalUrl(parsed.data.videoUrl)) {
    return privateJson({ error: "Media URLs must be safe relative paths or http(s) URLs." }, { status: 400 });
  }

  const branding = await getBrandingSettings();
  const isAdmin = auth.user.roles.some((r) => r === "super_admin" || r === "competition_admin");
  const finalStatus =
    parsed.data.status === "published" && branding.requireNewsApproval && !isAdmin
      ? "pending_review"
      : parsed.data.status;

  if (parsed.data.id) {
    const [updated] = await db
      .update(newsArticles)
      .set({
        title: parsed.data.title,
        excerpt: parsed.data.excerpt,
        content: parsed.data.content,
        category: parsed.data.category,
        coverImageUrl: parsed.data.coverImageUrl || null,
        videoUrl: parsed.data.videoUrl || null,
        matchId: parsed.data.matchId ?? null,
        status: finalStatus,
        isFeatured: parsed.data.isFeatured,
        ...(finalStatus === "published" ? { publishedAt: new Date() } : {}),
        updatedAt: new Date(),
      })
      .where(eq(newsArticles.id, parsed.data.id))
      .returning();

    if (!updated) return privateJson({ error: "Article not found." }, { status: 404 });

    await logAudit({
      actor: auth.user,
      action: "news.updated",
      entityType: "news_article",
      entityId: updated.id,
      summary: `Updated article "${updated.title}" (${updated.status})`,
      ipAddress: ip,
    });
    return privateJson({ ok: true, article: updated });
  }

  const baseSlug = slugify(parsed.data.title) || `article-${Date.now()}`;
  const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;

  const [created] = await db
    .insert(newsArticles)
    .values({
      title: parsed.data.title,
      slug,
      excerpt: parsed.data.excerpt,
      content: parsed.data.content,
      category: parsed.data.category,
      coverImageUrl: parsed.data.coverImageUrl || null,
      videoUrl: parsed.data.videoUrl || null,
      matchId: parsed.data.matchId ?? null,
      authorId: auth.user.id,
      authorName: auth.user.fullName,
      status: finalStatus,
      publishedAt: finalStatus === "published" ? new Date() : null,
      isFeatured: parsed.data.isFeatured,
      isSample: false,
    })
    .returning();

  await logAudit({
    actor: auth.user,
    action: "news.created",
    entityType: "news_article",
    entityId: created.id,
    summary: `Created article "${created.title}" (${created.status})`,
    ipAddress: ip,
  });

  return privateJson({ ok: true, article: created }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["news_editor", "super_admin", "competition_admin"],
    permission: "news.manage",
  });
  if ("error" in auth) return auth.error;

  const id = Number(req.nextUrl.searchParams.get("id") || 0);
  if (!Number.isInteger(id) || id <= 0) {
    return privateJson({ error: "Invalid article ID." }, { status: 400 });
  }

  await db
    .update(newsArticles)
    .set({ status: "archived", updatedAt: new Date() })
    .where(eq(newsArticles.id, id));

  await logAudit({
    actor: auth.user,
    action: "news.archived",
    entityType: "news_article",
    entityId: id,
    summary: `Archived article #${id}`,
    ipAddress: getClientIp(req),
  });
  return privateJson({ ok: true });
}
