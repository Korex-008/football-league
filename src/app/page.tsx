import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Newspaper,
  Megaphone,
  Archive,
  Heart,
  Users,
} from "lucide-react";
import { db } from "@/db";
import { newsArticles, teams } from "@/db/schema";
import { eq, desc, asc } from "drizzle-orm";
import { PublicShell } from "@/components/layout/PublicShell";
import { Reveal } from "@/components/motion/Reveal";
import { Tilt } from "@/components/motion/Tilt";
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

function SectionHead({
  title,
  sub,
  href,
  cta,
}: {
  title: string;
  sub?: string;
  href?: string;
  cta?: string;
}) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="font-display text-3xl font-extrabold uppercase leading-none text-slate-900 dark:text-white sm:text-4xl">
          {title}
        </h2>
        {sub && <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{sub}</p>}
      </div>
      {href && cta && (
        <Link
          href={href}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-300 px-3.5 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-amber-400 hover:text-amber-600 dark:border-white/15 dark:text-slate-200 dark:hover:border-amber-300/70 dark:hover:text-amber-200"
        >
          {cta} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-10 text-center text-sm text-slate-500 dark:border-white/15 dark:text-slate-400">
      {children}
    </div>
  );
}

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

  const tickerItems = [...recentResults, ...upcomingMatches].slice(0, 8);
  const boards = [
    {
      key: "goals",
      title: "Golden Boot",
      unit: "goals",
      rows: leaderboards.topScorers.map((p) => ({
        id: `${p.playerId}-${p.teamId}`,
        publicId: p.publicId,
        name: p.fullName,
        team: p.teamName.replace(" (Sample)", ""),
        value: p.goals,
        extra: `${p.appearances} apps`,
      })),
    },
    {
      key: "assists",
      title: "Playmakers",
      unit: "assists",
      rows: leaderboards.topAssists.map((p) => ({
        id: `${p.playerId}-${p.teamId}`,
        publicId: p.publicId,
        name: p.fullName,
        team: p.teamName.replace(" (Sample)", ""),
        value: p.assists,
        extra: `${p.goals} goals`,
      })),
    },
  ];
  const [leadStory, ...otherStories] = latestNews;

  return (
    <PublicShell>
      {/* Hero */}
      <HomeHeroScoreboard
        competitionName={branding.competitionName}
        seasonName={ctx.activeSeason?.name ?? "Current season"}
        departmentName={branding.departmentName}
        tagline={branding.tagline}
        showSampleBanner={branding.showSampleBanner}
        heroMatch={heroMatch}
        totalTeams={activeTeams.length}
        totalCompleted={completedMatches.length}
        totalGoals={totalGoals}
        liveCount={liveMatches.length}
      />

      {/* Results ticker */}
      {tickerItems.length > 0 && (
        <div className="ticker-wrap overflow-hidden border-y border-white/10 bg-slate-900">
          <div className="ticker-track gap-3 py-3 pl-3">
            {[...tickerItems, ...tickerItems].map((m, i) => {
              const played = m.status === "full_time" || m.status === "live" || m.status === "half_time";
              return (
                <Link
                  key={`${m.id}-${i}`}
                  href={`/matches/${m.id}`}
                  aria-hidden={i >= tickerItems.length ? true : undefined}
                  tabIndex={i >= tickerItems.length ? -1 : undefined}
                  className="flex shrink-0 items-center gap-3 rounded-lg bg-white/5 px-4 py-2 text-sm text-slate-200 ring-1 ring-white/10 transition hover:bg-white/10"
                >
                  <span className="font-semibold">{m.homeTeam.shortName}</span>
                  <span className="score-numeral text-xl text-amber-300">
                    {played ? `${m.homeScore} - ${m.awayScore}` : "vs"}
                  </span>
                  <span className="font-semibold">{m.awayTeam.shortName}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Announcement */}
        {publicAnnouncements.length > 0 && (
          <section className="mt-8" aria-label="Important competition updates">
            <div className="flex flex-col gap-3 rounded-2xl border border-amber-300/40 bg-amber-50 p-4 dark:border-amber-300/25 dark:bg-amber-300/[0.07] sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-300 text-slate-950">
                  <Megaphone className="h-4 w-4" />
                </span>
                <div className="text-sm">
                  <p className="font-bold text-slate-900 dark:text-white">{publicAnnouncements[0].title}</p>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-300">{publicAnnouncements[0].body}</p>
                </div>
              </div>
              <Link
                href="/news?category=announcement"
                className="shrink-0 text-sm font-semibold text-amber-700 hover:underline dark:text-amber-200"
              >
                All updates ({publicAnnouncements.length})
              </Link>
            </div>
          </section>
        )}

        {/* Matches + table */}
        <Reveal>
        <section className="mt-12 grid gap-10 lg:grid-cols-12">
          <div className="space-y-12 lg:col-span-7">
            {liveMatches.length > 0 && (
              <div>
                <SectionHead title="Live now" sub="Scores update as they happen" href="/fixtures?status=live" cta="Watch live" />
                <div className="grid gap-3">
                  {liveMatches.map((m) => (
                    <MatchCard key={m.id} match={m} />
                  ))}
                </div>
              </div>
            )}

            <div>
              <SectionHead title="Next up" sub="Upcoming fixtures" href="/fixtures?status=upcoming" cta="Full schedule" />
              {upcomingMatches.length === 0 ? (
                <Empty>No fixtures scheduled yet. Check back once the draw is made.</Empty>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {upcomingMatches.map((m) => (
                    <MatchCard key={m.id} match={m} />
                  ))}
                </div>
              )}
            </div>

            <div>
              <SectionHead title="Results" sub="Latest full-time scores" href="/fixtures?status=results" cta="All results" />
              {recentResults.length === 0 ? (
                <Empty>No results yet. Full-time scores will appear here.</Empty>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {recentResults.map((m) => (
                    <MatchCard key={m.id} match={m} />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* League table, always a dark broadcast graphic */}
          <aside className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-slate-950 text-white shadow-2xl shadow-slate-950/30 lg:sticky lg:top-24">
              <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-gradient-to-r from-emerald-900/70 to-slate-950 px-5 py-4">
                <div className="min-w-0">
                  <h2 className="font-display text-3xl font-extrabold uppercase leading-none">League table</h2>
                  <p className="mt-1 truncate text-sm text-slate-400">
                    {ctx.primaryCompetition?.name ?? "Updates after every result"}
                  </p>
                </div>
                <Link
                  href="/standings"
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-300 px-3.5 py-1.5 text-sm font-bold text-slate-950 transition hover:bg-amber-200"
                >
                  Full table <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {tableRows.length === 0 ? (
                <div className="px-6 py-12 text-center text-sm text-slate-400">
                  The table fills in after the first full-time result.
                </div>
              ) : (
                <div className="overflow-x-auto scrollbar-thin">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-white/10 text-xs font-semibold text-slate-400">
                        <th className="py-2.5 pl-5 pr-2">#</th>
                        <th className="px-2 py-2.5">Team</th>
                        <th className="px-2 py-2.5 text-center">P</th>
                        <th className="px-2 py-2.5 text-center">GD</th>
                        <th className="px-2 py-2.5 text-center">Pts</th>
                        <th className="hidden py-2.5 pl-2 pr-5 text-right sm:table-cell">Form</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {tableRows.slice(0, 8).map((row) => (
                        <tr key={row.id} className="transition-colors hover:bg-white/[0.04]">
                          <td className="relative py-3 pl-5 pr-2 font-bold tabular-nums text-slate-300">
                            {row.zone === "qualification" && (
                              <span className="absolute inset-y-1.5 left-0 w-1 rounded-r bg-emerald-400" title="Qualification zone" />
                            )}
                            {row.zone === "relegation" && (
                              <span className="absolute inset-y-1.5 left-0 w-1 rounded-r bg-rose-500" title="Elimination zone" />
                            )}
                            {row.position}
                          </td>
                          <td className="px-2 py-3">
                            <Link
                              href={`/teams/${row.teamSlug}`}
                              className="flex items-center gap-2.5 font-semibold text-white hover:text-amber-200"
                            >
                              <TeamBadge
                                name={row.teamName}
                                shortName={row.teamShortName}
                                logoUrl={row.teamLogoUrl}
                                primaryColor={row.teamPrimaryColor}
                                secondaryColor={row.teamSecondaryColor}
                                size="xs"
                              />
                              <span className="max-w-[140px] truncate">{row.teamName.replace(" (Sample)", "")}</span>
                            </Link>
                          </td>
                          <td className="px-2 py-3 text-center tabular-nums text-slate-300">{row.played}</td>
                          <td
                            className={`px-2 py-3 text-center font-medium tabular-nums ${
                              row.goalDifference > 0
                                ? "text-emerald-400"
                                : row.goalDifference < 0
                                ? "text-rose-400"
                                : "text-slate-400"
                            }`}
                          >
                            {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                          </td>
                          <td className="px-2 py-3 text-center text-lg font-extrabold tabular-nums text-amber-300">
                            {row.points}
                          </td>
                          <td className="hidden py-3 pl-2 pr-5 text-right sm:table-cell">
                            <FormPills form={row.form} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-white/10 px-5 py-3 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-3 w-1 rounded-sm bg-emerald-400" />
                  Top {ctx.primaryCompetition?.qualificationSpots ?? 4} qualify
                </span>
                {(ctx.primaryCompetition?.relegationSpots ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-1 rounded-sm bg-rose-500" />
                    Bottom {ctx.primaryCompetition?.relegationSpots} eliminated
                  </span>
                )}
              </div>
            </div>
          </aside>
        </section>
        </Reveal>

        {/* Leaders */}
        <Reveal>
        <section className="mt-16">
          <SectionHead title="Player leaders" sub="Verified match data only" href="/statistics" cta="All stats" />
          <div className="grid gap-5 md:grid-cols-2">
            {boards.map((board) => {
              const lead = board.rows[0];
              return (
                <div
                  key={board.key}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900/60"
                >
                  {lead ? (
                    <>
                      <Link
                        href={`/players/${lead.publicId}`}
                        className="relative flex items-end justify-between gap-4 overflow-hidden bg-gradient-to-br from-emerald-800 via-emerald-900 to-slate-950 p-6 text-white"
                      >
                        <div className="pitch-stripes pointer-events-none absolute inset-0" aria-hidden="true" />
                        <div className="relative min-w-0">
                          <p className="text-sm font-semibold text-amber-200">{board.title}</p>
                          <p className="mt-2 truncate font-display text-3xl font-extrabold uppercase leading-none">
                            {lead.name}
                          </p>
                          <p className="mt-1.5 truncate text-sm text-emerald-100/80">{lead.team}</p>
                        </div>
                        <div className="relative text-right">
                          <p className="score-numeral text-7xl text-amber-300">{lead.value}</p>
                          <p className="text-xs text-emerald-100/80">{board.unit}</p>
                        </div>
                      </Link>
                      <div className="divide-y divide-slate-100 px-2 py-2 dark:divide-white/5">
                        {board.rows.slice(1).map((r, idx) => (
                          <Link
                            key={r.id}
                            href={`/players/${r.publicId}`}
                            className="flex items-center justify-between gap-3 rounded-lg px-3 py-3 transition hover:bg-slate-50 dark:hover:bg-white/5"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="w-5 text-center text-sm font-bold tabular-nums text-slate-400">
                                {idx + 2}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{r.name}</p>
                                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{r.team}</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="score-numeral text-3xl text-slate-900 dark:text-white">{r.value}</p>
                              <p className="text-xs text-slate-400">{r.extra}</p>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="p-10 text-center">
                      <p className="font-display text-2xl font-bold uppercase text-slate-900 dark:text-white">
                        {board.title}
                      </p>
                      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                        Leaders appear after the first verified match.
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
        </Reveal>

        {/* Teams */}
        <Reveal>
        <section className="mt-16">
          <SectionHead title="The clubs" sub="Every team in the competition" href="/teams" cta="All teams" />
          {activeTeams.length === 0 ? (
            <Empty>No teams registered yet.</Empty>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {activeTeams.slice(0, 8).map((team) => {
                const standing = tableRows.find((r) => r.teamId === team.id);
                return (
                  <Tilt key={team.id}>
                  <Link
                    href={`/teams/${team.slug}`}
                    className="group relative block overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:shadow-xl dark:border-white/10 dark:bg-slate-900/60"
                  >
                    <div
                      className="relative flex h-28 items-center justify-center"
                      style={{
                        background: `linear-gradient(135deg, ${team.primaryColor} 0%, ${team.secondaryColor} 100%)`,
                      }}
                    >
                      <div className="pitch-stripes absolute inset-0" aria-hidden="true" />
                      <TeamBadge
                        name={team.name}
                        shortName={team.shortName}
                        logoUrl={team.logoUrl}
                        primaryColor={team.primaryColor}
                        secondaryColor={team.secondaryColor}
                        size="lg"
                        className="relative drop-shadow-lg transition-transform group-hover:scale-110"
                      />
                      {standing && (
                        <span className="absolute right-3 top-3 rounded-full bg-slate-950/70 px-2.5 py-0.5 text-xs font-bold tabular-nums text-white backdrop-blur">
                          #{standing.position}
                        </span>
                      )}
                    </div>
                    <div className="p-4">
                      <h3 className="truncate font-display text-xl font-bold uppercase leading-tight text-slate-900 dark:text-white">
                        {team.name.replace(" (Sample)", "")}
                      </h3>
                      <div className="mt-1 flex items-center justify-between gap-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="truncate">{team.shortName}</span>
                        {team.isSample && <SamplePill />}
                      </div>
                    </div>
                  </Link>
                  </Tilt>
                );
              })}
            </div>
          )}
        </section>
        </Reveal>

        {/* News */}
        <Reveal>
        <section className="mt-16">
          <SectionHead title="Newsroom" sub="Reports, previews and announcements" href="/news" cta="All news" />
          {!leadStory ? (
            <Empty>No stories published yet.</Empty>
          ) : (
            <div className="grid gap-5 lg:grid-cols-5">
              <Link
                href={`/news/${leadStory.slug}`}
                className="group relative flex min-h-[320px] flex-col justify-end overflow-hidden rounded-2xl bg-slate-950 lg:col-span-3"
              >
                {leadStory.coverImageUrl ? (
                  <img
                    src={leadStory.coverImageUrl}
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover opacity-70 transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-emerald-800 to-slate-950">
                    <div className="pitch-stripes absolute inset-0" aria-hidden="true" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />
                <div className="relative p-6 sm:p-8">
                  <span className="rounded-full bg-amber-300 px-3 py-1 text-xs font-bold text-slate-950">
                    {leadStory.category}
                  </span>
                  <h3 className="mt-3 font-display text-3xl font-extrabold uppercase leading-[0.95] text-white sm:text-4xl">
                    {leadStory.title.replace(" (Sample)", "")}
                  </h3>
                  <p className="mt-3 line-clamp-2 max-w-xl text-sm text-slate-300">{leadStory.excerpt}</p>
                  <p className="mt-3 text-xs text-slate-400">
                    {leadStory.publishedAt ? formatShortDate(leadStory.publishedAt) : "Recent"}
                  </p>
                </div>
              </Link>

              <div className="grid gap-3 lg:col-span-2">
                {otherStories.map((art) => (
                  <Link
                    key={art.id}
                    href={`/news/${art.slug}`}
                    className="group flex gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-amber-300/70 dark:border-white/10 dark:bg-slate-900/60"
                  >
                    <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-900">
                      {art.coverImageUrl ? (
                        <img
                          src={art.coverImageUrl}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center bg-gradient-to-br from-emerald-800 to-slate-950 text-emerald-300">
                          <Newspaper className="h-6 w-6" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-amber-600 dark:text-amber-300">{art.category}</p>
                      <h3 className="mt-0.5 line-clamp-2 font-display text-xl font-bold uppercase leading-tight text-slate-900 group-hover:text-amber-600 dark:text-white dark:group-hover:text-amber-200">
                        {art.title.replace(" (Sample)", "")}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {art.publishedAt ? formatShortDate(art.publishedAt) : "Recent"}
                        {art.isSample ? " • Demo" : ""}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
        </Reveal>

        {/* Supporters call to action */}
        <Reveal>
        <section className="mt-16 grid gap-5 md:grid-cols-3">
          <Link
            href="/supporters"
            className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-700 via-emerald-900 to-slate-950 p-8 text-white md:col-span-2"
          >
            <div className="pitch-stripes pointer-events-none absolute inset-0" aria-hidden="true" />
            <div className="relative max-w-lg">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-amber-200 ring-1 ring-white/20">
                <Users className="h-3.5 w-3.5" /> Fan polls
              </span>
              <h3 className="mt-4 font-display text-4xl font-extrabold uppercase leading-[0.95] sm:text-5xl">
                Pick your side. Call the score.
              </h3>
              <p className="mt-3 text-sm text-emerald-50/80">
                Follow your team, predict who wins each match and vote for Man of the Match.
              </p>
              <span className="mt-6 inline-flex items-center gap-2 rounded-lg bg-amber-300 px-5 py-3 text-sm font-bold text-slate-950 transition group-hover:bg-amber-200">
                Open the fan hub <Heart className="h-4 w-4" />
              </span>
            </div>
          </Link>

          <Link
            href="/archives"
            className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-8 transition hover:border-amber-300/70 dark:border-white/10 dark:bg-slate-900/60"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-amber-300 dark:bg-white/10">
              <Archive className="h-6 w-6" />
            </span>
            <div className="mt-8">
              <h3 className="font-display text-3xl font-extrabold uppercase leading-none text-slate-900 dark:text-white">
                Season archive
              </h3>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Past champions, final tables and player records.
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-amber-600 transition group-hover:gap-2.5 dark:text-amber-300">
                Browse history <ArrowRight className="h-4 w-4" />
              </span>
            </div>
          </Link>
        </section>
        </Reveal>
      </div>
      <div className="h-8" />
    </PublicShell>
  );
}
