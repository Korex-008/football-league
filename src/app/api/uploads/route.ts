import { NextRequest } from "next/server";
import crypto from "crypto";
import path from "path";
import { mkdir, writeFile } from "fs/promises";
import { db } from "@/db";
import { mediaAssets } from "@/db/schema";
import { desc } from "drizzle-orm";
import { getClientIp, privateJson, requireApiAuth } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const MAX_BYTES = 3 * 1024 * 1024; // 3 MB

function detectImageType(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { mime: "image/png", ext: "png" };
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["super_admin", "competition_admin", "news_editor", "coach", "team_manager"],
    checkCsrf: false,
  });
  if ("error" in auth) return auth.error;

  const rows = await db
    .select()
    .from(mediaAssets)
    .orderBy(desc(mediaAssets.createdAt))
    .limit(100);

  return privateJson({ assets: rows });
}

/**
 * Secure image upload endpoint.
 * Validates MIME + binary magic bytes, enforces max size (3 MB), never writes SVG (XSS risk),
 * never stores binary image files in PostgreSQL (only URL + metadata are stored in media_assets).
 */
export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["super_admin", "competition_admin", "news_editor", "coach", "team_manager", "match_official"],
  });
  if ("error" in auth) return auth.error;

  const ip = getClientIp(req);
  const rate = checkRateLimit(`upload:${auth.user.id}`, 25, 10 * 60 * 1000);
  if (!rate.allowed) {
    return privateJson(
      { error: `Upload rate limit reached. Try again in ${rate.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return privateJson({ error: "Expected multipart/form-data upload." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return privateJson({ error: "Missing image file field 'file'." }, { status: 400 });
  }

  if (file.size === 0 || file.size > MAX_BYTES) {
    return privateJson(
      { error: "Image must be between 1 byte and 3 MB." },
      { status: 400 }
    );
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const detected = detectImageType(bytes);
  if (!detected) {
    return privateJson(
      { error: "Unsupported or invalid image signature. Only JPEG, PNG, and WEBP are allowed." },
      { status: 400 }
    );
  }

  const rawCategory = String(formData.get("category") || "gallery");
  const allowedCategories = new Set([
    "team_logo",
    "player_photo",
    "profile_photo",
    "news_cover",
    "gallery",
    "highlight_thumb",
  ]);
  const category = allowedCategories.has(rawCategory) ? rawCategory : "gallery";
  const altText = String(formData.get("altText") || "").trim().slice(0, 180);
  const safeOriginalName = path.basename(file.name || `upload.${detected.ext}`).slice(0, 120);
  const fileName = `${category}-${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${detected.ext}`;

  let publicUrl = `/uploads/${fileName}`;
  let storageProvider = "local";

  // Optional Vercel Blob storage in serverless production when BLOB_READ_WRITE_TOKEN is configured
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (blobToken) {
    try {
      const uploadRes = await fetch(
        `https://blob.vercel-storage.com/ufl/${encodeURIComponent(fileName)}`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${blobToken}`,
            "Content-Type": detected.mime,
            "x-content-type": detected.mime,
            "x-add-random-suffix": "1",
          },
          body: bytes,
        }
      );
      if (!uploadRes.ok) {
        return privateJson({ error: "External image storage upload failed." }, { status: 502 });
      }
      const payload = (await uploadRes.json()) as { url?: string };
      if (!payload.url) {
        return privateJson({ error: "External image storage did not return a URL." }, { status: 502 });
      }
      publicUrl = payload.url;
      storageProvider = "vercel_blob";
    } catch {
      return privateJson({ error: "Failed to reach external image storage." }, { status: 502 });
    }
  } else {
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });
    await writeFile(path.join(uploadDir, fileName), bytes);
  }

  const [asset] = await db
    .insert(mediaAssets)
    .values({
      fileName,
      originalName: safeOriginalName,
      mimeType: detected.mime,
      sizeBytes: bytes.length,
      storageProvider,
      url: publicUrl,
      altText,
      category,
      uploadedById: auth.user.id,
      approvalStatus: auth.user.roles.some((r) =>
        ["super_admin", "competition_admin", "news_editor"].includes(r)
      )
        ? "approved"
        : "pending",
    })
    .returning();

  await logAudit({
    actor: auth.user,
    action: "media.uploaded",
    entityType: "media_asset",
    entityId: asset.id,
    summary: `Uploaded ${detected.mime} image (${Math.round(bytes.length / 1024)} KB) to ${storageProvider}`,
    ipAddress: ip,
  });

  return privateJson({ ok: true, asset }, { status: 201 });
}
