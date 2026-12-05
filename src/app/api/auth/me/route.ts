import { NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getCurrentUser, privateJson, requireApiAuth } from "@/lib/auth";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(40).optional().nullable(),
});

export async function GET(req: NextRequest) {
  const user = await getCurrentUser(req);
  if (!user) {
    return privateJson({ authenticated: false, user: null }, { status: 401 });
  }
  return privateJson({ authenticated: true, user });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiAuth(req);
  if ("error" in auth) return auth.error;

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return privateJson({ error: "Invalid profile fields." }, { status: 400 });
  }

  await db
    .update(users)
    .set({
      fullName: parsed.data.fullName,
      phone: parsed.data.phone ?? null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, auth.user.id));

  return privateJson({ ok: true });
}
