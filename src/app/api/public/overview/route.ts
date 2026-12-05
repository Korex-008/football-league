import { db } from "@/db";
import { newsArticles, teams } from "@/db/schema";
import { eq, desc, asc } from "drizzle-orm";
import { publicJson } from "@/lib/auth";
import { getBrandingSettings } from "@/lib/settings";
import {
  getActiveSeasonAndCompetition,
  getEnrichedMatches,
  getPlayerLeaderboards,
  getPublicAnnouncements,
  getStandingsForCompetition,
} from "@/lib/public-queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const [branding, ctx, publicAnnouncements, allTeams, latestNews] = await Promise.all([
    getBrandingSettings(),
    getActiveSeasonAndCompetition(),
    getPublicAnnouncements(5),
    db.select().from(teams).where(eq(teams.status, "active")).orderBy(asc(teams.name)),
    db
      .select({
        id: newsArticles.id,
        title: newsArticles.title,
        slug: newsArticles.slug,
        excerpt: newsArticles.excerpt,
        category: newsArticles.category,
        coverImageUrl: newsArticles.coverImageUrl,
        publishedAt: newsArticles.publishedAt,
        isFeatured: newsArticles.isFeatured,
        isSample: newsArticles.isSample,
        authorName: newsArticles.authorName,
      })
      .from(newsArticles)
      .where(eq(newsArticles.status, "published"))
      .orderBy(desc(newsArticles.isFeatured), desc(newsArticles.publishedAt))
      .limit(6),
  ]);

  const compId = ctx.primaryCompetition?.id;
  const [allMatches, table, leaderboards] = compId
    ? await Promise.all([
        getEnrichedMatches({ competitionId: compId }),
        getStandingsForCompetition(compId),
        getPlayerLeaderboards(compId, 6),
      ])
    : [[], [], { topScorers: [], topAssists: [], cleanSheets: [], appearances: [], discipline: [], all: [] }];

  const liveMatches = allMatches.filter((m) => m.status === "live" || m.status === "half_time");
  const upcomingMatches = allMatches
    .filter((m) => m.status === "scheduled" || m.status === "postponed")
    .slice(0, 6);
  const recentResults = [...allMatches]
    .filter((m) => m.status === "full_time")
    .reverse()
    .slice(0, 6);

  return publicJson({
    branding,
    activeSeason: ctx.activeSeason,
    primaryCompetition: ctx.primaryCompetition,
    competitions: ctx.allCompetitions,
    liveMatches,
    upcomingMatches,
    recentResults,
    standings: table,
    topScorers: leaderboards.topScorers,
    topAssists: leaderboards.topAssists,
    teams: allTeams,
    announcements: publicAnnouncements,
    latestNews,
    generatedAt: new Date().toISOString(),
  }, 10);
}
