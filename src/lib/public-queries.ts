import { db } from "@/db";
import {
  seasons,
  competitions,
  teams,
  players,
  teamMemberships,
  matches,
  matchdays,
  venues,
  matchEvents,
  matchStatistics,
  matchOfficials,
  lineups,
  lineupPlayers,
  standings,
  playerStatistics,
  teamStatistics,
  newsArticles,
  announcements,
  supporterInteractions,
} from "@/db/schema";
import { eq, and, desc, asc, inArray, or, sql } from "drizzle-orm";
import {
  computeRating,
  computeTeamStrength,
  roleGroupFromLabel,
  sumRatingInputs,
  sumTeamStrengthInputs,
} from "@/lib/ratings";

export async function getActiveSeasonAndCompetition() {
  const allSeasons = await db
    .select()
    .from(seasons)
    .orderBy(desc(seasons.startDate), desc(seasons.id));

  const activeSeason =
    allSeasons.find((s) => s.status === "active") ?? allSeasons[0] ?? null;

  const allCompetitions = await db
    .select()
    .from(competitions)
    .orderBy(desc(competitions.isPrimary), asc(competitions.id));

  const primaryCompetition =
    (activeSeason
      ? allCompetitions.find((c) => c.seasonId === activeSeason.id && c.isPrimary) ??
        allCompetitions.find((c) => c.seasonId === activeSeason.id)
      : null) ??
    allCompetitions[0] ??
    null;

  return { allSeasons, activeSeason, allCompetitions, primaryCompetition };
}

export async function getEnrichedMatches(filters?: {
  competitionId?: number;
  seasonId?: number;
  teamId?: number;
  status?: string;
  stage?: string;
  matchdayId?: number;
  limit?: number;
  order?: "asc" | "desc";
}) {
  const conditions = [];
  if (filters?.competitionId) conditions.push(eq(matches.competitionId, filters.competitionId));
  if (filters?.seasonId) conditions.push(eq(matches.seasonId, filters.seasonId));
  if (filters?.status) conditions.push(eq(matches.status, filters.status));
  if (filters?.stage) conditions.push(eq(matches.stage, filters.stage));
  if (filters?.matchdayId) conditions.push(eq(matches.matchdayId, filters.matchdayId));
  if (filters?.teamId) {
    conditions.push(
      or(eq(matches.homeTeamId, filters.teamId), eq(matches.awayTeamId, filters.teamId))!
    );
  }

  const baseQuery = db
    .select()
    .from(matches)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(filters?.order === "desc" ? desc(matches.kickoffAt) : asc(matches.kickoffAt));

  const rows = filters?.limit ? await baseQuery.limit(filters.limit) : await baseQuery;
  if (rows.length === 0) return [];

  const teamIds = Array.from(
    new Set(rows.flatMap((m) => [m.homeTeamId, m.awayTeamId]))
  );
  const venueIds = Array.from(
    new Set(rows.map((m) => m.venueId).filter((v): v is number => v != null))
  );
  const matchdayIds = Array.from(
    new Set(rows.map((m) => m.matchdayId).filter((v): v is number => v != null))
  );
  const compIds = Array.from(new Set(rows.map((m) => m.competitionId)));

  const [teamRows, venueRows, mdRows, compRows] = await Promise.all([
    db.select().from(teams).where(inArray(teams.id, teamIds)),
    venueIds.length > 0 ? db.select().from(venues).where(inArray(venues.id, venueIds)) : Promise.resolve([]),
    matchdayIds.length > 0 ? db.select().from(matchdays).where(inArray(matchdays.id, matchdayIds)) : Promise.resolve([]),
    db.select().from(competitions).where(inArray(competitions.id, compIds)),
  ]);

  const teamMap = new Map(teamRows.map((t) => [t.id, t]));
  const venueMap = new Map(venueRows.map((v) => [v.id, v]));
  const mdMap = new Map(mdRows.map((md) => [md.id, md]));
  const compMap = new Map(compRows.map((c) => [c.id, c]));

  return rows.map((m) => {
    const homeTeam = teamMap.get(m.homeTeamId);
    const awayTeam = teamMap.get(m.awayTeamId);
    const venue = m.venueId ? venueMap.get(m.venueId) : undefined;
    const matchday = m.matchdayId ? mdMap.get(m.matchdayId) : undefined;
    const competition = compMap.get(m.competitionId);

    return {
      id: m.id,
      competitionId: m.competitionId,
      competitionName: competition?.name ?? "Competition",
      competitionShortName: competition?.shortName ?? "COMP",
      seasonId: m.seasonId,
      matchdayId: m.matchdayId,
      matchdayName: matchday?.name ?? (m.stage === "regular" ? "League Round" : m.stage.replace("_", " ").toUpperCase()),
      matchdayNumber: matchday?.number ?? null,
      groupName: m.groupName,
      stage: m.stage,
      bracketSlot: m.bracketSlot,
      kickoffAt: m.kickoffAt.toISOString(),
      status: m.status,
      minute: m.minute,
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      homeHalftimeScore: m.homeHalftimeScore,
      awayHalftimeScore: m.awayHalftimeScore,
      homePenaltyScore: m.homePenaltyScore,
      awayPenaltyScore: m.awayPenaltyScore,
      isFeatured: m.isFeatured,
      isSample: m.isSample,
      refereeName: m.refereeName,
      venueName: venue?.name ?? "Main Pitch (TBD)",
      venueCode: venue?.code ?? "",
      homeTeam: homeTeam
        ? {
            id: homeTeam.id,
            name: homeTeam.name,
            shortName: homeTeam.shortName,
            slug: homeTeam.slug,
            logoUrl: homeTeam.logoUrl,
            primaryColor: homeTeam.primaryColor,
            secondaryColor: homeTeam.secondaryColor,
            isSample: homeTeam.isSample,
          }
        : {
            id: m.homeTeamId,
            name: "Home Team",
            shortName: "HOM",
            slug: "home",
            logoUrl: null,
            primaryColor: "#059669",
            secondaryColor: "#0F172A",
            isSample: false,
          },
      awayTeam: awayTeam
        ? {
            id: awayTeam.id,
            name: awayTeam.name,
            shortName: awayTeam.shortName,
            slug: awayTeam.slug,
            logoUrl: awayTeam.logoUrl,
            primaryColor: awayTeam.primaryColor,
            secondaryColor: awayTeam.secondaryColor,
            isSample: awayTeam.isSample,
          }
        : {
            id: m.awayTeamId,
            name: "Away Team",
            shortName: "AWY",
            slug: "away",
            logoUrl: null,
            primaryColor: "#2563EB",
            secondaryColor: "#0F172A",
            isSample: false,
          },
    };
  });
}

export async function getStandingsForCompetition(competitionId: number) {
  const rows = await db
    .select({
      id: standings.id,
      competitionId: standings.competitionId,
      seasonId: standings.seasonId,
      teamId: standings.teamId,
      groupName: standings.groupName,
      position: standings.position,
      played: standings.played,
      won: standings.won,
      drawn: standings.drawn,
      lost: standings.lost,
      goalsFor: standings.goalsFor,
      goalsAgainst: standings.goalsAgainst,
      goalDifference: standings.goalDifference,
      points: standings.points,
      form: standings.form,
      cleanSheets: standings.cleanSheets,
      yellowCards: standings.yellowCards,
      redCards: standings.redCards,
      zone: standings.zone,
      teamName: teams.name,
      teamShortName: teams.shortName,
      teamSlug: teams.slug,
      teamLogoUrl: teams.logoUrl,
      teamPrimaryColor: teams.primaryColor,
      teamSecondaryColor: teams.secondaryColor,
      isSample: teams.isSample,
    })
    .from(standings)
    .innerJoin(teams, eq(standings.teamId, teams.id))
    .where(eq(standings.competitionId, competitionId))
    .orderBy(asc(standings.groupName), asc(standings.position));

  return rows;
}

export async function getPlayerLeaderboards(competitionId: number, limit = 15, teamId?: number) {
  const conditions = [eq(playerStatistics.competitionId, competitionId)];
  if (teamId) conditions.push(eq(playerStatistics.teamId, teamId));

  const rows = await db
    .select({
      playerId: players.id,
      publicId: players.publicId,
      fullName: players.fullName,
      primaryPosition: players.primaryPosition,
      photoUrl: players.photoUrl,
      isSample: players.isSample,
      teamId: teams.id,
      teamName: teams.name,
      teamShortName: teams.shortName,
      teamSlug: teams.slug,
      teamLogoUrl: teams.logoUrl,
      teamPrimaryColor: teams.primaryColor,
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
    .innerJoin(players, eq(playerStatistics.playerId, players.id))
    .innerJoin(teams, eq(playerStatistics.teamId, teams.id))
    .where(and(...conditions));

  return {
    topScorers: [...rows]
      .filter((r) => r.goals > 0)
      .sort((a, b) => b.goals - a.goals || b.assists - a.assists || a.appearances - b.appearances)
      .slice(0, limit),
    topAssists: [...rows]
      .filter((r) => r.assists > 0)
      .sort((a, b) => b.assists - a.assists || b.goals - a.goals)
      .slice(0, limit),
    cleanSheets: [...rows]
      .filter((r) => r.cleanSheets > 0)
      .sort((a, b) => b.cleanSheets - a.cleanSheets || b.appearances - a.appearances)
      .slice(0, limit),
    appearances: [...rows]
      .sort((a, b) => b.appearances - a.appearances || b.minutesPlayed - a.minutesPlayed)
      .slice(0, limit),
    discipline: [...rows]
      .filter((r) => r.yellowCards > 0 || r.redCards > 0)
      .sort(
        (a, b) =>
          b.redCards * 3 + b.yellowCards - (a.redCards * 3 + a.yellowCards)
      )
      .slice(0, limit),
    all: rows,
  };
}

export async function getMatchCentreData(matchId: number) {
  const [m] = await db.select().from(matches).where(eq(matches.id, matchId)).limit(1);
  if (!m) return null;

  const [
    compRow,
    seasonRow,
    venueRow,
    mdRow,
    teamRows,
    statsRow,
    officialRows,
    eventRows,
    lineupRows,
    interactionRows,
    motmRow,
  ] = await Promise.all([
    db.select().from(competitions).where(eq(competitions.id, m.competitionId)).limit(1),
    db.select().from(seasons).where(eq(seasons.id, m.seasonId)).limit(1),
    m.venueId ? db.select().from(venues).where(eq(venues.id, m.venueId)).limit(1) : Promise.resolve([]),
    m.matchdayId ? db.select().from(matchdays).where(eq(matchdays.id, m.matchdayId)).limit(1) : Promise.resolve([]),
    db.select().from(teams).where(inArray(teams.id, [m.homeTeamId, m.awayTeamId])),
    db.select().from(matchStatistics).where(eq(matchStatistics.matchId, matchId)).limit(1),
    db
      .select({
        id: matchOfficials.id,
        role: matchOfficials.role,
        officialName: matchOfficials.officialName,
      })
      .from(matchOfficials)
      .where(eq(matchOfficials.matchId, matchId)),
    db
      .select()
      .from(matchEvents)
      .where(and(eq(matchEvents.matchId, matchId), eq(matchEvents.approvalStatus, "approved")))
      .orderBy(asc(matchEvents.minute), asc(matchEvents.addedTime), asc(matchEvents.id)),
    db
      .select()
      .from(lineups)
      .where(
        and(
          eq(lineups.matchId, matchId),
          inArray(lineups.status, ["approved", "locked"])
        )
      ),
    db
      .select({
        type: supporterInteractions.type,
        targetKey: supporterInteractions.targetKey,
        count: sql<number>`count(*)::int`,
      })
      .from(supporterInteractions)
      .where(eq(supporterInteractions.matchId, matchId))
      .groupBy(supporterInteractions.type, supporterInteractions.targetKey),
    m.motmPlayerId
      ? db
          .select({
            id: players.id,
            publicId: players.publicId,
            fullName: players.fullName,
            primaryPosition: players.primaryPosition,
            photoUrl: players.photoUrl,
          })
          .from(players)
          .where(eq(players.id, m.motmPlayerId))
          .limit(1)
      : Promise.resolve([]),
  ]);

  const lineupIds = lineupRows.map((l) => l.id);
  const lpRows =
    lineupIds.length > 0
      ? await db
          .select({
            id: lineupPlayers.id,
            lineupId: lineupPlayers.lineupId,
            playerId: lineupPlayers.playerId,
            slotType: lineupPlayers.slotType,
            positionLabel: lineupPlayers.positionLabel,
            slotIndex: lineupPlayers.slotIndex,
            pitchX: lineupPlayers.pitchX,
            pitchY: lineupPlayers.pitchY,
            jerseyNumber: lineupPlayers.jerseyNumber,
            isCaptain: lineupPlayers.isCaptain,
            isGoalkeeper: lineupPlayers.isGoalkeeper,
            fullName: players.fullName,
            publicId: players.publicId,
            primaryPosition: players.primaryPosition,
            photoUrl: players.photoUrl,
          })
          .from(lineupPlayers)
          .innerJoin(players, eq(lineupPlayers.playerId, players.id))
          .where(inArray(lineupPlayers.lineupId, lineupIds))
          .orderBy(asc(lineupPlayers.slotIndex))
      : [];

  // Attach a performance rating to every lineup player (from verified stats only)
  const lpPlayerIds = Array.from(new Set(lpRows.map((p) => p.playerId)));
  const lpStatRows =
    lpPlayerIds.length > 0
      ? await db
          .select()
          .from(playerStatistics)
          .where(
            and(eq(playerStatistics.competitionId, m.competitionId), inArray(playerStatistics.playerId, lpPlayerIds))
          )
      : [];
  const ratedLpRows = lpRows.map((p) => {
    const mine = lpStatRows.filter((r) => r.playerId === p.playerId);
    const stats = sumRatingInputs(mine);
    return {
      ...p,
      rating: computeRating(stats, roleGroupFromLabel(p.positionLabel || p.primaryPosition)),
      goals: stats.goals,
      assists: stats.assists,
      appearances: stats.appearances,
      motmAwards: stats.motmAwards,
    };
  });

  // Resolve event player names safely (public fields only)
  const evPlayerIds = Array.from(
    new Set(
      eventRows
        .flatMap((e) => [e.playerId, e.relatedPlayerId])
        .filter((id): id is number => id != null)
    )
  );
  const evPlayers =
    evPlayerIds.length > 0
      ? await db
          .select({ id: players.id, publicId: players.publicId, fullName: players.fullName })
          .from(players)
          .where(inArray(players.id, evPlayerIds))
      : [];
  const evPlayerMap = new Map(evPlayers.map((p) => [p.id, p]));

  const teamMap = new Map(teamRows.map((t) => [t.id, t]));
  const homeTeam = teamMap.get(m.homeTeamId)!;
  const awayTeam = teamMap.get(m.awayTeamId)!;

  const formatLineup = (teamId: number) => {
    const lu = lineupRows.find((l) => l.teamId === teamId);
    if (!lu) return null;
    const allP = ratedLpRows.filter((p) => p.lineupId === lu.id);
    return {
      id: lu.id,
      teamId: lu.teamId,
      formation: lu.formation,
      status: lu.status,
      captainPlayerId: lu.captainPlayerId,
      goalkeeperPlayerId: lu.goalkeeperPlayerId,
      starters: allP.filter((p) => p.slotType === "starter"),
      substitutes: allP.filter((p) => p.slotType === "substitute"),
    };
  };

  const predictions = { home: 0, draw: 0, away: 0 };
  const motmVotes: Record<string, number> = {};
  for (const row of interactionRows) {
    if (row.type === "prediction") {
      if (row.targetKey === "home") predictions.home = row.count;
      if (row.targetKey === "draw") predictions.draw = row.count;
      if (row.targetKey === "away") predictions.away = row.count;
    } else if (row.type === "motm_vote") {
      motmVotes[row.targetKey] = row.count;
    }
  }

  // Fallback candidate players for MOTM voting from active team memberships if lineups not yet published
  const squadCandidates =
    lpRows.length > 0
      ? lpRows.map((p) => ({
          playerId: p.playerId,
          publicId: p.publicId,
          fullName: p.fullName,
          jerseyNumber: p.jerseyNumber,
          position: p.positionLabel,
          teamShortName:
            lineupRows.find((l) => l.id === p.lineupId)?.teamId === homeTeam.id
              ? homeTeam.shortName
              : awayTeam.shortName,
        }))
      : (
          await db
            .select({
              playerId: players.id,
              publicId: players.publicId,
              fullName: players.fullName,
              jerseyNumber: teamMemberships.jerseyNumber,
              position: players.primaryPosition,
              teamId: teamMemberships.teamId,
            })
            .from(teamMemberships)
            .innerJoin(players, eq(teamMemberships.playerId, players.id))
            .where(
              and(
                inArray(teamMemberships.teamId, [homeTeam.id, awayTeam.id]),
                eq(teamMemberships.isActive, true)
              )
            )
            .limit(24)
        ).map((p) => ({
          playerId: p.playerId,
          publicId: p.publicId,
          fullName: p.fullName,
          jerseyNumber: p.jerseyNumber,
          position: p.position,
          teamShortName: p.teamId === homeTeam.id ? homeTeam.shortName : awayTeam.shortName,
        }));

  // Also fetch related news articles linked to this match
  const relatedNews = await db
    .select({
      id: newsArticles.id,
      title: newsArticles.title,
      slug: newsArticles.slug,
      category: newsArticles.category,
      publishedAt: newsArticles.publishedAt,
      coverImageUrl: newsArticles.coverImageUrl,
    })
    .from(newsArticles)
    .where(and(eq(newsArticles.matchId, matchId), eq(newsArticles.status, "published")))
    .orderBy(desc(newsArticles.publishedAt))
    .limit(4);

  return {
    id: m.id,
    competition: compRow[0] ?? null,
    season: seasonRow[0] ?? null,
    venue: venueRow[0] ?? null,
    matchday: mdRow[0] ?? null,
    stage: m.stage,
    groupName: m.groupName,
    kickoffAt: m.kickoffAt.toISOString(),
    status: m.status,
    minute: m.minute,
    homeScore: m.homeScore,
    awayScore: m.awayScore,
    homeHalftimeScore: m.homeHalftimeScore,
    awayHalftimeScore: m.awayHalftimeScore,
    homePenaltyScore: m.homePenaltyScore,
    awayPenaltyScore: m.awayPenaltyScore,
    attendance: m.attendance,
    refereeName: m.refereeName,
    weatherNote: m.weatherNote,
    reportSummary: m.reportSummary,
    highlightUrl: m.highlightUrl,
    isFeatured: m.isFeatured,
    isSample: m.isSample,
    homeTeam,
    awayTeam,
    motmPlayer: motmRow[0] ?? null,
    statistics: statsRow[0] ?? null,
    officials: officialRows,
    events: eventRows.map((e) => ({
      id: e.id,
      teamId: e.teamId,
      eventType: e.eventType,
      minute: e.minute,
      addedTime: e.addedTime,
      half: e.half,
      description: e.description,
      player: e.playerId ? evPlayerMap.get(e.playerId) ?? null : null,
      relatedPlayer: e.relatedPlayerId ? evPlayerMap.get(e.relatedPlayerId) ?? null : null,
    })),
    homeLineup: formatLineup(homeTeam.id),
    awayLineup: formatLineup(awayTeam.id),
    predictions,
    motmVotes,
    motmCandidates: squadCandidates,
    relatedNews: relatedNews.map((n) => ({
      ...n,
      publishedAt: n.publishedAt?.toISOString() ?? null,
    })),
  };
}

export async function getPublicAnnouncements(limit = 5) {
  return db
    .select()
    .from(announcements)
    .where(and(eq(announcements.isActive, true), eq(announcements.audience, "public")))
    .orderBy(desc(announcements.isPinned), desc(announcements.createdAt))
    .limit(limit);
}

export async function getTeamStatsForCompetition(competitionId: number) {
  return db
    .select({
      teamId: teams.id,
      teamName: teams.name,
      teamShortName: teams.shortName,
      teamSlug: teams.slug,
      teamPrimaryColor: teams.primaryColor,
      teamLogoUrl: teams.logoUrl,
      isSample: teams.isSample,
      played: teamStatistics.played,
      won: teamStatistics.won,
      drawn: teamStatistics.drawn,
      lost: teamStatistics.lost,
      goalsFor: teamStatistics.goalsFor,
      goalsAgainst: teamStatistics.goalsAgainst,
      cleanSheets: teamStatistics.cleanSheets,
      homeWon: teamStatistics.homeWon,
      awayWon: teamStatistics.awayWon,
      avgPossession: teamStatistics.avgPossession,
      totalShots: teamStatistics.totalShots,
      yellowCards: teamStatistics.yellowCards,
      redCards: teamStatistics.redCards,
    })
    .from(teamStatistics)
    .innerJoin(teams, eq(teamStatistics.teamId, teams.id))
    .where(eq(teamStatistics.competitionId, competitionId))
    .orderBy(desc(teamStatistics.goalsFor), desc(teamStatistics.cleanSheets));
}


/** A team's latest published lineup, its favourite formations, and its strength ratings. */
export async function getTeamTactics(teamId: number) {
  const luRows = await db
    .select({
      id: lineups.id,
      formation: lineups.formation,
      matchId: lineups.matchId,
      competitionId: matches.competitionId,
      kickoffAt: matches.kickoffAt,
    })
    .from(lineups)
    .innerJoin(matches, eq(lineups.matchId, matches.id))
    .where(and(eq(lineups.teamId, teamId), inArray(lineups.status, ["approved", "locked"])))
    .orderBy(desc(matches.kickoffAt))
    .limit(12);

  const [statRows, tStatRows] = await Promise.all([
    db.select().from(playerStatistics).where(eq(playerStatistics.teamId, teamId)),
    db.select().from(teamStatistics).where(eq(teamStatistics.teamId, teamId)),
  ]);
  const strength = computeTeamStrength(sumTeamStrengthInputs(tStatRows));

  const counts = new Map<string, number>();
  for (const l of luRows) counts.set(l.formation, (counts.get(l.formation) ?? 0) + 1);
  const formationUse = Array.from(counts.entries())
    .map(([formation, count]) => ({ formation, count }))
    .sort((a, b) => b.count - a.count);

  const latest = luRows[0];
  if (!latest) return { latest: null, formationUse, strength, totalLineups: 0 };

  const lpRows = await db
    .select({
      slotIndex: lineupPlayers.slotIndex,
      slotType: lineupPlayers.slotType,
      positionLabel: lineupPlayers.positionLabel,
      pitchX: lineupPlayers.pitchX,
      pitchY: lineupPlayers.pitchY,
      jerseyNumber: lineupPlayers.jerseyNumber,
      isCaptain: lineupPlayers.isCaptain,
      isGoalkeeper: lineupPlayers.isGoalkeeper,
      playerId: lineupPlayers.playerId,
      fullName: players.fullName,
      publicId: players.publicId,
      primaryPosition: players.primaryPosition,
      photoUrl: players.photoUrl,
    })
    .from(lineupPlayers)
    .innerJoin(players, eq(lineupPlayers.playerId, players.id))
    .where(and(eq(lineupPlayers.lineupId, latest.id), eq(lineupPlayers.slotType, "starter")))
    .orderBy(asc(lineupPlayers.slotIndex));

  const starters = lpRows.map((p) => {
    const stats = sumRatingInputs(statRows.filter((r) => r.playerId === p.playerId));
    return {
      ...p,
      rating: computeRating(stats, roleGroupFromLabel(p.positionLabel || p.primaryPosition)),
      goals: stats.goals,
      assists: stats.assists,
      appearances: stats.appearances,
      motmAwards: stats.motmAwards,
    };
  });

  return {
    latest: { matchId: latest.matchId, formation: latest.formation, starters },
    formationUse,
    strength,
    totalLineups: luRows.length,
  };
}

/** Everything the Compare page needs for two teams. */
export async function getTeamComparison(teamAId: number, teamBId: number) {
  const [tStats, metRows] = await Promise.all([
    db.select().from(teamStatistics).where(inArray(teamStatistics.teamId, [teamAId, teamBId])),
    db
      .select({
        id: matches.id,
        kickoffAt: matches.kickoffAt,
        homeTeamId: matches.homeTeamId,
        awayTeamId: matches.awayTeamId,
        homeScore: matches.homeScore,
        awayScore: matches.awayScore,
      })
      .from(matches)
      .where(
        and(
          eq(matches.status, "full_time"),
          or(
            and(eq(matches.homeTeamId, teamAId), eq(matches.awayTeamId, teamBId)),
            and(eq(matches.homeTeamId, teamBId), eq(matches.awayTeamId, teamAId))
          )
        )
      )
      .orderBy(desc(matches.kickoffAt))
      .limit(20),
  ]);

  const totals = (id: number) => sumTeamStrengthInputs(tStats.filter((r) => r.teamId === id));
  const aTotals = totals(teamAId);
  const bTotals = totals(teamBId);

  let aWins = 0;
  let bWins = 0;
  let draws = 0;
  let aGoals = 0;
  let bGoals = 0;
  for (const m of metRows) {
    const aIsHome = m.homeTeamId === teamAId;
    const ag = aIsHome ? m.homeScore : m.awayScore;
    const bg = aIsHome ? m.awayScore : m.homeScore;
    aGoals += ag;
    bGoals += bg;
    if (ag > bg) aWins++;
    else if (bg > ag) bWins++;
    else draws++;
  }

  return {
    a: { totals: aTotals, strength: computeTeamStrength(aTotals) },
    b: { totals: bTotals, strength: computeTeamStrength(bTotals) },
    meetings: metRows,
    summary: { aWins, bWins, draws, aGoals, bGoals, played: metRows.length },
  };
}
