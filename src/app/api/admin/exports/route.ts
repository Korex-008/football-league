import { NextRequest } from "next/server";
import { db } from "@/db";
import {
  auditLogs,
  players,
  teams,
  teamMemberships,
  seasons,
  competitions,
  matches,
  standings,
} from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getClientIp, privateJson, requireApiAuth } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { buildCsv } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth(req, {
    roles: ["super_admin", "competition_admin"],
    permission: "admin.exports.all",
    checkCsrf: false,
  });
  if ("error" in auth) return auth.error;

  const type = req.nextUrl.searchParams.get("type") || "players";

  await logAudit({
    actor: auth.user,
    action: "admin.data_exported",
    entityType: "export",
    entityId: type,
    summary: `Exported ${type} report`,
    ipAddress: getClientIp(req),
  });

  if (type === "players") {
    const [pRows, mRows, tRows] = await Promise.all([
      db.select().from(players).orderBy(desc(players.createdAt)),
      db.select().from(teamMemberships).where(eq(teamMemberships.isActive, true)),
      db.select().from(teams),
    ]);
    const tMap = new Map(tRows.map((t) => [t.id, t.name]));
    const mMap = new Map(mRows.map((m) => [m.playerId, m]));

    const csv = buildCsv(
      ["Digital ID", "Full Name", "Position", "Team", "Jersey", "DOB (Private)", "Student ID (Private)", "Status", "Sample"],
      pRows.map((p) => {
        const mem = mMap.get(p.id);
        return [
          p.publicId,
          p.fullName,
          p.primaryPosition,
          mem ? tMap.get(mem.teamId) ?? mem.teamId : "Unassigned",
          mem?.jerseyNumber ?? "",
          p.dateOfBirth ?? "",
          p.studentIdNumber ?? "",
          p.registrationStatus,
          p.isSample ? "YES" : "NO",
        ];
      })
    );
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="ufl-admin-players-${Date.now()}.csv"`,
        "Cache-Control": "no-store, private",
      },
    });
  }

  if (type === "audit") {
    const rows = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(500);
    const csv = buildCsv(
      ["Timestamp", "Actor Email", "Role", "Action", "Entity Type", "Entity ID", "Summary", "IP"],
      rows.map((r) => [
        r.createdAt.toISOString(),
        r.actorEmail ?? "",
        r.actorRole ?? "",
        r.action,
        r.entityType,
        r.entityId ?? "",
        r.summary,
        r.ipAddress ?? "",
      ])
    );
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="ufl-audit-logs-${Date.now()}.csv"`,
        "Cache-Control": "no-store, private",
      },
    });
  }

  if (type === "season_json") {
    const [allSeasons, allComps, allTeams, allMatches, allStandings] = await Promise.all([
      db.select().from(seasons),
      db.select().from(competitions),
      db.select().from(teams),
      db.select().from(matches),
      db.select().from(standings),
    ]);
    return new Response(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          exportedBy: auth.user.email,
          seasons: allSeasons,
          competitions: allComps,
          teams: allTeams,
          matches: allMatches,
          standings: allStandings,
        },
        null,
        2
      ),
      {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="ufl-competition-snapshot-${Date.now()}.json"`,
          "Cache-Control": "no-store, private",
        },
      }
    );
  }

  return privateJson({ error: "Unknown export type." }, { status: 400 });
}
