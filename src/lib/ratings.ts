/**
 * Performance ratings. These are NOT hand-set: every number comes from verified
 * match records, so a rating moves only when a player (or team) actually performs.
 */

export type RoleGroup = "GK" | "DEF" | "MID" | "FWD";

export interface RatingInput {
  appearances: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  yellowCards: number;
  redCards: number;
  motmAwards: number;
}

export interface TeamStrengthInput {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  cleanSheets: number;
}

export const EMPTY_RATING_INPUT: RatingInput = {
  appearances: 0,
  goals: 0,
  assists: 0,
  cleanSheets: 0,
  yellowCards: 0,
  redCards: 0,
  motmAwards: 0,
};

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** Works for lineup labels (LCB, CDM, ST...) and full words (Goalkeeper, Midfielder...). */
export function roleGroupFromLabel(label: string | null | undefined): RoleGroup {
  const raw = (label ?? "").trim();
  if (!raw) return "MID";
  const up = raw.toUpperCase();
  if (up.includes("GK") || /GOAL|KEEPER/.test(up)) return "GK";
  if (/DEF|BACK/.test(up) || (up.length <= 4 && up.endsWith("B"))) return "DEF";
  if (/MID/.test(up) || (up.length <= 4 && up.includes("M"))) return "MID";
  return "FWD";
}

export function sumRatingInputs(rows: Array<Partial<RatingInput>>): RatingInput {
  const out = { ...EMPTY_RATING_INPUT };
  for (const r of rows) {
    out.appearances += r.appearances ?? 0;
    out.goals += r.goals ?? 0;
    out.assists += r.assists ?? 0;
    out.cleanSheets += r.cleanSheets ?? 0;
    out.yellowCards += r.yellowCards ?? 0;
    out.redCards += r.redCards ?? 0;
    out.motmAwards += r.motmAwards ?? 0;
  }
  return out;
}

/** 55 to 99. Everyone starts at 60; a player with no matches stays at 60. */
export function computeRating(stats: RatingInput | null | undefined, group: RoleGroup): number {
  if (!stats || stats.appearances <= 0) return 60;
  const a = stats.appearances;
  const gpg = stats.goals / a;
  const apg = stats.assists / a;
  const cspg = stats.cleanSheets / a;
  let r = 60;
  switch (group) {
    case "FWD":
      r += gpg * 16 + apg * 8;
      break;
    case "MID":
      r += gpg * 18 + apg * 11 + cspg * 2;
      break;
    case "DEF":
      r += gpg * 22 + apg * 13 + cspg * 10;
      break;
    case "GK":
      r += cspg * 24;
      break;
  }
  r += Math.min(a, 10) * 0.7; // reliability: more matches, more trust
  r += Math.min(stats.motmAwards, 4) * 3; // Man of the Match awards
  r -= Math.min((stats.yellowCards / a) * 6 + stats.redCards * 4, 10); // discipline
  return clamp(Math.round(r), 55, 99);
}

export type Tier = "bronze" | "silver" | "gold" | "elite";

export function tierForRating(rating: number): Tier {
  if (rating >= 90) return "elite";
  if (rating >= 78) return "gold";
  if (rating >= 66) return "silver";
  return "bronze";
}

export const TIER_LABEL: Record<Tier, string> = {
  bronze: "Bronze",
  silver: "Silver",
  gold: "Gold",
  elite: "Elite",
};

/** Tailwind-free inline gradients so they work in every component. */
export const TIER_STYLE: Record<Tier, { from: string; to: string; ink: string; glow: string }> = {
  bronze: { from: "#d6a06b", to: "#8a5226", ink: "#2b1707", glow: "rgba(214,160,107,0.55)" },
  silver: { from: "#e5ecf3", to: "#8c9db0", ink: "#111e2c", glow: "rgba(203,213,225,0.55)" },
  gold: { from: "#fde68a", to: "#e0a114", ink: "#3a2500", glow: "rgba(252,211,77,0.65)" },
  elite: { from: "#67e8f9", to: "#a855f7", ink: "#0b1020", glow: "rgba(168,85,247,0.7)" },
};

export interface TeamStrength {
  attack: number;
  defence: number;
  results: number;
  overall: number;
  rated: boolean; // false until the team has played a match
}

export function computeTeamStrength(t: TeamStrengthInput | null | undefined): TeamStrength {
  if (!t || t.played <= 0) {
    return { attack: 60, defence: 60, results: 60, overall: 60, rated: false };
  }
  const gf = t.goalsFor / t.played;
  const ga = t.goalsAgainst / t.played;
  const cs = t.cleanSheets / t.played;
  const ppg = (3 * t.won + t.drawn) / t.played;
  const attack = clamp(Math.round(45 + 22 * gf), 40, 99);
  const defence = clamp(Math.round(92 - 20 * ga + 10 * cs), 40, 99);
  const results = clamp(Math.round(45 + 18 * ppg), 40, 99);
  const overall = Math.round(attack * 0.35 + defence * 0.3 + results * 0.35);
  return { attack, defence, results, overall, rated: true };
}

export function sumTeamStrengthInputs(rows: Array<Partial<TeamStrengthInput>>): TeamStrengthInput {
  const out: TeamStrengthInput = { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, cleanSheets: 0 };
  for (const r of rows) {
    out.played += r.played ?? 0;
    out.won += r.won ?? 0;
    out.drawn += r.drawn ?? 0;
    out.lost += r.lost ?? 0;
    out.goalsFor += r.goalsFor ?? 0;
    out.goalsAgainst += r.goalsAgainst ?? 0;
    out.cleanSheets += r.cleanSheets ?? 0;
  }
  return out;
}
