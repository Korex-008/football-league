import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { matches, supporterInteractions } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { getClientIp, sha256Hex, verifyCsrfOrigin } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const interactSchema = z.object({
  type: z.enum(["prediction", "motm_vote"]),
  matchId: z.number().int().positive(),
  targetKey: z.string().trim().min(1).max(32),
  voterFingerprint: z.string().trim().min(8).max(80),
});

/**
 * Safe, non-betting supporter interaction endpoint (predictions & MOTM voting).
 * Can be queued offline on public devices and replayed with full server-side validation on reconnect.
 */
export async function POST(req: NextRequest) {
  if (!verifyCsrfOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = getClientIp(req);
  const rate = checkRateLimit(`supporter:${ip}`, 40, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Retry in ${rate.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = interactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid vote payload." }, { status: 400 });
  }

  const { type, matchId, targetKey, voterFingerprint } = parsed.data;
  if (type === "prediction" && !["home", "draw", "away"].includes(targetKey)) {
    return NextResponse.json({ error: "Prediction must be home, draw, or away." }, { status: 400 });
  }
  if (type === "motm_vote" && !/^\d+$/.test(targetKey)) {
    return NextResponse.json({ error: "Invalid player selection for MOTM vote." }, { status: 400 });
  }

  const [matchRow] = await db.select({ id: matches.id, status: matches.status }).from(matches).where(eq(matches.id, matchId)).limit(1);
  if (!matchRow) {
    return NextResponse.json({ error: "Match not found." }, { status: 404 });
  }

  const safeFingerprint = sha256Hex(`${voterFingerprint}:${type}:${matchId}`).slice(0, 48);

  await db
    .insert(supporterInteractions)
    .values({
      type,
      matchId,
      targetKey,
      voterFingerprint: safeFingerprint,
    })
    .onConflictDoUpdate({
      target: [
        supporterInteractions.type,
        supporterInteractions.matchId,
        supporterInteractions.voterFingerprint,
      ],
      set: { targetKey },
    });

  const tallies = await db
    .select({
      type: supporterInteractions.type,
      targetKey: supporterInteractions.targetKey,
      count: sql<number>`count(*)::int`,
    })
    .from(supporterInteractions)
    .where(eq(supporterInteractions.matchId, matchId))
    .groupBy(supporterInteractions.type, supporterInteractions.targetKey);

  const predictions = { home: 0, draw: 0, away: 0 };
  const motmVotes: Record<string, number> = {};
  for (const row of tallies) {
    if (row.type === "prediction") {
      if (row.targetKey === "home") predictions.home = row.count;
      if (row.targetKey === "draw") predictions.draw = row.count;
      if (row.targetKey === "away") predictions.away = row.count;
    } else if (row.type === "motm_vote") {
      motmVotes[row.targetKey] = row.count;
    }
  }

  return NextResponse.json(
    { ok: true, predictions, motmVotes },
    { headers: { "Cache-Control": "no-store" } }
  );
}
