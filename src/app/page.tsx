import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Trophy,
  Users,
  BarChart3,
  Newspaper,
  Megaphone,
  Award,
  Sparkles,
  Archive,
  Heart,
} from "lucide-react";
import { db } from "@/db";
import { newsArticles, teams } from "@/db/schema";
import { eq, desc, asc } from "drizzle-orm";
import { PublicShell } from "@/components/layout/PublicShell";
import { HomeHeroScoreboard } from "@/components/public/HomeHeroScoreboard";
import { MatchCard } from "@/components/ui/MatchCard";
import { TeamBadge } from "@/components/ui/TeamBadge";
import { FormPills, SamplePill } from "@/components/ui/StatusBadge";
import { getBrandingSettings } from "@/lib/settings";
import {
  getActiveSeasonAndCompetition,
  getEnrichedMatches,
  getPlayerLeaderboards,
  getPublicAnnouncements,
  getStandingsForCompetition,
} from "@/lib/public-queries";
import { formatShortDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [branding, ctx, publicAnnouncements, activeTeams, latestNews] = await Promise.all([
    getBrandingSettings(),
    getActiveSeasonAndCompetition(),
    getPublicAnnouncements(4),
    db.select().from(teams).where(eq(teams.status, "active")).orderBy(asc(teams.name)),
    db
      .select()
      .from(newsArticles)
      .where(eq(newsArticles.status, "published"))
      .orderBy(desc(newsArticles.isFeatured), desc(newsArticles.publishedAt))
      .limit(4),
  ]);

  const compId = ctx.primaryCompetition?.id;
  const [allMatches, tableRows, leaderboards] = compId
    ? await Promise.all([
        getEnrichedMatches({ competitionId: compId }),
        getStandingsForCompetition(compId),
        getPlayerLeaderboards(compId, 5),
      ])
    : [
        [],
        [],
        { topScorers: [], topAssists: [], cleanSheets: [], appearances: [], discipline: [], all: [] },
      ];

  const liveMatches = allMatches.filter((m) => m.status === "live" || m.status === "half_time");
  const upcomingMatches = allMatches
    .filter((m) => m.status === "scheduled" || m.status === "postponed")
    .slice(0, 4);
  const completedMatches = allMatches.filter((m) => m.status === "full_time");
  const recentResults = [...completedMatches].reverse().slice(0, 4);
  const totalGoals = completedMatches.reduce((acc, m) => acc + m.homeScore + m.awayScore, 0);

  const heroMatch =
    liveMatches[0] ??
    allMatches.find((m) => m.isFeatured && m.status === "scheduled") ??
    upcomingMatches[0] ??
    recentResults[0] ??
    null;

  return (
    <PublicShell>
      {/* 1. Live Broadcast Stadium Hero */}
      <HomeHeroScoreboard
        competitionName={branding.competitionName}
        seasonName={ctx.activeSeason?.name ?? "Season Configurable"}
        departmentName={branding.departmentName}
        tagline={branding.tagline}
        showSampleBanner={branding.showSampleBanner}
        heroMatch={heroMatch}
        totalTeams={activeTeams.length}
        totalCompleted={completedMatches.length}
        totalGoals={totalGoals}
        liveCount={liveMatches.length}
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* 2. Quick Competition Navigation Strip */}
        <section aria-label="Quick navigation" className="-mt-5 relative z-10">
          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-6">
            {[
              { href: "/fixtures", label: "Fixtures", icon: Calendar },
              { href: "/standings", label: "Standings", icon: Trophy },
              { href: "/teams", label: "Teams", icon: Users },
              { href: "/statistics", label: "Statistics", icon: BarChart3 },
              { href: "/news", label: "News", icon: Newspaper },
              { href: "/supporters", label: "Supporters", icon: Heart },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-center text-xs font-semibold text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-700 dark:text-slate-200 dark:hover:bg-emerald-500/10 dark:hover:text-emerald-300 sm:flex-row"
                >
                  <Icon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* 3. Official Announcements Bar */}
        {publicAnnouncements.length > 0 && (
          <section className="mt-6" aria-label="Important competition updates">
            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/25">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                    <Megaphone className="h-4 w-4" />
                  </div>
                  <div className="text-xs">
                    <p className="font-display font-bold text-slate-900 dark:text-white">
                      {publicAnnouncements[0].title}
                    </p>
                    <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                      {publicAnnouncements[0].body}
                    </p>
                  </div>
                </div>
                <Link
                  href="/news?category=announcement"
                  className="shrink-0 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  All updates ({publicAnnouncements.length}) →
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* 4. Primary Split Grid: Fixtures/Results + Standings Preview */}
        <section className="mt-10 grid gap-8 lg:grid-cols-12">
          {/* Left 7 columns: Upcoming Fixtures & Recent Results */}
          <div className="space-y-8 lg:col-span-7">
            {liveMatches.length > 0 && (
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-slate-900 dark:text-white">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-600 animate-live-dot" />
                    Active Live Matches
                  </h2>
                  <Link
                    href="/fixtures?status=live"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
                  >
                    Watch live <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div className="grid gap-3">
                  {liveMatches.map((m) => (
                    <MatchCard key={m.id} match={m} />
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                  Upcoming Fixtures
                </h2>
                <Link
                  href="/fixtures?status=upcoming"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
                >
                  Full schedule <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {upcomingMatches.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500 dark:border-slate-700">
                  No upcoming fixtures scheduled yet.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {upcomingMatches.map((m) => (
                    <MatchCard key={m.id} match={m} />
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                  Recent Results
                </h2>
                <Link
                  href="/fixtures?status=results"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
                >
                  All results <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {recentResults.map((m) => (
                  <MatchCard key={m.id} match={m} />
                ))}
              </div>
            </div>
          </div>

          {/* Right 5 columns: League Standings Preview */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                    League Standings
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {ctx.primaryCompetition?.name ?? "Auto-calculated table"}
                  </p>
                </div>
                <Link
                  href="/standings"
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Full Table <ArrowRight className="h-3 w-3" />
                </Link>
              </div>

              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                      <th className="py-2.5 pl-4 pr-2">#</th>
                      <th className="px-2 py-2.5">Team</th>
                      <th className="px-2 py-2.5 text-center">P</th>
                      <th className="px-2 py-2.5 text-center">GD</th>
                      <th className="px-2 py-2.5 text-center">Pts</th>
                      <th className="hidden py-2.5 pl-2 pr-4 text-right sm:table-cell">Form</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {tableRows.slice(0, 8).map((row) => (
                      <tr
                        key={row.id}
                        className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      >
                        <td className="relative py-3 pl-4 pr-2 font-mono font-bold text-slate-700 dark:text-slate-300">
                          {row.zone === "qualification" && (
                            <span
                              className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r bg-emerald-500"
                              title="Qualification zone"
                            />
                          )}
                          {row.zone === "relegation" && (
                            <span
                              className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r bg-rose-500"
                              title="Elimination / Relegation zone"
                            />
                          )}
                          {row.position}
                        </td>
                        <td className="px-2 py-3">
                          <Link
                            href={`/teams/${row.teamSlug}`}
                            className="flex items-center gap-2 font-semibold text-slate-900 hover:text-emerald-600 dark:text-white dark:hover:text-emerald-400"
                          >
                            <TeamBadge
                              name={row.teamName}
                              shortName={row.teamShortName}
                              logoUrl={row.teamLogoUrl}
                              primaryColor={row.teamPrimaryColor}
                              secondaryColor={row.teamSecondaryColor}
                              size="xs"
                            />
                            <span className="truncate max-w-[130px]">
                              {row.teamName.replace(" (Sample)", "")}
                            </span>
                          </Link>
                        </td>
                        <td className="px-2 py-3 text-center font-mono text-slate-600 dark:text-slate-300">
                          {row.played}
                        </td>
                        <td
                          className={`px-2 py-3 text-center font-mono font-medium ${
                            row.goalDifference > 0
                              ? "text-emerald-600 dark:text-emerald-400"
                              : row.goalDifference < 0
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-slate-500"
                          }`}
                        >
                          {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                        </td>
                        <td className="px-2 py-3 text-center font-mono font-extrabold text-slate-900 dark:text-white">
                          {row.points}
                        </td>
                        <td className="hidden py-3 pl-2 pr-4 text-right sm:table-cell">
                          <FormPills form={row.form} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 px-4 py-3 text-[10px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-1.5 rounded-sm bg-emerald-500" />
                  Top {ctx.primaryCompetition?.qualificationSpots ?? 4} Qualification
                </span>
                {(ctx.primaryCompetition?.relegationSpots ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-1.5 rounded-sm bg-rose-500" />
                    Bottom {ctx.primaryCompetition?.relegationSpots} Elimination
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 5. Standout Players: Golden Boot & Assist Leaders */}
        <section className="mt-12 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <Award className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                    Golden Boot Leaders
                  </h2>
                  <p className="text-[11px] text-slate-500">Top goalscorers (verified matches)</p>
                </div>
              </div>
              <Link href="/statistics" className="text-xs font-semibold text-emerald-600 hover:underline">
                View all →
              </Link>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {leaderboards.topScorers.map((p, idx) => (
                <Link
                  key={`${p.playerId}-${p.teamId}`}
                  href={`/players/${p.publicId}`}
                  className="flex items-center justify-between gap-3 py-2.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 rounded-lg px-2 transition"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold ${
                        idx === 0
                          ? "bg-amber-500 text-white"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {p.fullName}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {p.teamName.replace(" (Sample)", "")} •{" "}
                        <span className="font-mono">{p.publicId}</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-lg font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {p.goals}
                    </p>
                    <p className="text-[10px] text-slate-400">{p.appearances} apps</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                    Playmakers &amp; Assists
                  </h2>
                  <p className="text-[11px] text-slate-500">Leading assist providers</p>
                </div>
              </div>
              <Link href="/statistics" className="text-xs font-semibold text-emerald-600 hover:underline">
                View all →
              </Link>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {leaderboards.topAssists.map((p, idx) => (
                <Link
                  key={`${p.playerId}-${p.teamId}`}
                  href={`/players/${p.publicId}`}
                  className="flex items-center justify-between gap-3 py-2.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 rounded-lg px-2 transition"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold ${
                        idx === 0
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {p.fullName}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {p.teamName.replace(" (Sample)", "")} •{" "}
                        <span className="font-mono">{p.publicId}</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
                      {p.assists}
                    </p>
                    <p className="text-[10px] text-slate-400">{p.goals} goals</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Featured Teams Grid */}
        <section className="mt-12">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                Registered Teams
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configurable university clubs, badges, colours &amp; squad rosters
              </p>
            </div>
            <Link
              href="/teams"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline"
            >
              All teams <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {activeTeams.slice(0, 8).map((team) => {
              const standing = tableRows.find((r) => r.teamId === team.id);
              return (
                <Link
                  key={team.id}
                  href={`/teams/${team.slug}`}
                  className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-emerald-500/60 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div
                    className="absolute inset-x-0 top-0 h-1.5"
                    style={{ backgroundColor: team.primaryColor }}
                  />
                  <div className="flex items-center justify-between">
                    <TeamBadge
                      name={team.name}
                      shortName={team.shortName}
                      logoUrl={team.logoUrl}
                      primaryColor={team.primaryColor}
                      secondaryColor={team.secondaryColor}
                      size="md"
                    />
                    {standing && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        #{standing.position}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-3 truncate font-display text-sm font-bold text-slate-900 group-hover:text-emerald-700 dark:text-white dark:group-hover:text-emerald-400">
                    {team.name.replace(" (Sample)", "")}
                  </h3>
                  <div className="mt-1 flex items-center justify-between gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="truncate">{team.shortName}</span>
                    {team.isSample && <SamplePill />}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* 7. Latest News & Media Editorial Cards */}
        <section className="mt-12">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                Latest News &amp; Media
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Match reports, previews, official announcements &amp; interviews
              </p>
            </div>
            <Link
              href="/news"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline"
            >
              Newsroom <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {latestNews.map((art) => (
              <Link
                key={art.id}
                href={`/news/${art.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
                  {art.coverImageUrl ? (
                    <img
                      src={art.coverImageUrl}
                      alt={art.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-gradient-to-br from-slate-900 to-emerald-950 text-emerald-400">
                      <Newspaper className="h-8 w-8" />
                    </div>
                  )}
                  <span className="absolute left-3 top-3 rounded-full bg-slate-950/80 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300 backdrop-blur">
                    {art.category}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{art.publishedAt ? formatShortDate(art.publishedAt) : "Recent"}</span>
                    {art.isSample && <SamplePill />}
                  </div>
                  <h3 className="mt-1.5 line-clamp-2 font-display text-sm font-bold leading-snug text-slate-900 group-hover:text-emerald-700 dark:text-white dark:group-hover:text-emerald-400">
                    {art.title.replace(" (Sample)", "")}
                  </h3>
                  <p className="mt-2 line-clamp-2 flex-1 text-xs text-slate-600 dark:text-slate-400">
                    {art.excerpt}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* 8. Archive & Supporter Callout Row */}
        <section className="mt-12 grid gap-4 md:grid-cols-2">
          <Link
            href="/archives"
            className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-emerald-500/60 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-emerald-400">
                <Archive className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Season Archives &amp; Past Winners
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Browse historical standings, past champions &amp; player records across seasons.
                </p>
              </div>
            </div>
            <ArrowRight className="h-5 w-5 text-slate-400 transition group-hover:translate-x-1 group-hover:text-emerald-600" />
          </Link>

          <Link
            href="/supporters"
            className="group flex items-center justify-between rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-[#0B1120] to-emerald-950 p-6 text-white transition hover:shadow-lg"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30">
                <Heart className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold">
                  Supporter Hub &amp; Offline Sync
                </h3>
                <p className="text-xs text-slate-300">
                  Follow your favourite team, save fixture reminders (.ics) &amp; download printable tables.
                </p>
              </div>
            </div>
            <ArrowRight className="h-5 w-5 text-emerald-300 transition group-hover:translate-x-1" />
          </Link>
        </section>
      </div>
    </PublicShell>
  );
}
