import { NextRequest } from "next/server";
import { publicJson } from "@/lib/auth";
import { getMatchCentreData } from "@/lib/public-queries";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const matchId = Number(id);
  if (!Number.isInteger(matchId) || matchId <= 0) {
    return publicJson({ error: "Invalid match ID." }, 0, { status: 400 });
  }

  const data = await getMatchCentreData(matchId);
  if (!data) {
    return publicJson({ error: "Match not found." }, 0, { status: 404 });
  }

  const isLive = data.status === "live" || data.status === "half_time";
  return publicJson(data, isLive ? 5 : 30);
}
