import { NextRequest } from "next/server";
import { getMatchCentreData } from "@/lib/public-queries";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Server-Sent Events (SSE) live match update endpoint.
 * Note: Neon PostgreSQL is a relational database, not a built-in pub/sub realtime engine.
 * This server-driven SSE endpoint queries Postgres politely while connected and closes cleanly
 * after ~50 seconds so serverless hosts (e.g., Vercel) stay healthy and EventSource reconnects
 * automatically. Clients also fall back to low-frequency polling when SSE is unavailable or
 * when Low-Data Mode is active.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const matchId = Number(id);
  if (!Number.isInteger(matchId) || matchId <= 0) {
    return new Response("Invalid match id", { status: 400 });
  }

  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const safeSend = (eventName: string, payload: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`)
          );
        } catch {
          closed = true;
        }
      };

      const sendSnapshot = async (lastHash: string): Promise<{ hash: string; isLive: boolean }> => {
        const data = await getMatchCentreData(matchId);
        if (!data) {
          safeSend("error", { message: "Match not found" });
          return { hash: lastHash, isLive: false };
        }
        const slim = {
          id: data.id,
          status: data.status,
          minute: data.minute,
          homeScore: data.homeScore,
          awayScore: data.awayScore,
          homeHalftimeScore: data.homeHalftimeScore,
          awayHalftimeScore: data.awayHalftimeScore,
          events: data.events,
          statistics: data.statistics,
          predictions: data.predictions,
          motmVotes: data.motmVotes,
          motmPlayer: data.motmPlayer,
          updatedAt: new Date().toISOString(),
        };
        const hash = JSON.stringify({
          s: slim.status,
          m: slim.minute,
          h: slim.homeScore,
          a: slim.awayScore,
          e: slim.events.length,
          st: slim.statistics,
          p: slim.predictions,
          mv: slim.motmVotes,
        });
        if (hash !== lastHash) {
          safeSend("match_update", slim);
        } else if (!closed) {
          try {
            controller.enqueue(encoder.encode(`: heartbeat ${Date.now()}\n\n`));
          } catch {
            closed = true;
          }
        }
        return {
          hash,
          isLive: data.status === "live" || data.status === "half_time",
        };
      };

      req.signal.addEventListener("abort", () => {
        closed = true;
        try {
          controller.close();
        } catch {
          // ignore
        }
      });

      const first = await sendSnapshot("");
      let lastHash = first.hash;

      // If match isn't live, push one snapshot and keep modest wait then close gently
      const maxDurationMs = first.isLive ? 50_000 : 12_000;
      const intervalMs = first.isLive ? 6_000 : 10_000;
      const startedAt = Date.now();

      while (!closed && Date.now() - startedAt < maxDurationMs) {
        await new Promise((r) => setTimeout(r, intervalMs));
        if (closed) break;
        try {
          const next = await sendSnapshot(lastHash);
          lastHash = next.hash;
        } catch {
          break;
        }
      }

      if (!closed) {
        closed = true;
        try {
          controller.enqueue(encoder.encode("event: reconnect\ndata: {}\n\n"));
          controller.close();
        } catch {
          // ignore
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
