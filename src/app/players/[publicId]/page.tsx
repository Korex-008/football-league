import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import {
  players,
  teamMemberships,
  teams,
  seasons,
  competitions,
  playerStatistics,
} from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { Fingerprint, ShieldCheck, Award, Footprints, Ruler } from "lucide-react";
import { PublicShell } from "@/components/layout/PublicShell";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { SamplePill, WorkflowBadge } from "@/components/ui/StatusBadge";
import { QrCodeButton, ShareButton } from "@/components/ui/ShareAndQr";
import { PlayerCard } from "@/components/ui/PlayerCard";
import { Tilt } from "@/components/motion/Tilt";

export const dynamic = "force-dynamic";

export default async function PlayerProfilePage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;

  // STRICT SECURITY: Explicitly select ONLY public profile fields.
  // Private fields (dateOfBirth, studentIdNumber, email, phone, eligibilityNotes) are NEVER exposed publicly.
  const [player] = await db
    .select({
      id: players.id,
      publicId: players.publicId,
      firstName: players.firstName,
      lastName: players.lastName,
      fullName: players.fullName,
      nationality: players.nationality,
      preferredFoot: players.preferredFoot,
      heightCm: players.heightCm,
      primaryPosition: players.primaryPosition,
      secondaryPosition: players.secondaryPosition,
      photoUrl: players.photoUrl,
      registrationStatus: players.registrationStatus,
      isSample: players.isSample,
    })
    .from(players)
    .where(eq(players.publicId, decodeURIComponent(publicId).toUpperCase()))
    .limit(1);

  if (!player) notFound();

  const [memberships, statRows] = await Promise.all([
    db
      .select({
        id: teamMemberships.id,
        jerseyNumber: teamMemberships.jerseyNumber,
        squadRole: teamMemberships.squadRole,
        isActive: teamMemberships.isActive,
        status: teamMemberships.status,
        joinedAt: teamMemberships.joinedAt,
        teamId: teams.id,
        teamName: teams.name,
        teamShortName: teams.shortName,
        teamSlug: teams.slug,
        teamLogoUrl: teams.logoUrl,
        teamPrimaryColor: teams.primaryColor,
        teamSecondaryColor: teams.secondaryColor,
        seasonName: seasons.name,
        seasonStatus: seasons.status,
      })
      .from(teamMemberships)
      .innerJoin(teams, eq(teamMemberships.teamId, teams.id))
      .innerJoin(seasons, eq(teamMemberships.seasonId, seasons.id))
      .where(eq(teamMemberships.playerId, player.id))
      .orderBy(desc(teamMemberships.isActive), desc(seasons.startDate)),
    db
      .select({
        seasonName: seasons.name,
        seasonStatus: seasons.status,
        competitionName: competitions.name,
        teamName: teams.name,
        teamShortName: teams.shortName,
        teamSlug: teams.slug,
        appearances: playerStatistics.appearances,
        starts: playerStatistics.starts,
        minutesPlayed: playerStatistics.minutesPlayed,
        goals: playerStatistics.goals,
        penaltyGoals: playerStatistics.penaltyGoals,
        assists: playerStatistics.assists,
        cleanSheets: playerStatistics.cleanSheets,
        yellowCards: playerStatistics.yellowCards,
        redCards: playerStatistics.redCards,
        motmAwards: playerStatistics.motmAwards,
      })
      .from(playerStatistics)
      .innerJoin(seasons, eq(playerStatistics.seasonId, seasons.id))
      .innerJoin(competitions, eq(playerStatistics.competitionId, competitions.id))
      .innerJoin(teams, eq(playerStatistics.teamId, teams.id))
      .where(eq(playerStatistics.playerId, player.id))
      .orderBy(desc(seasons.startDate)),
  ]);

  const currentMem = memberships.find((m) => m.isActive) ?? memberships[0] ?? null;
  const totals = statRows.reduce(
    (acc, r) => ({
      appearances: acc.appearances + r.appearances,
      goals: acc.goals + r.goals,
      assists: acc.assists + r.assists,
      cleanSheets: acc.cleanSheets + r.cleanSheets,
      yellowCards: acc.yellowCards + r.yellowCards,
      redCards: acc.redCards + r.redCards,
      motmAwards: acc.motmAwards + r.motmAwards,
      minutes: acc.minutes + r.minutesPlayed,
    }),
    { appearances: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, motmAwards: 0, minutes: 0 }
  );

  const accent = currentMem?.teamPrimaryColor ?? "#059669";

  return (
    <PublicShell>
      {/* Digital Player Card Hero */}
      <section
        className="relative overflow-hidden text-white"
        style={{
          background: `linear-gradient(135deg, #0B1120 0%, #0F172A 55%, ${accent}99 100%)`,
        }}
      >
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <Link href="/teams" className="text-emerald-300 hover:underline">
              Teams
            </Link>
            {currentMem && (
              <>
                <span>/</span>
                <Link href={`/teams/${currentMem.teamSlug}`} className="text-emerald-300 hover:underline">
                  {currentMem.teamName.replace(" (Sample)", "")}
                </Link>
              </>
            )}
            <span>/</span>
            <span className="font-mono">{player.publicId}</span>
          </div>

          <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-5">
              <div className="hidden">
              {player.photoUrl ? (
                <img
                  src={player.photoUrl}
                  alt={player.fullName}
                  className="h-24 w-24 rounded-3xl border-2 border-white/80 object-cover shadow-2xl sm:h-28 sm:w-28"
                />
              ) : (
                <div
                  className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-3xl border-2 border-white/40 shadow-2xl sm:h-28 sm:w-28"
                  style={{ backgroundColor: accent }}
                >
                  <span className="font-mono text-3xl font-black text-white">
                    #{currentMem?.jerseyNumber ?? "—"}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-white/80">
                    {player.primaryPosition}
                  </span>
                </div>
              )}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/30">
                    <Fingerprint className="h-3.5 w-3.5" />
                    {player.publicId}
                  </span>
                  <WorkflowBadge status={player.registrationStatus} />
                  {player.isSample && <SamplePill className="bg-white/15 text-white" />}
                </div>
                <h1 className="mt-2 font-display text-5xl font-extrabold uppercase leading-[0.9] sm:text-7xl">
                  {player.fullName}
                </h1>
                {currentMem && (
                  <Link
                    href={`/teams/${currentMem.teamSlug}`}
                    className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-slate-200 hover:text-emerald-300"
                  >
                    <TeamBadge
                      name={currentMem.teamName}
                      shortName={currentMem.teamShortName}
                      logoUrl={currentMem.teamLogoUrl}
                      primaryColor={currentMem.teamPrimaryColor}
                      secondaryColor={currentMem.teamSecondaryColor}
                      size="xs"
                    />
                    <span>
                      {currentMem.teamName.replace(" (Sample)", "")} • #{currentMem.jerseyNumber} •{" "}
                      {currentMem.squadRole}
                    </span>
                  </Link>
                )}
              </div>
            </div>

            <div className="mx-auto shrink-0 sm:mx-0">
              <Tilt>
                <PlayerCard
                  name={player.fullName}
                  position={player.primaryPosition}
                  jerseyNumber={currentMem?.jerseyNumber ?? null}
                  photoUrl={player.photoUrl}
                  teamName={currentMem?.teamName.replace(" (Sample)", "")}
                  teamColor={accent}
                  stats={[
                    { label: "Apps", value: totals.appearances },
                    { label: "Goals", value: totals.goals },
                    { label: "Assists", value: totals.assists },
                    { label: "MOTM", value: totals.motmAwards },
                  ]}
                />
              </Tilt>
              <p className="mx-auto mt-3 max-w-[260px] text-center text-[11px] text-slate-300">
                Numbers on the card come from verified match records.
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Position: <strong>{player.primaryPosition}</strong>
            </span>
            {player.preferredFoot && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
                <Footprints className="h-3.5 w-3.5 text-emerald-600" />
                Foot: <strong>{player.preferredFoot}</strong>
              </span>
            )}
            {player.heightCm && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
                <Ruler className="h-3.5 w-3.5 text-emerald-600" />
                Height: <strong className="font-mono">{player.heightCm} cm</strong>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <QrCodeButton
              path={`/players/${player.publicId}`}
              label={player.fullName}
              sublabel={`Permanent ID: ${player.publicId}`}
            />
            <ShareButton title={`${player.fullName} (${player.publicId})`} path={`/players/${player.publicId}`} />
          </div>
        </div>

        {/* Career Totals Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {[
            { label: "Apps", val: totals.appearances },
            { label: "Goals", val: totals.goals, highlight: "text-emerald-600 dark:text-emerald-400" },
            { label: "Assists", val: totals.assists },
            { label: "Clean Sheets", val: totals.cleanSheets },
            { label: "Yellow", val: totals.yellowCards, highlight: "text-amber-600" },
            { label: "Red", val: totals.redCards, highlight: "text-rose-600" },
            { label: "MOTM", val: totals.motmAwards, icon: Award },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <p className={`font-mono text-2xl font-extrabold tabular-nums ${stat.highlight ?? "text-slate-900 dark:text-white"}`}>
                {stat.val}
              </p>
              <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {stat.label}
              </p>
            </div>
          ))}
        </div>

        {/* Season-by-Season Statistics Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
              Competition &amp; Previous Season Statistics
            </h2>
          </div>
          {statRows.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500">
              No verified match appearances logged yet.
            </p>
          ) : (
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                    <th className="py-3 pl-5 pr-2">Season</th>
                    <th className="px-2 py-3">Competition</th>
                    <th className="px-2 py-3">Team</th>
                    <th className="px-2 py-3 text-center">Apps</th>
                    <th className="px-2 py-3 text-center">Mins</th>
                    <th className="px-2 py-3 text-center">G</th>
                    <th className="px-2 py-3 text-center">A</th>
                    <th className="px-2 py-3 text-center">CS</th>
                    <th className="px-2 py-3 text-center">YC</th>
                    <th className="px-2 py-3 text-center">RC</th>
                    <th className="py-3 pl-2 pr-5 text-center">MOTM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {statRows.map((r, i) => (
                    <tr key={`${r.seasonName}-${r.competitionName}-${i}`}>
                      <td className="py-3 pl-5 pr-2 font-semibold text-slate-900 dark:text-white">
                        {r.seasonName}
                      </td>
                      <td className="px-2 py-3 text-slate-600 dark:text-slate-300">
                        {r.competitionName}
                      </td>
                      <td className="px-2 py-3">
                        <Link href={`/teams/${r.teamSlug}`} className="font-semibold text-emerald-600 hover:underline">
                          {r.teamShortName}
                        </Link>
                      </td>
                      <td className="px-2 py-3 text-center font-mono">{r.appearances}</td>
                      <td className="px-2 py-3 text-center font-mono text-slate-500">{r.minutesPlayed}</td>
                      <td className="px-2 py-3 text-center font-mono font-bold text-emerald-600">{r.goals}</td>
                      <td className="px-2 py-3 text-center font-mono font-bold">{r.assists}</td>
                      <td className="px-2 py-3 text-center font-mono">{r.cleanSheets}</td>
                      <td className="px-2 py-3 text-center font-mono text-amber-600">{r.yellowCards}</td>
                      <td className="px-2 py-3 text-center font-mono text-rose-600">{r.redCards}</td>
                      <td className="py-3 pl-2 pr-5 text-center font-mono">{r.motmAwards}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Registration & Transfer History */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white mb-3">
            Club Registration &amp; Transfer History
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {memberships.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                <div className="flex items-center gap-3">
                  <TeamBadge
                    name={m.teamName}
                    shortName={m.teamShortName}
                    logoUrl={m.teamLogoUrl}
                    primaryColor={m.teamPrimaryColor}
                    secondaryColor={m.teamSecondaryColor}
                    size="sm"
                  />
                  <div>
                    <Link href={`/teams/${m.teamSlug}`} className="font-bold text-slate-900 hover:text-emerald-600 dark:text-white">
                      {m.teamName}
                    </Link>
                    <p className="text-[11px] text-slate-500">
                      {m.seasonName} • Jersey #{m.jerseyNumber} • {m.squadRole}
                    </p>
                  </div>
                </div>
                <WorkflowBadge status={m.isActive ? m.status : m.status === "transferred" ? "transferred" : "archived"} />
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11px] text-slate-500">
            Privacy Notice: Private verification identifiers (student number, date of birth, contact details) are strictly restricted to authorised administrators and excluded from public pages.
          </p>
        </section>
      </div>
    </PublicShell>
  );
}
