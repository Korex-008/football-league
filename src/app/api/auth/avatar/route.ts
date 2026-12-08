import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getClientIp, privateJson, requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { isSafeHttpOrLocalUrl } from "@/lib/utils";

export const dynamic = "force-dynamic";

const schema = z.object({
  avatarUrl: z.string().trim().max(500).nullable(),
});

/** Any signed-in user can set or remove their OWN profile picture. */
export async function POST(req: NextRequest) {
  const auth = await requireApiAuth(req);
  if ("error" in auth) return auth.error;

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !isSafeHttpOrLocalUrl(parsed.data.avatarUrl)) {
    return privateJson({ error: "Invalid picture URL." }, { status: 400 });
  }

  const avatarUrl = parsed.data.avatarUrl && parsed.data.avatarUrl.length > 0 ? parsed.data.avatarUrl : null;

  await db
    .update(users)
    .set({ avatarUrl, updatedAt: new Date() })
    .where(eq(users.id, auth.user.id));

  await logAudit({
    actor: auth.user,
    action: "user.avatar_updated",
    entityType: "user",
    entityId: auth.user.id,
    summary: avatarUrl ? "Updated own profile picture" : "Removed own profile picture",
    ipAddress: getClientIp(req),
  });

  return privateJson({ ok: true, avatarUrl });
}
