import { db } from "@/db";
import {
  competitions,
  competitionTeams,
  matches,
  matchEvents,
  matchStatistics,
  lineups,
  lineupPlayers,
  standings,
  teamStatistics,
  playerStatistics,
  teams,
} from "@/db/schema";
import { eq, and, inArray, asc } from "drizzle-orm";

interface TeamAccumulator {
  teamId: number;
  teamName: string;
  groupName: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  cleanSheets: number;
  homeWon: number;
  awayWon: number;
  yellowCards: number;
  redCards: number;
  possessionTotal: number;
  possessionCount: number;
  totalShots: number;
  formList: Array<"W" | "D" | "L">;
}

interface PlayerAccumulator {
  playerId: number;
  teamId: number;
  appearances: number;
  starts: number;
  minutesPlayed: number;
  goals: number;
  penaltyGoals: number;
  ownGoals: number;
  assists: number;
  cleanSheets: number;
  yellowCards: number;
  redCards: number;
  motmAwards: number;
}

/**
 * Pure comparator applying configurable competition tie-break rules including
 * mini-league head-to-head when two teams share equal points.
 */
export function sortStandingRows(
  rows: TeamAccumulator[],
  rules: string[],
  completedMatches: Array<{
    homeTeamId: number;
    awayTeamId: number;
    homeScore: number;
    awayScore: number;
  }>,
  pointsWin: number,
  pointsDraw: number
): TeamAccumulator[] {
  const compareHeadToHead = (a: TeamAccumulator, b: TeamAccumulator): number => {
    let aPts = 0;
    let bPts = 0;
    let aGd = 0;
    let bGd = 0;
    let aGf = 0;
    let bGf = 0;

    for (const m of completedMatches) {
      if (m.homeTeamId === a.teamId && m.awayTeamId === b.teamId) {
        aGf += m.homeScore;
        bGf += m.awayScore;
        aGd += m.homeScore - m.awayScore;
        bGd += m.awayScore - m.homeScore;
        if (m.homeScore > m.awayScore) aPts += pointsWin;
        else if (m.homeScore < m.awayScore) bPts += pointsWin;
        else {
          aPts += pointsDraw;
          bPts += pointsDraw;
        }
      } else if (m.homeTeamId === b.teamId && m.awayTeamId === a.teamId) {
        bGf += m.homeScore;
        aGf += m.awayScore;
        bGd += m.homeScore - m.awayScore;
        aGd += m.awayScore - m.homeScore;
        if (m.homeScore > m.awayScore) bPts += pointsWin;
        else if (m.homeScore < m.awayScore) aPts += pointsWin;
        else {
          aPts += pointsDraw;
          bPts += pointsDraw;
        }
      }
    }

    if (bPts !== aPts) return bPts - aPts;
    if (bGd !== aGd) return bGd - aGd;
    if (bGf !== aGf) return bGf - aGf;
    return 0;
  };

  return [...rows].sort((a, b) => {
    for (const rule of rules) {
      let diff = 0;
      switch (rule) {
        case "points":
          diff = b.points - a.points;
          break;
        case "goal_difference":
          diff = b.goalDifference - a.goalDifference;
          break;
        case "goals_for":
          diff = b.goalsFor - a.goalsFor;
          break;
        case "wins":
          diff = b.won - a.won;
          break;
        case "head_to_head":
          diff = compareHeadToHead(a, b);
          break;
        case "fair_play": {
          const aPenalty = a.yellowCards + a.redCards * 3;
          const bPenalty = b.yellowCards + b.redCards * 3;
          diff = aPenalty - bPenalty; // fewer cards is better
          break;
        }
      }
      if (diff !== 0) return diff;
    }
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return a.teamName.localeCompare(b.teamName);
  });
}

/**
 * Transactionally recalculates official standings, team_statistics, and player_statistics
 * strictly from verified full-time match records and approved match events/lineups.
 */
export async function recalculateCompetition(competitionId: number): Promise<void> {
  await db.transaction(async (tx) => {
    const [comp] = await tx
      .select()
      .from(competitions)
      .where(eq(competitions.id, competitionId))
      .limit(1);

    if (!comp) return;

    const compTeamRows = await tx
      .select({
        teamId: competitionTeams.teamId,
        groupName: competitionTeams.groupName,
        teamName: teams.name,
      })
      .from(competitionTeams)
      .innerJoin(teams, eq(competitionTeams.teamId, teams.id))
      .where(eq(competitionTeams.competitionId, competitionId));

    const teamMap = new Map<number, TeamAccumulator>();
    for (const ct of compTeamRows) {
      teamMap.set(ct.teamId, {
        teamId: ct.teamId,
        teamName: ct.teamName,
        groupName: ct.groupName ?? null,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        goalDifference: 0,
        points: 0,
        cleanSheets: 0,
        homeWon: 0,
        awayWon: 0,
        yellowCards: 0,
        redCards: 0,
        possessionTotal: 0,
        possessionCount: 0,
        totalShots: 0,
        formList: [],
      });
    }

    const completedMatches = await tx
      .select()
      .from(matches)
      .where(and(eq(matches.competitionId, competitionId), eq(matches.status, "full_time")))
      .orderBy(asc(matches.kickoffAt), asc(matches.id));

    // Only regular / group matches count toward league standings table
    const tableMatches = completedMatches.filter(
      (m) => m.stage === "regular" || m.stage === "group"
    );

    const allCompletedIds = completedMatches.map((m) => m.id);

    // Ensure every team appearing in a match has an accumulator
    const ensureTeam = (id: number, groupName: string | null) => {
      if (!teamMap.has(id)) {
        teamMap.set(id, {
          teamId: id,
          teamName: `Team ${id}`,
          groupName,
          played: 0,
          won: 0,
          drawn: 0,
          lost: 0,
          goalsFor: 0,
          goalsAgainst: 0,
          goalDifference: 0,
          points: 0,
          cleanSheets: 0,
          homeWon: 0,
          awayWon: 0,
          yellowCards: 0,
          redCards: 0,
          possessionTotal: 0,
          possessionCount: 0,
          totalShots: 0,
          formList: [],
        });
      }
      return teamMap.get(id)!;
    };

    for (const m of tableMatches) {
      const home = ensureTeam(m.homeTeamId, m.groupName ?? null);
      const away = ensureTeam(m.awayTeamId, m.groupName ?? null);

      home.played += 1;
      away.played += 1;
      home.goalsFor += m.homeScore;
      home.goalsAgainst += m.awayScore;
      away.goalsFor += m.awayScore;
      away.goalsAgainst += m.homeScore;

      if (m.awayScore === 0) home.cleanSheets += 1;
      if (m.homeScore === 0) away.cleanSheets += 1;

      if (m.homeScore > m.awayScore) {
        home.won += 1;
        home.homeWon += 1;
        home.points += comp.pointsWin;
        home.formList.push("W");
        away.lost += 1;
        away.points += comp.pointsLoss;
        away.formList.push("L");
      } else if (m.homeScore < m.awayScore) {
        away.won += 1;
        away.awayWon += 1;
        away.points += comp.pointsWin;
        away.formList.push("W");
        home.lost += 1;
        home.points += comp.pointsLoss;
        home.formList.push("L");
      } else {
        home.drawn += 1;
        away.drawn += 1;
        home.points += comp.pointsDraw;
        away.points += comp.pointsDraw;
        home.formList.push("D");
        away.formList.push("D");
      }

      home.goalDifference = home.goalsFor - home.goalsAgainst;
      away.goalDifference = away.goalsFor - away.goalsAgainst;
    }

    // Aggregate match statistics (possession & shots)
    if (allCompletedIds.length > 0) {
      const statRows = await tx
        .select()
        .from(matchStatistics)
        .where(inArray(matchStatistics.matchId, allCompletedIds));

      const matchById = new Map(completedMatches.map((m) => [m.id, m]));
      for (const sr of statRows) {
        const m = matchById.get(sr.matchId);
        if (!m) continue;
        const h = teamMap.get(m.homeTeamId);
        const a = teamMap.get(m.awayTeamId);
        if (h) {
          h.possessionTotal += sr.homePossession;
          h.possessionCount += 1;
          h.totalShots += sr.homeShots;
        }
        if (a) {
          a.possessionTotal += sr.awayPossession;
          a.possessionCount += 1;
          a.totalShots += sr.awayShots;
        }
      }
    }

    // Player stats accumulator
    const playerMap = new Map<string, PlayerAccumulator>();
    const ensurePlayer = (playerId: number, teamId: number) => {
      const key = `${playerId}:${teamId}`;
      let acc = playerMap.get(key);
      if (!acc) {
        acc = {
          playerId,
          teamId,
          appearances: 0,
          starts: 0,
          minutesPlayed: 0,
          goals: 0,
          penaltyGoals: 0,
          ownGoals: 0,
          assists: 0,
          cleanSheets: 0,
          yellowCards: 0,
          redCards: 0,
          motmAwards: 0,
        };
        playerMap.set(key, acc);
      }
      return acc;
    };

    const appearedInMatch = new Set<string>(); // `${matchId}:${playerId}`

    if (allCompletedIds.length > 0) {
      const matchById = new Map(completedMatches.map((m) => [m.id, m]));

      // Approved / locked lineups drive appearances, starts, goalkeeper/defender clean sheets
      const approvedLineups = await tx
        .select()
        .from(lineups)
        .where(
          and(
            inArray(lineups.matchId, allCompletedIds),
            inArray(lineups.status, ["approved", "locked"])
          )
        );

      const lineupIds = approvedLineups.map((l) => l.id);
      const lineupById = new Map(approvedLineups.map((l) => [l.id, l]));

      if (lineupIds.length > 0) {
        const lpRows = await tx
          .select()
          .from(lineupPlayers)
          .where(inArray(lineupPlayers.lineupId, lineupIds));

        for (const lp of lpRows) {
          if (lp.slotType !== "starter") continue;
          const lu = lineupById.get(lp.lineupId);
          if (!lu) continue;
          const m = matchById.get(lu.matchId);
          if (!m) continue;

          const acc = ensurePlayer(lp.playerId, lu.teamId);
          acc.appearances += 1;
          acc.starts += 1;
          acc.minutesPlayed += 90;
          appearedInMatch.add(`${lu.matchId}:${lp.playerId}`);

          const conceded = lu.teamId === m.homeTeamId ? m.awayScore : m.homeScore;
          if (conceded === 0 && (lp.isGoalkeeper || lp.positionLabel === "GK")) {
            acc.cleanSheets += 1;
          }
        }
      }

      // Approved match events drive goals, assists, cards, substitution appearances
      const approvedEvents = await tx
        .select()
        .from(matchEvents)
        .where(
          and(
            inArray(matchEvents.matchId, allCompletedIds),
            eq(matchEvents.approvalStatus, "approved")
          )
        );

      for (const ev of approvedEvents) {
        const m = matchById.get(ev.matchId);
        if (!m || !ev.teamId) continue;

        const tAcc = teamMap.get(ev.teamId);

        if (ev.eventType === "yellow_card") {
          if (tAcc) tAcc.yellowCards += 1;
          if (ev.playerId) ensurePlayer(ev.playerId, ev.teamId).yellowCards += 1;
        } else if (ev.eventType === "red_card" || ev.eventType === "second_yellow") {
          if (tAcc) tAcc.redCards += 1;
          if (ev.playerId) ensurePlayer(ev.playerId, ev.teamId).redCards += 1;
        } else if (ev.eventType === "goal") {
          if (ev.playerId) {
            const pAcc = ensurePlayer(ev.playerId, ev.teamId);
            pAcc.goals += 1;
            if (!appearedInMatch.has(`${ev.matchId}:${ev.playerId}`)) {
              appearedInMatch.add(`${ev.matchId}:${ev.playerId}`);
              pAcc.appearances += 1;
              pAcc.minutesPlayed += 90;
            }
          }
          if (ev.relatedPlayerId) {
            const aAcc = ensurePlayer(ev.relatedPlayerId, ev.teamId);
            aAcc.assists += 1;
            if (!appearedInMatch.has(`${ev.matchId}:${ev.relatedPlayerId}`)) {
              appearedInMatch.add(`${ev.matchId}:${ev.relatedPlayerId}`);
              aAcc.appearances += 1;
              aAcc.minutesPlayed += 90;
            }
          }
        } else if (ev.eventType === "penalty_goal") {
          if (ev.playerId) {
            const pAcc = ensurePlayer(ev.playerId, ev.teamId);
            pAcc.goals += 1;
            pAcc.penaltyGoals += 1;
            if (!appearedInMatch.has(`${ev.matchId}:${ev.playerId}`)) {
              appearedInMatch.add(`${ev.matchId}:${ev.playerId}`);
              pAcc.appearances += 1;
              pAcc.minutesPlayed += 90;
            }
          }
        } else if (ev.eventType === "own_goal") {
          if (ev.playerId) {
            ensurePlayer(ev.playerId, ev.teamId).ownGoals += 1;
          }
        } else if (ev.eventType === "substitution") {
          // playerId = player coming ON, relatedPlayerId = player going OFF
          if (ev.playerId && !appearedInMatch.has(`${ev.matchId}:${ev.playerId}`)) {
            appearedInMatch.add(`${ev.matchId}:${ev.playerId}`);
            const subOn = ensurePlayer(ev.playerId, ev.teamId);
            subOn.appearances += 1;
            subOn.minutesPlayed += Math.max(1, 90 - ev.minute);
          }
          if (ev.relatedPlayerId) {
            const key = `${ev.relatedPlayerId}:${ev.teamId}`;
            const subOff = playerMap.get(key);
            if (subOff && subOff.minutesPlayed >= 90) {
              subOff.minutesPlayed = Math.max(ev.minute, subOff.minutesPlayed - (90 - ev.minute));
            }
          }
        }
      }

      // MOTM awards
      for (const m of completedMatches) {
        if (!m.motmPlayerId) continue;
        // find matching player entry
        const homeKey = `${m.motmPlayerId}:${m.homeTeamId}`;
        const awayKey = `${m.motmPlayerId}:${m.awayTeamId}`;
        if (playerMap.has(homeKey)) {
          playerMap.get(homeKey)!.motmAwards += 1;
        } else if (playerMap.has(awayKey)) {
          playerMap.get(awayKey)!.motmAwards += 1;
        } else {
          ensurePlayer(m.motmPlayerId, m.homeTeamId).motmAwards += 1;
        }
      }
    }

    // Group rows (null = single league table)
    const grouped = new Map<string, TeamAccumulator[]>();
    for (const acc of teamMap.values()) {
      const gKey = acc.groupName ?? "__LEAGUE__";
      const list = grouped.get(gKey) ?? [];
      list.push(acc);
      grouped.set(gKey, list);
    }

    const rules = Array.isArray(comp.tieBreakRulesJson)
      ? comp.tieBreakRulesJson
      : ["points", "goal_difference", "goals_for", "head_to_head", "wins", "fair_play"];

    // Replace standings atomically inside transaction
    await tx.delete(standings).where(eq(standings.competitionId, competitionId));
    await tx.delete(teamStatistics).where(eq(teamStatistics.competitionId, competitionId));
    await tx.delete(playerStatistics).where(eq(playerStatistics.competitionId, competitionId));

    const standingsInserts: Array<typeof standings.$inferInsert> = [];
    const teamStatInserts: Array<typeof teamStatistics.$inferInsert> = [];

    for (const [gKey, list] of grouped.entries()) {
      const sorted = sortStandingRows(list, rules, tableMatches, comp.pointsWin, comp.pointsDraw);
      const total = sorted.length;

      sorted.forEach((acc, idx) => {
        const position = idx + 1;
        let zone = "neutral";
        if (position <= comp.qualificationSpots) {
          zone = "qualification";
        } else if (comp.relegationSpots > 0 && position > total - comp.relegationSpots && total > comp.qualificationSpots) {
          zone = "relegation";
        }

        const recentForm = acc.formList.slice(-5).join(",");

        standingsInserts.push({
          competitionId,
          seasonId: comp.seasonId,
          teamId: acc.teamId,
          groupName: gKey === "__LEAGUE__" ? null : gKey,
          position,
          played: acc.played,
          won: acc.won,
          drawn: acc.drawn,
          lost: acc.lost,
          goalsFor: acc.goalsFor,
          goalsAgainst: acc.goalsAgainst,
          goalDifference: acc.goalDifference,
          points: acc.points,
          form: recentForm,
          cleanSheets: acc.cleanSheets,
          yellowCards: acc.yellowCards,
          redCards: acc.redCards,
          zone,
          updatedAt: new Date(),
        });

        teamStatInserts.push({
          competitionId,
          seasonId: comp.seasonId,
          teamId: acc.teamId,
          played: acc.played,
          won: acc.won,
          drawn: acc.drawn,
          lost: acc.lost,
          goalsFor: acc.goalsFor,
          goalsAgainst: acc.goalsAgainst,
          cleanSheets: acc.cleanSheets,
          homeWon: acc.homeWon,
          awayWon: acc.awayWon,
          avgPossession:
            acc.possessionCount > 0 ? Math.round(acc.possessionTotal / acc.possessionCount) : 50,
          totalShots: acc.totalShots,
          yellowCards: acc.yellowCards,
          redCards: acc.redCards,
          updatedAt: new Date(),
        });
      });
    }

    if (standingsInserts.length > 0) {
      await tx.insert(standings).values(standingsInserts);
    }
    if (teamStatInserts.length > 0) {
      await tx.insert(teamStatistics).values(teamStatInserts);
    }

    const playerStatInserts = Array.from(playerMap.values()).map((p) => ({
      seasonId: comp.seasonId,
      competitionId,
      playerId: p.playerId,
      teamId: p.teamId,
      appearances: p.appearances,
      starts: p.starts,
      minutesPlayed: p.minutesPlayed,
      goals: p.goals,
      penaltyGoals: p.penaltyGoals,
      ownGoals: p.ownGoals,
      assists: p.assists,
      cleanSheets: p.cleanSheets,
      yellowCards: p.yellowCards,
      redCards: p.redCards,
      motmAwards: p.motmAwards,
      updatedAt: new Date(),
    }));

    if (playerStatInserts.length > 0) {
      await tx.insert(playerStatistics).values(playerStatInserts);
    }
  });
}
