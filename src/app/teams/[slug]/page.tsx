import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import {
  teams,
  teamMemberships,
  players,
  standings,
  teamStatistics,
  playerStatistics,
} from "@/db/schema";
import { eq, and, asc } from "drizzle-orm";
import { Download, MapPin, Shield, UserCheck } from "lucide-react";
import { PublicShell } from "@/components/layout/PublicShell";
import { Tilt } from "@/components/motion/Tilt";
import { CinematicPitch } from "@/components/ui/CinematicPitch";
import { StrengthBars } from "@/components/ui/StrengthBars";
import { getTeamTactics } from "@/lib/public-queries";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { FormPills, SamplePill, WorkflowBadge } from "@/components/ui/StatusBadge";
import { MatchCard } from "@/components/ui/MatchCard";
import { QrCodeButton, ShareButton } from "@/components/ui/ShareAndQr";
import { FavouriteTeamButton } from "@/components/public/FavouriteTeamButton";
import { TeamSquadPdfButton } from "@/components/public/TeamSquadPdfButton";
import { getActiveSeasonAndCompetition, getEnrichedMatches } from "@/lib/public-queries";
import { getBrandingSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function TeamProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [team] = await db.select().from(teams).where(eq(teams.slug, slug)).limit(1);
  if (!team) notFound();

  const [branding, ctx, squadRows, teamMatches] = await Promise.all([
    getBrandingSettings(),
    getActiveSeasonAndCompetition(),
    // Strict public fields ONLY — never select dateOfBirth, studentIdNumber, email, or phone!
    db
      .select({
        playerId: players.id,
        publicId: players.publicId,
        fullName: players.fullName,
        primaryPosition: players.primaryPosition,
        preferredFoot: players.preferredFoot,
        heightCm: players.heightCm,
        photoUrl: players.photoUrl,
        registrationStatus: players.registrationStatus,
        jerseyNumber: teamMemberships.jerseyNumber,
        squadRole: teamMemberships.squadRole,
        isSample: players.isSample,
      })
      .from(teamMemberships)
      .innerJoin(players, eq(teamMemberships.playerId, players.id))
      .where(and(eq(teamMemberships.teamId, team.id), eq(teamMemberships.isActive, true)))
      .orderBy(asc(teamMemberships.jerseyNumber)),
    getEnrichedMatches({ teamId: team.id }),
  ]);

  const compId = ctx.primaryCompetition?.id;
  const [standingArr, tStatArr, pStatsArr] = compId
    ? await Promise.all([
        db
          .select()
          .from(standings)
          .where(and(eq(standings.competitionId, compId), eq(standings.teamId, team.id)))
          .limit(1),
        db
          .select()
          .from(teamStatistics)
          .where(and(eq(teamStatistics.competitionId, compId), eq(teamStatistics.teamId, team.id)))
          .limit(1),
        db
          .select()
          .from(playerStatistics)
          .where(
            and(eq(playerStatistics.competitionId, compId), eq(playerStatistics.teamId, team.id))
          ),
      ])
    : [[], [], []];

  const standing = standingArr[0] ?? null;
  const tStat = tStatArr[0] ?? null;
  const pStatMap = new Map(pStatsArr.map((p) => [p.playerId, p]));
  const tactics = await getTeamTactics(team.id);

  const enrichedSquad = squadRows.map((p) => {
    const s = pStatMap.get(p.playerId);
    return {
      ...p,
      appearances: s?.appearances ?? 0,
      goals: s?.goals ?? 0,
      assists: s?.assists ?? 0,
      yellowCards: s?.yellowCards ?? 0,
      redCards: s?.redCards ?? 0,
    };
  });

  const posGroups: Array<{ code: string; title: string }> = [
    { code: "GK", title: "Goalkeepers" },
    { code: "DEF", title: "Defenders" },
    { code: "MID", title: "Midfielders" },
    { code: "FWD", title: "Forwards" },
  ];

  const upcoming = teamMatches.filter(
    (m) => m.status === "scheduled" || m.status === "live" || m.status === "half_time" || m.status === "postponed"
  );
  const completed = [...teamMatches]
    .filter((m) => m.status === "full_time" && (!ctx.activeSeason || m.seasonId === ctx.activeSeason.id))
    .reverse();

  return (
    <PublicShell>
      {/* Team Hero tinted with configured primary & secondary team colours */}
      <section
        className="relative overflow-hidden text-white"
        style={{
          background: `linear-gradient(135deg, ${team.secondaryColor} 0%, #0B1120 55%, ${team.primaryColor}AA 100%)`,
        }}
      >
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <Link href="/teams" className="text-xs font-semibold text-emerald-300 hover:underline">
            ← All Teams
          </Link>
          <div className="mt-5 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-5">
              <TeamBadge
                name={team.name}
                shortName={team.shortName}
                logoUrl={team.logoUrl}
                primaryColor={team.primaryColor}
                secondaryColor={team.secondaryColor}
                size="xl"
                className="animate-pop drop-shadow-2xl"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-xs font-bold">
                    {team.shortName}
                  </span>
                  {standing && (
                    <span className="rounded-md bg-emerald-500/25 px-2 py-0.5 font-mono text-xs font-bold text-emerald-200 ring-1 ring-emerald-400/40">
                      League Pos #{standing.position}
                    </span>
                  )}
                  {team.isSample && <SamplePill className="bg-white/15 text-white" />}
                </div>
                <h1 className="mt-2 font-display text-5xl font-extrabold uppercase leading-[0.9] sm:text-7xl">
                  {team.name.replace(" (Sample)", "")}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-200/90">
                  <span className="inline-flex items-center gap-1">
                    <Shield className="h-3.5 w-3.5 text-emerald-300" />
                    {team.department}
                  </span>
                  {team.homeGround && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-emerald-300" />
                      {team.homeGround}
                    </span>
                  )}
                  {team.foundedYear && <span>Est. {team.foundedYear}</span>}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-xl bg-black/30 px-3 py-1.5 text-[11px]">
                <span className="h-4 w-4 rounded-full ring-2 ring-white" style={{ backgroundColor: team.primaryColor }} title={`Primary: ${team.primaryColor}`} />
                <span className="h-4 w-4 rounded-full ring-2 ring-white" style={{ backgroundColor: team.secondaryColor }} title={`Secondary: ${team.secondaryColor}`} />
                <span className="ml-1 font-mono text-slate-200">Club Colours</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
        {/* Action bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <FavouriteTeamButton slug={team.slug} teamName={team.name} />
            <QrCodeButton path={`/teams/${team.slug}`} label={team.name} sublabel={team.shortName} />
            <ShareButton title={team.name} path={`/teams/${team.slug}`} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/public/exports?type=squad&teamSlug=${encodeURIComponent(team.slug)}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5 text-emerald-600" /> Squad CSV
            </a>
            <TeamSquadPdfButton
              teamName={team.name}
              competitionName={branding.competitionName}
              slug={team.slug}
              squad={enrichedSquad}
            />
          </div>
        </div>

        {/* Summary Stats + Management */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-slate-500">
                Season Performance
              </h2>
              <FormPills form={standing?.form ?? ""} />
            </div>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {[
                { label: "Played", val: standing?.played ?? 0 },
                { label: "Won", val: standing?.won ?? 0, color: "text-emerald-600" },
                { label: "Drawn", val: standing?.drawn ?? 0 },
                { label: "Lost", val: standing?.lost ?? 0, color: "text-rose-600" },
                { label: "Goals", val: `${standing?.goalsFor ?? 0}:${standing?.goalsAgainst ?? 0}` },
                { label: "Clean Sheets", val: standing?.cleanSheets ?? 0 },
              ].map((item) => (
                <div key={item.label} className="rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-950/60">
                  <p className={`font-mono text-lg font-extrabold tabular-nums ${item.color ?? "text-slate-900 dark:text-white"}`}>
                    {item.val}
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-slate-500">{item.label}</p>
                </div>
              ))}
            </div>
            {tStat && (
              <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                <span>Avg Possession: <strong className="font-mono text-slate-900 dark:text-white">{tStat.avgPossession}%</strong></span>
                <span>Total Shots: <strong className="font-mono text-slate-900 dark:text-white">{tStat.totalShots}</strong></span>
                <span>Yellow Cards: <strong className="font-mono text-amber-600">{tStat.yellowCards}</strong></span>
                <span>Red Cards: <strong className="font-mono text-rose-600">{tStat.redCards}</strong></span>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-1.5 font-display text-sm font-extrabold uppercase tracking-wider text-slate-500">
              <UserCheck className="h-4 w-4 text-emerald-600" />
              Team Management
            </h2>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                <dt className="text-slate-500">Head Coach</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">{team.coachName || "To be announced"}</dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                <dt className="text-slate-500">Team Manager</dt>
                <dd className="font-semibold text-slate-900 dark:text-white">{team.managerName || "To be announced"}</dd>
              </div>
            </dl>
            {team.bio && (
              <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {team.bio}
              </p>
            )}
          </div>
        </div>

        {/* Tactics board: angled pitch with rated players, plus team strength */}
        <section>
          <h2 className="mb-4 font-display text-3xl font-extrabold uppercase leading-none text-slate-900 dark:text-white">
            Tactics board
          </h2>
          <div className="grid items-start gap-6 lg:grid-cols-5">
            <div className="lg:col-span-3">
              {tactics.latest ? (
                <CinematicPitch
                  nodes={tactics.latest.starters}
                  teamName={team.name.replace(" (Sample)", "")}
                  formation={tactics.latest.formation}
                  primaryColor={team.primaryColor}
                />
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-14 text-center text-sm text-slate-500 dark:border-white/15 dark:text-slate-400">
                  The starting XI appears here once a lineup is published for a match.
                </div>
              )}
            </div>
            <div className="space-y-5 lg:col-span-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-slate-900/60">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <p className="font-display text-3xl font-extrabold uppercase leading-none text-slate-900 dark:text-white">
                    Team strength
                  </p>
                  <Link
                    href={`/compare?a=${team.slug}`}
                    className="rounded-full bg-amber-300 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-200"
                  >
                    Compare teams
                  </Link>
                </div>
                <StrengthBars
                  color={team.primaryColor}
                  rated={tactics.strength.rated}
                  rows={[
                    { label: "Attack", value: tactics.strength.attack },
                    { label: "Defence", value: tactics.strength.defence },
                    { label: "Results", value: tactics.strength.results },
                  ]}
                />
              </div>
              {tactics.formationUse.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-slate-900/60">
                  <p className="mb-3 text-xs font-semibold text-slate-500 dark:text-slate-400">Formations used</p>
                  <ul className="space-y-2">
                    {tactics.formationUse.slice(0, 4).map((f) => (
                      <li key={f.formation} className="flex items-center justify-between text-sm">
                        <span className="font-display text-2xl font-bold text-slate-900 dark:text-white">{f.formation}</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {f.count} {f.count === 1 ? "match" : "matches"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Squad Roster */}
        <section>
          <h2 className="mb-4 font-display text-lg font-extrabold text-slate-900 dark:text-white">
            Registered Squad ({enrichedSquad.length})
          </h2>
          <div className="space-y-6">
            {posGroups.map((grp) => {
              const members = enrichedSquad.filter((p) => p.primaryPosition === grp.code);
              if (members.length === 0) return null;
              return (
                <div key={grp.code}>
                  <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    {grp.title} ({members.length})
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {members.map((p) => (
                      <Tilt key={p.playerId}>
                      <Link
                        href={`/players/${p.publicId}`}
                        className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 transition hover:border-amber-400/60 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {p.photoUrl ? (
                            <img
                              src={p.photoUrl}
                              alt={p.fullName}
                              loading="lazy"
                              className="h-11 w-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                            />
                          ) : (
                            <div
                              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-extrabold text-white"
                              style={{ backgroundColor: team.primaryColor }}
                            >
                              #{p.jerseyNumber}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-display text-lg font-bold uppercase leading-tight text-slate-900 group-hover:text-amber-600 dark:text-white dark:group-hover:text-amber-200">
                              {p.fullName}
                            </p>
                            <p className="font-mono text-[10px] text-slate-500">
                              {p.publicId} • #{p.jerseyNumber} • {p.squadRole}
                            </p>
                            {p.registrationStatus !== "approved" && (
                              <div className="mt-1">
                                <WorkflowBadge status={p.registrationStatus} />
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="shrink-0 text-right font-mono text-[11px] text-slate-500">
                          <p className="font-bold text-slate-900 dark:text-white">{p.goals}G / {p.assists}A</p>
                          <p>{p.appearances} apps</p>
                        </div>
                      </Link>
                      </Tilt>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Fixtures & Results */}
        <section className="grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="mb-3 font-display text-base font-extrabold text-slate-900 dark:text-white">
              Upcoming &amp; Live Fixtures ({upcoming.length})
            </h2>
            <div className="space-y-3">
              {upcoming.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
                  No upcoming fixtures.
                </p>
              ) : (
                upcoming.map((m) => <MatchCard key={m.id} match={m} />)
              )}
            </div>
          </div>

          <div>
            <h2 className="mb-3 font-display text-base font-extrabold text-slate-900 dark:text-white">
              Completed Results ({completed.length})
            </h2>
            <div className="space-y-3">
              {completed.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500 dark:border-slate-700">
                  No completed matches yet.
                </p>
              ) : (
                completed.map((m) => <MatchCard key={m.id} match={m} />)
              )}
            </div>
          </div>
        </section>
      </div>
    </PublicShell>
  );
}
