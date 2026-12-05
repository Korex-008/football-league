import "dotenv/config";
import { db, pool } from "./index";
import {
  roles,
  permissions,
  rolePermissions,
  users,
  userRoles,
  systemSettings,
  venues,
  seasons,
  competitions,
  teams,
  competitionTeams,
  players,
  playerIdentifiers,
  teamMemberships,
  matchdays,
  matches,
  matchEvents,
  matchStatistics,
  matchOfficials,
  lineups,
  lineupPlayers,
  newsArticles,
  announcements,
  mediaAssets,
  supporterInteractions,
} from "./schema";
import { eq } from "drizzle-orm";
import {
  ALL_PERMISSIONS,
  DEFAULT_BRANDING,
  ROLE_DEFINITIONS,
} from "../lib/constants";
import { FORMATIONS } from "../lib/formations";
import { hashPassword, isStrongPassword } from "../lib/auth";
import { hashStudentId, buildNameDobDedupeKey } from "../lib/player-id";
import { recalculateCompetition } from "../lib/recalculate";

const SAMPLE_TEAMS = [
  {
    name: "Mechatronics FC (Sample)",
    shortName: "MCT",
    slug: "mechatronics-fc-sample",
    primaryColor: "#059669",
    secondaryColor: "#0B1120",
    department: "Mechatronics Engineering (Sample)",
    foundedYear: 2018,
    homeGround: "Main Stadium Pitch A",
    coachName: "Coach A. Mensah (Sample)",
    managerName: "Mgr. D. Okafor (Sample)",
    bio: "Clearly labelled sample team profile. Replace team details, logo, colours, and staff inside the Super Admin portal.",
  },
  {
    name: "Mechanical United (Sample)",
    shortName: "MEU",
    slug: "mechanical-united-sample",
    primaryColor: "#2563EB",
    secondaryColor: "#0F172A",
    department: "Mechanical Engineering (Sample)",
    foundedYear: 2015,
    homeGround: "Main Stadium Pitch A",
    coachName: "Coach K. Boateng (Sample)",
    managerName: "Mgr. R. Bello (Sample)",
    bio: "Sample demonstration squad representing disciplined counter-attacking play. Editable by administrators.",
  },
  {
    name: "Electrical Athletic (Sample)",
    shortName: "ELA",
    slug: "electrical-athletic-sample",
    primaryColor: "#D97706",
    secondaryColor: "#1E293B",
    department: "Electrical & Electronics (Sample)",
    foundedYear: 2016,
    homeGround: "Engineering Complex Pitch B",
    coachName: "Coach S. Adeyemi (Sample)",
    managerName: "Mgr. L. Ibrahim (Sample)",
    bio: "Sample club entry for league table, fixture scheduling, and match centre verification.",
  },
  {
    name: "Computer Science City (Sample)",
    shortName: "CSC",
    slug: "computer-science-city-sample",
    primaryColor: "#7C3AED",
    secondaryColor: "#0F172A",
    department: "Computing & Informatics (Sample)",
    foundedYear: 2017,
    homeGround: "North Campus Turf C",
    coachName: "Coach T. Owusu (Sample)",
    managerName: "Mgr. C. Eze (Sample)",
    bio: "Sample team record created to demonstrate automatic standings calculation and player profiles.",
  },
  {
    name: "Civil Rangers (Sample)",
    shortName: "CVR",
    slug: "civil-rangers-sample",
    primaryColor: "#E11D48",
    secondaryColor: "#0F172A",
    department: "Civil Engineering (Sample)",
    foundedYear: 2014,
    homeGround: "Engineering Complex Pitch B",
    coachName: "Coach P. Nwachukwu (Sample)",
    managerName: "Mgr. B. Musa (Sample)",
    bio: "Sample squad entry. Configure official university department teams inside /admin.",
  },
  {
    name: "Robotics Rovers (Sample)",
    shortName: "RBR",
    slug: "robotics-rovers-sample",
    primaryColor: "#0D9488",
    secondaryColor: "#0F172A",
    department: "Automation & Robotics (Sample)",
    foundedYear: 2020,
    homeGround: "North Campus Turf C",
    coachName: "Coach F. Appiah (Sample)",
    managerName: "Mgr. E. Diallo (Sample)",
    bio: "Sample competition participant demonstrating knockout bracket and form guide badges.",
  },
  {
    name: "Aerospace Wanderers (Sample)",
    shortName: "ASW",
    slug: "aerospace-wanderers-sample",
    primaryColor: "#0284C7",
    secondaryColor: "#0F172A",
    department: "Aerospace Systems (Sample)",
    foundedYear: 2019,
    homeGround: "Main Stadium Pitch A",
    coachName: "Coach H. Suleiman (Sample)",
    managerName: "Mgr. G. Asante (Sample)",
    bio: "Sample placeholder club for university competition testing and PWA offline caching.",
  },
  {
    name: "Systems Dynamics SC (Sample)",
    shortName: "SDS",
    slug: "systems-dynamics-sc-sample",
    primaryColor: "#475569",
    secondaryColor: "#0F172A",
    department: "Systems Engineering (Sample)",
    foundedYear: 2021,
    homeGround: "Engineering Complex Pitch B",
    coachName: "Coach M. Danjuma (Sample)",
    managerName: "Mgr. J. Kalu (Sample)",
    bio: "Sample placeholder squad showcasing clean sheet tracking, cards, and squad management.",
  },
];

const FIRST_NAMES = [
  "Daniel", "Samuel", "Michael", "David", "Joseph", "Emmanuel", "Victor", "Caleb",
  "Isaac", "Nathan", "Joshua", "Chidi", "Kwame", "Tobi", "Malik", "Yusuf",
  "Aaron", "Gabriel", "Lucas", "Benjamin", "Elijah", "Kofi", "Ibrahim", "Noah",
  "Adrian", "Felix", "Owen", "Tariq", "Kelvin", "Simon", "Peter", "Hassan",
];

const LAST_NAMES = [
  "Adeola", "Mensah", "Okafor", "Boateng", "Bello", "Owusu", "Nwosu", "Ibrahim",
  "Asante", "Balogun", "Appiah", "Danjuma", "Eze", "Musa", "Diallo", "Kalu",
  "Tetteh", "Lawal", "Agyemang", "Sule", "Osei", "Okonkwo", "Adamu", "Amponsah",
  "Abubakar", "Ndiaye", "Chukwu", "Sarpong", "Yakubu", "Antwi", "Garba", "Fofana",
];

// 14-player template per team (11 starters + 3 subs) for rich interactive pitch lineup editing
const SQUAD_TEMPLATE: Array<{ jersey: number; pos: "GK" | "DEF" | "MID" | "FWD"; role: string; height: number; foot: string }> = [
  { jersey: 1, pos: "GK", role: "First-Choice Goalkeeper", height: 186, foot: "Right" },
  { jersey: 3, pos: "DEF", role: "Left Back", height: 177, foot: "Left" },
  { jersey: 4, pos: "DEF", role: "Centre Back", height: 185, foot: "Right" },
  { jersey: 5, pos: "DEF", role: "Centre Back", height: 188, foot: "Left" },
  { jersey: 2, pos: "DEF", role: "Right Back", height: 178, foot: "Right" },
  { jersey: 8, pos: "MID", role: "Central Midfielder", height: 179, foot: "Right" },
  { jersey: 6, pos: "MID", role: "Defensive Midfielder", height: 182, foot: "Right" },
  { jersey: 10, pos: "MID", role: "Attacking Midfielder", height: 175, foot: "Both" },
  { jersey: 11, pos: "FWD", role: "Left Winger", height: 174, foot: "Left" },
  { jersey: 9, pos: "FWD", role: "Centre Forward", height: 183, foot: "Right" },
  { jersey: 7, pos: "FWD", role: "Right Winger", height: 176, foot: "Right" },
  { jersey: 13, pos: "GK", role: "Reserve Goalkeeper", height: 184, foot: "Right" },
  { jersey: 14, pos: "DEF", role: "Utility Defender", height: 181, foot: "Right" },
  { jersey: 17, pos: "FWD", role: "Impact Forward", height: 179, foot: "Right" },
];

async function seedRolesAndPermissions() {
  for (const p of ALL_PERMISSIONS) {
    await db
      .insert(permissions)
      .values({ slug: p.slug, name: p.name, module: p.module, description: p.name })
      .onConflictDoNothing({ target: permissions.slug });
  }

  const allPerms = await db.select().from(permissions);
  const permBySlug = new Map(allPerms.map((p) => [p.slug, p.id]));

  for (const r of ROLE_DEFINITIONS) {
    await db
      .insert(roles)
      .values({
        slug: r.slug,
        name: r.name,
        description: r.description,
        isSystem: true,
      })
      .onConflictDoNothing({ target: roles.slug });

    const [roleRow] = await db.select().from(roles).where(eq(roles.slug, r.slug)).limit(1);
    if (!roleRow) continue;

    for (const pSlug of r.permissions) {
      const pId = permBySlug.get(pSlug);
      if (!pId) continue;
      await db
        .insert(rolePermissions)
        .values({ roleId: roleRow.id, permissionId: pId })
        .onConflictDoNothing();
    }
  }
  console.log("✔ Seeded roles and permissions");
}

async function seedOptionalEnvAdmin() {
  const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD;
  const fullName = process.env.INITIAL_ADMIN_NAME?.trim() || "Super Administrator";

  if (!email || !password) {
    console.log("ℹ No INITIAL_ADMIN_EMAIL/INITIAL_ADMIN_PASSWORD set — use /setup to create your first Super Admin securely.");
    return;
  }

  const check = isStrongPassword(password);
  if (!check.ok) {
    throw new Error(`INITIAL_ADMIN_PASSWORD is weak: ${check.message}`);
  }

  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  let userId = existing?.id;
  if (!userId) {
    const [created] = await db
      .insert(users)
      .values({
        email,
        passwordHash: hashPassword(password),
        fullName,
        isActive: true,
      })
      .returning();
    userId = created.id;
  }

  const [saRole] = await db.select().from(roles).where(eq(roles.slug, "super_admin")).limit(1);
  if (saRole && userId) {
    await db
      .insert(userRoles)
      .values({ userId, roleId: saRole.id })
      .onConflictDoNothing();
  }
  console.log(`✔ Ensured Super Admin account for ${email}`);
}

async function seedSettings() {
  await db
    .insert(systemSettings)
    .values({
      key: "branding",
      valueJson: DEFAULT_BRANDING,
      description: "Configurable school, department, competition branding and rules",
      isPublic: true,
    })
    .onConflictDoNothing({ target: systemSettings.key });
  console.log("✔ Seeded configurable default system settings");
}

async function main() {
  await seedRolesAndPermissions();
  await seedSettings();
  await seedOptionalEnvAdmin();

  // Check if sample season already exists — idempotency guard
  const [existingSeason] = await db
    .select()
    .from(seasons)
    .where(eq(seasons.slug, "2025-26-sample"))
    .limit(1);

  if (existingSeason) {
    console.log("ℹ Sample competition data already seeded. Recalculating standings & stats...");
    const comps = await db.select().from(competitions);
    for (const c of comps) {
      await recalculateCompetition(c.id);
    }
    console.log("✔ Done.");
    return;
  }

  // Venues
  const insertedVenues = await db
    .insert(venues)
    .values([
      {
        name: "Main Stadium Pitch A (Sample)",
        code: "PITCH-A",
        address: "University Sports Complex — Configure Venue Address",
        surface: "Natural Championship Turf",
        capacity: 3500,
        notes: "Primary floodlit match pitch.",
      },
      {
        name: "Engineering Complex Pitch B (Sample)",
        code: "PITCH-B",
        address: "Faculty of Engineering Grounds — Configurable",
        surface: "Hybrid Turf",
        capacity: 1500,
        notes: "Adjacent to Mechatronics Department block.",
      },
      {
        name: "North Campus Turf C (Sample)",
        code: "PITCH-C",
        address: "North Campus Athletics Arena — Configurable",
        surface: "FIFA-Grade 3G Artificial Turf",
        capacity: 1200,
        notes: "All-weather evening pitch.",
      },
    ])
    .returning();

  // Teams
  const insertedTeams = await db
    .insert(teams)
    .values(
      SAMPLE_TEAMS.map((t) => ({
        ...t,
        status: "active",
        isSample: true,
      }))
    )
    .returning();

  // Archived Previous Season (2024/25 Sample)
  const [archiveSeason] = await db
    .insert(seasons)
    .values({
      name: "2024/25 Season (Sample Archive)",
      slug: "2024-25-sample",
      startDate: "2024-10-01",
      endDate: "2025-04-20",
      status: "archived",
      championTeamId: insertedTeams[0].id,
      summary:
        "Clearly labelled sample archived season illustrating historical standings, past champion spotlight, and player career records across seasons.",
      isSample: true,
    })
    .returning();

  // Active Current Season (2025/26 Sample)
  const [activeSeason] = await db
    .insert(seasons)
    .values({
      name: "2025/26 Season (Sample)",
      slug: "2025-26-sample",
      startDate: "2025-10-15",
      endDate: "2026-06-30",
      status: "active",
      summary:
        "Active sample demonstration season. All names, fixtures, teams, and records are editable placeholders pending official league registration.",
      isSample: true,
    })
    .returning();

  // Competitions
  const [archiveComp] = await db
    .insert(competitions)
    .values({
      seasonId: archiveSeason.id,
      name: "Premier League 2024/25 (Sample)",
      shortName: "UFL-24",
      slug: "ufl-league-2024-25-sample",
      format: "league",
      pointsWin: 3,
      pointsDraw: 1,
      pointsLoss: 0,
      tieBreakRulesJson: ["points", "goal_difference", "goals_for", "head_to_head", "wins", "fair_play"],
      qualificationSpots: 4,
      relegationSpots: 2,
      isPrimary: true,
      isSample: true,
    })
    .returning();

  const [mainComp] = await db
    .insert(competitions)
    .values({
      seasonId: activeSeason.id,
      name: "University Premier League (Sample)",
      shortName: "UFL",
      slug: "ufl-league-2025-26-sample",
      format: "league",
      pointsWin: 3,
      pointsDraw: 1,
      pointsLoss: 0,
      tieBreakRulesJson: ["points", "goal_difference", "goals_for", "head_to_head", "wins", "fair_play"],
      qualificationSpots: 4,
      relegationSpots: 2,
      lineupDeadlineMinutes: 45,
      allowMultiTeamRegistration: false,
      isPrimary: true,
      isSample: true,
    })
    .returning();

  const [cupComp] = await db
    .insert(competitions)
    .values({
      seasonId: activeSeason.id,
      name: "Inter-Department Knockout Cup (Sample)",
      shortName: "CUP",
      slug: "ufl-cup-2025-26-sample",
      format: "knockout",
      pointsWin: 3,
      pointsDraw: 1,
      pointsLoss: 0,
      tieBreakRulesJson: ["points", "goal_difference", "goals_for"],
      qualificationSpots: 2,
      relegationSpots: 0,
      lineupDeadlineMinutes: 45,
      allowMultiTeamRegistration: false,
      isPrimary: false,
      isSample: true,
    })
    .returning();

  // Register all 8 teams in competitions
  for (let i = 0; i < insertedTeams.length; i++) {
    const t = insertedTeams[i];
    await db.insert(competitionTeams).values([
      { competitionId: mainComp.id, teamId: t.id, seed: i + 1 },
      { competitionId: archiveComp.id, teamId: t.id, seed: i + 1 },
      {
        competitionId: cupComp.id,
        teamId: t.id,
        groupName: i < 4 ? "Group A" : "Group B",
        seed: i + 1,
      },
    ]);
  }

  // Players — 14 per team (112 total) with unique permanent Digital Player IDs
  const teamSquads = new Map<number, Array<{ id: number; publicId: string; fullName: string; jersey: number; pos: string }>>();
  let playerCounter = 1;

  for (let tIdx = 0; tIdx < insertedTeams.length; tIdx++) {
    const team = insertedTeams[tIdx];
    const squadList: Array<{ id: number; publicId: string; fullName: string; jersey: number; pos: string }> = [];

    for (let sIdx = 0; sIdx < SQUAD_TEMPLATE.length; sIdx++) {
      const tpl = SQUAD_TEMPLATE[sIdx];
      const firstName = FIRST_NAMES[(tIdx * 7 + sIdx * 3) % FIRST_NAMES.length];
      const lastName = LAST_NAMES[(tIdx * 5 + sIdx * 5 + 2) % LAST_NAMES.length];
      const fullName = `${firstName} ${lastName}`;
      const publicId = `UFL-2026-${String(playerCounter).padStart(4, "0")}`;
      const dobYear = 2001 + ((tIdx + sIdx) % 6);
      const dobMonth = String(1 + ((tIdx * 3 + sIdx) % 12)).padStart(2, "0");
      const dobDay = String(1 + ((tIdx * 5 + sIdx * 2) % 27)).padStart(2, "0");
      const dob = `${dobYear}-${dobMonth}-${dobDay}`;
      const fakeMatric = `SAMPLE-${team.shortName}-${String(playerCounter).padStart(4, "0")}`;

      const [p] = await db
        .insert(players)
        .values({
          publicId,
          firstName,
          lastName,
          fullName,
          dateOfBirth: dob,
          studentIdNumber: fakeMatric,
          email: `sample.player${playerCounter}@example.invalid`,
          nationality: "University Student",
          preferredFoot: tpl.foot,
          heightCm: tpl.height,
          primaryPosition: tpl.pos,
          registrationStatus: playerCounter === 41 ? "suspended" : "approved",
          eligibilityNotes: "Sample verification entry.",
          isSample: true,
        })
        .returning();

      const idRecords: Array<typeof playerIdentifiers.$inferInsert> = [
        { playerId: p.id, idType: "digital_id", idValue: publicId },
        { playerId: p.id, idType: "matric_hash", idValue: `matric:${hashStudentId(fakeMatric)}` },
      ];
      const dedupeKey = buildNameDobDedupeKey(firstName, lastName, dob);
      if (dedupeKey) {
        idRecords.push({ playerId: p.id, idType: "dedupe_key", idValue: `person:${dedupeKey}` });
      }
      await db.insert(playerIdentifiers).values(idRecords).onConflictDoNothing();

      // Active & archive season membership for players 0..10
      await db.insert(teamMemberships).values({
        playerId: p.id,
        teamId: team.id,
        seasonId: activeSeason.id,
        competitionId: mainComp.id,
        jerseyNumber: tpl.jersey,
        squadRole: tpl.role,
        isActive: true,
        status: playerCounter === 41 ? "suspended" : "active",
      });

      if (sIdx < 11) {
        await db.insert(teamMemberships).values({
          playerId: p.id,
          teamId: team.id,
          seasonId: archiveSeason.id,
          competitionId: archiveComp.id,
          jerseyNumber: tpl.jersey,
          squadRole: tpl.role,
          isActive: false,
          status: "active",
        });
      }

      squadList.push({ id: p.id, publicId, fullName, jersey: tpl.jersey, pos: tpl.pos });
      playerCounter++;
    }
    teamSquads.set(team.id, squadList);
  }

  // Helper to insert approved lineup for a match/team
  async function insertApprovedLineup(matchId: number, teamId: number, formation: string, status: "approved" | "locked" = "locked") {
    const squad = teamSquads.get(teamId)!;
    const slots = FORMATIONS[formation] ?? FORMATIONS["4-3-3"];
    const captain = squad[5]; // #8 CM
    const gk = squad[0]; // #1 GK

    const [lu] = await db
      .insert(lineups)
      .values({
        matchId,
        teamId,
        formation,
        status,
        captainPlayerId: captain.id,
        goalkeeperPlayerId: gk.id,
        coachNotes: "Verified sample matchday squad.",
        version: 1,
        submittedAt: new Date(Date.now() - 3600_000 * 3),
        approvedAt: new Date(Date.now() - 3600_000 * 2),
        publishedAt: new Date(Date.now() - 3600_000),
      })
      .returning();

    const rows: Array<typeof lineupPlayers.$inferInsert> = [];
    for (let i = 0; i < 11; i++) {
      const p = squad[i];
      const slot = slots[i];
      rows.push({
        lineupId: lu.id,
        playerId: p.id,
        slotType: "starter",
        positionLabel: slot.label,
        slotIndex: i,
        pitchX: slot.x,
        pitchY: slot.y,
        jerseyNumber: p.jersey,
        isCaptain: p.id === captain.id,
        isGoalkeeper: i === 0,
      });
    }
    for (let i = 11; i < squad.length; i++) {
      const p = squad[i];
      rows.push({
        lineupId: lu.id,
        playerId: p.id,
        slotType: "substitute",
        positionLabel: p.pos,
        slotIndex: i,
        pitchX: 50,
        pitchY: 98,
        jerseyNumber: p.jersey,
        isCaptain: false,
        isGoalkeeper: p.pos === "GK",
      });
    }
    await db.insert(lineupPlayers).values(rows);
  }

  // Matchdays for active season (MD 1 - MD 7)
  const mdRows = await db
    .insert(matchdays)
    .values(
      [1, 2, 3, 4, 5, 6, 7].map((num) => ({
        competitionId: mainComp.id,
        number: num,
        name: `Matchday ${num}`,
        stage: "regular",
      }))
    )
    .returning();

  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  // Completed round-robin fixtures (MD 1 - MD 4 = 16 completed matches)
  const completedSpec: Array<[number, number, number, number, number, number, string, string]> = [
    // [mdIdx, homeIdx, awayIdx, hScore, aScore, daysAgo, hForm, aForm]
    [0, 0, 7, 3, 0, 28, "4-3-3", "4-4-2"],
    [0, 1, 6, 2, 1, 28, "4-2-3-1", "4-3-3"],
    [0, 2, 5, 1, 1, 27, "3-5-2", "4-4-2"],
    [0, 3, 4, 2, 0, 27, "4-3-3", "5-3-2"],

    [1, 4, 0, 0, 2, 21, "4-4-2", "4-3-3"],
    [1, 5, 1, 1, 3, 21, "4-3-3", "4-2-3-1"],
    [1, 6, 2, 0, 2, 20, "3-4-3", "3-5-2"],
    [1, 7, 3, 1, 1, 20, "5-3-2", "4-3-3"],

    [2, 0, 3, 2, 1, 14, "4-3-3", "4-2-3-1"],
    [2, 1, 2, 2, 2, 14, "4-2-3-1", "3-5-2"],
    [2, 4, 5, 1, 0, 13, "4-4-2", "4-3-3"],
    [2, 6, 7, 2, 0, 13, "4-3-3", "4-4-2"],

    [3, 2, 0, 1, 2, 7, "3-5-2", "4-3-3"],
    [3, 3, 1, 3, 1, 7, "4-3-3", "4-2-3-1"],
    [3, 5, 6, 2, 1, 6, "4-4-2", "3-4-3"],
    [3, 7, 4, 0, 1, 6, "5-3-2", "4-4-2"],
  ];

  let firstCompletedMatchId = 0;

  for (let i = 0; i < completedSpec.length; i++) {
    const [mdIdx, hIdx, aIdx, hScore, aScore, daysAgo, hForm, aForm] = completedSpec[i];
    const home = insertedTeams[hIdx];
    const away = insertedTeams[aIdx];
    const hSquad = teamSquads.get(home.id)!;
    const aSquad = teamSquads.get(away.id)!;
    const winnerSquad = hScore >= aScore ? hSquad : aSquad;
    const motm = winnerSquad[hScore === 0 && aScore === 0 ? 0 : 9]; // ST or GK

    const [m] = await db
      .insert(matches)
      .values({
        competitionId: mainComp.id,
        seasonId: activeSeason.id,
        matchdayId: mdRows[mdIdx].id,
        venueId: insertedVenues[i % insertedVenues.length].id,
        homeTeamId: home.id,
        awayTeamId: away.id,
        stage: "regular",
        kickoffAt: new Date(now - daysAgo * dayMs),
        status: "full_time",
        minute: 90,
        homeScore: hScore,
        awayScore: aScore,
        homeHalftimeScore: Math.floor(hScore / 2),
        awayHalftimeScore: Math.floor(aScore / 2),
        motmPlayerId: motm.id,
        attendance: 480 + ((i * 137) % 1400),
        refereeName: `Ref. O. Akintola (Sample #${(i % 4) + 1})`,
        weatherNote: i % 3 === 0 ? "Clear evening, 24°C" : "Warm breeze, 27°C",
        reportSummary: `${home.shortName} and ${away.shortName} contested a competitive sample Matchday ${mdIdx + 1} tie finishing ${hScore}-${aScore}. Replace with verified post-match editorial copy.`,
        officialReportStatus: "approved",
        isSample: true,
      })
      .returning();

    if (i === 0) firstCompletedMatchId = m.id;

    await insertApprovedLineup(m.id, home.id, hForm, "locked");
    await insertApprovedLineup(m.id, away.id, aForm, "locked");

    const homePoss = 44 + ((i * 7 + hScore * 4) % 20);
    await db.insert(matchStatistics).values({
      matchId: m.id,
      homePossession: homePoss,
      awayPossession: 100 - homePoss,
      homeShots: 7 + hScore * 3 + (i % 4),
      awayShots: 6 + aScore * 3 + ((i + 1) % 4),
      homeShotsOnTarget: Math.max(hScore, hScore + 2 + (i % 2)),
      awayShotsOnTarget: Math.max(aScore, aScore + 1 + (i % 3)),
      homeCorners: 3 + (i % 6),
      awayCorners: 2 + ((i + 2) % 5),
      homeFouls: 8 + (i % 5),
      awayFouls: 9 + ((i + 1) % 6),
      homeOffsides: 1 + (i % 3),
      awayOffsides: i % 3,
      homeSaves: 2 + (i % 4),
      awaySaves: 2 + ((i + 2) % 4),
      homePasses: 320 + homePoss * 4,
      awayPasses: 320 + (100 - homePoss) * 4,
    });

    await db.insert(matchOfficials).values([
      { matchId: m.id, role: "referee", officialName: `Ref. O. Akintola (Sample #${(i % 4) + 1})` },
      { matchId: m.id, role: "assistant_1", officialName: "AR1. M. Salisu (Sample)" },
      { matchId: m.id, role: "assistant_2", officialName: "AR2. K. Mensah (Sample)" },
      { matchId: m.id, role: "fourth_official", officialName: "4th. D. Eze (Sample)" },
    ]);

    const evs: Array<typeof matchEvents.$inferInsert> = [];
    const scorerIndices = [9, 10, 8, 7, 5]; // ST, RW, LW, CAM, CM
    const assistIndices = [7, 8, 10, 5, 1];

    for (let g = 0; g < hScore; g++) {
      const sIdx = scorerIndices[(g + (i % 2)) % scorerIndices.length];
      const asIdx = assistIndices[(g + i) % assistIndices.length];
      const minute = 14 + g * 24 + (i % 9);
      const isPen = g === 2 && i % 3 === 0;
      evs.push({
        matchId: m.id,
        teamId: home.id,
        playerId: hSquad[sIdx].id,
        relatedPlayerId: isPen ? null : hSquad[asIdx].id !== hSquad[sIdx].id ? hSquad[asIdx].id : hSquad[5].id,
        eventType: isPen ? "penalty_goal" : "goal",
        minute: Math.min(89, minute),
        half: minute <= 45 ? "1H" : "2H",
        description: isPen ? "Converted from the penalty spot." : "Clinical finish inside the box.",
        approvalStatus: "approved",
      });
    }
    for (let g = 0; g < aScore; g++) {
      const sIdx = scorerIndices[(g + ((i + 1) % 2)) % scorerIndices.length];
      const asIdx = assistIndices[(g + i + 1) % assistIndices.length];
      const minute = 21 + g * 26 + (i % 7);
      evs.push({
        matchId: m.id,
        teamId: away.id,
        playerId: aSquad[sIdx].id,
        relatedPlayerId: aSquad[asIdx].id !== aSquad[sIdx].id ? aSquad[asIdx].id : aSquad[6].id,
        eventType: "goal",
        minute: Math.min(88, minute),
        half: minute <= 45 ? "1H" : "2H",
        description: "Well-worked attacking transition.",
        approvalStatus: "approved",
      });
    }

    // Yellow cards
    evs.push({
      matchId: m.id,
      teamId: home.id,
      playerId: hSquad[2 + (i % 4)].id,
      eventType: "yellow_card",
      minute: 37 + (i % 15),
      half: 37 + (i % 15) <= 45 ? "1H" : "2H",
      description: "Tactical foul in midfield.",
      approvalStatus: "approved",
    });
    if (i % 2 === 0) {
      evs.push({
        matchId: m.id,
        teamId: away.id,
        playerId: aSquad[3 + (i % 3)].id,
        eventType: "yellow_card",
        minute: 62 + (i % 12),
        half: "2H",
        description: "Late challenge on touchline.",
        approvalStatus: "approved",
      });
    }
    if (i === 5) {
      evs.push({
        matchId: m.id,
        teamId: away.id,
        playerId: aSquad[6].id,
        eventType: "red_card",
        minute: 79,
        half: "2H",
        description: "Denying an obvious goalscoring opportunity.",
        approvalStatus: "approved",
      });
    }
    // Substitutions
    evs.push({
      matchId: m.id,
      teamId: home.id,
      playerId: hSquad[13].id,
      relatedPlayerId: hSquad[8].id,
      eventType: "substitution",
      minute: 68,
      half: "2H",
      description: "Tactical attacking change.",
      approvalStatus: "approved",
    });
    await db.insert(matchEvents).values(evs);
  }

  // LIVE FEATURED MATCH — Matchday 5 (Mechatronics FC vs Mechanical United, 2-1, 67')
  const liveHome = insertedTeams[0];
  const liveAway = insertedTeams[1];
  const lhSquad = teamSquads.get(liveHome.id)!;
  const laSquad = teamSquads.get(liveAway.id)!;

  const [liveMatch] = await db
    .insert(matches)
    .values({
      competitionId: mainComp.id,
      seasonId: activeSeason.id,
      matchdayId: mdRows[4].id,
      venueId: insertedVenues[0].id,
      homeTeamId: liveHome.id,
      awayTeamId: liveAway.id,
      stage: "regular",
      kickoffAt: new Date(now - 75 * 60 * 1000),
      status: "live",
      minute: 67,
      homeScore: 2,
      awayScore: 1,
      homeHalftimeScore: 1,
      awayHalftimeScore: 1,
      attendance: 2150,
      refereeName: "Ref. C. Nnamdi (Sample)",
      weatherNote: "Floodlit twilight, 23°C",
      reportSummary:
        "Live sample match showcasing real-time Server-Sent Events scoreboard updates, interactive tactical pitch lineups, live event timeline, and supporter MOTM voting.",
      isFeatured: true,
      isSample: true,
    })
    .returning();

  await insertApprovedLineup(liveMatch.id, liveHome.id, "4-3-3", "locked");
  await insertApprovedLineup(liveMatch.id, liveAway.id, "4-2-3-1", "locked");

  await db.insert(matchStatistics).values({
    matchId: liveMatch.id,
    homePossession: 57,
    awayPossession: 43,
    homeShots: 13,
    awayShots: 8,
    homeShotsOnTarget: 6,
    awayShotsOnTarget: 3,
    homeCorners: 7,
    awayCorners: 3,
    homeFouls: 9,
    awayFouls: 12,
    homeOffsides: 2,
    awayOffsides: 1,
    homeSaves: 2,
    awaySaves: 4,
    homePasses: 412,
    awayPasses: 309,
  });

  await db.insert(matchOfficials).values([
    { matchId: liveMatch.id, role: "referee", officialName: "Ref. C. Nnamdi (Sample)" },
    { matchId: liveMatch.id, role: "assistant_1", officialName: "AR1. I. Bello (Sample)" },
    { matchId: liveMatch.id, role: "assistant_2", officialName: "AR2. E. Osei (Sample)" },
    { matchId: liveMatch.id, role: "fourth_official", officialName: "4th. A. Lawal (Sample)" },
  ]);

  await db.insert(matchEvents).values([
    {
      matchId: liveMatch.id,
      teamId: liveHome.id,
      playerId: lhSquad[9].id,
      relatedPlayerId: lhSquad[7].id,
      eventType: "goal",
      minute: 18,
      half: "1H",
      description: "Low curled strike into the far bottom corner.",
      approvalStatus: "approved",
    },
    {
      matchId: liveMatch.id,
      teamId: liveAway.id,
      playerId: laSquad[6].id,
      eventType: "yellow_card",
      minute: 29,
      half: "1H",
      description: "Late midfield tackle stopping a counter-attack.",
      approvalStatus: "approved",
    },
    {
      matchId: liveMatch.id,
      teamId: liveAway.id,
      playerId: laSquad[10].id,
      relatedPlayerId: laSquad[9].id,
      eventType: "goal",
      minute: 41,
      half: "1H",
      description: "Near-post header from an inswinging cross.",
      approvalStatus: "approved",
    },
    {
      matchId: liveMatch.id,
      teamId: liveHome.id,
      playerId: lhSquad[8].id,
      relatedPlayerId: lhSquad[1].id,
      eventType: "goal",
      minute: 56,
      half: "2H",
      description: "Composed volley following overlapping wing play.",
      approvalStatus: "approved",
    },
    {
      matchId: liveMatch.id,
      teamId: liveAway.id,
      playerId: laSquad[13].id,
      relatedPlayerId: laSquad[8].id,
      eventType: "substitution",
      minute: 62,
      half: "2H",
      description: "Fresh attacking legs on the flank.",
      approvalStatus: "approved",
    },
  ]);

  // Seed a few sample supporter votes for the live match
  await db.insert(supporterInteractions).values([
    { type: "prediction", matchId: liveMatch.id, targetKey: "home", voterFingerprint: "sample-1" },
    { type: "prediction", matchId: liveMatch.id, targetKey: "home", voterFingerprint: "sample-2" },
    { type: "prediction", matchId: liveMatch.id, targetKey: "home", voterFingerprint: "sample-3" },
    { type: "prediction", matchId: liveMatch.id, targetKey: "draw", voterFingerprint: "sample-4" },
    { type: "prediction", matchId: liveMatch.id, targetKey: "away", voterFingerprint: "sample-5" },
    { type: "motm_vote", matchId: liveMatch.id, targetKey: String(lhSquad[9].id), voterFingerprint: "sample-m1" },
    { type: "motm_vote", matchId: liveMatch.id, targetKey: String(lhSquad[9].id), voterFingerprint: "sample-m2" },
    { type: "motm_vote", matchId: liveMatch.id, targetKey: String(lhSquad[8].id), voterFingerprint: "sample-m3" },
    { type: "motm_vote", matchId: liveMatch.id, targetKey: String(laSquad[10].id), voterFingerprint: "sample-m4" },
  ]);

  // Upcoming fixtures (rest of MD 5 + MD 6 + MD 7)
  const upcomingSpec: Array<[number, number, number, number, number, string]> = [
    // [mdIdx, hIdx, aIdx, daysAhead, hourUtc, status]
    [4, 2, 3, 1, 15, "scheduled"],
    [4, 4, 6, 1, 17, "scheduled"],
    [4, 5, 7, 2, 16, "scheduled"],

    [5, 0, 5, 6, 15, "scheduled"],
    [5, 1, 4, 6, 17, "scheduled"],
    [5, 3, 6, 7, 15, "scheduled"],
    [5, 2, 7, 7, 17, "postponed"],

    [6, 6, 0, 13, 16, "scheduled"],
    [6, 7, 1, 13, 18, "scheduled"],
    [6, 4, 2, 14, 15, "scheduled"],
    [6, 5, 3, 14, 17, "scheduled"],
  ];

  for (let i = 0; i < upcomingSpec.length; i++) {
    const [mdIdx, hIdx, aIdx, daysAhead, hourUtc, status] = upcomingSpec[i];
    const kickoff = new Date(now + daysAhead * dayMs);
    kickoff.setUTCHours(hourUtc, 0, 0, 0);
    await db.insert(matches).values({
      competitionId: mainComp.id,
      seasonId: activeSeason.id,
      matchdayId: mdRows[mdIdx].id,
      venueId: insertedVenues[i % insertedVenues.length].id,
      homeTeamId: insertedTeams[hIdx].id,
      awayTeamId: insertedTeams[aIdx].id,
      stage: "regular",
      kickoffAt: kickoff,
      status,
      isFeatured: i === 0,
      isSample: true,
    });
  }

  // Knockout Cup sample bracket (QF completed, SF scheduled, Final placeholder)
  const cupMds = await db
    .insert(matchdays)
    .values([
      { competitionId: cupComp.id, number: 1, name: "Quarter-Finals", stage: "quarter_final" },
      { competitionId: cupComp.id, number: 2, name: "Semi-Finals", stage: "semi_final" },
      { competitionId: cupComp.id, number: 3, name: "Grand Final", stage: "final" },
    ])
    .returning();

  await db.insert(matches).values([
    {
      competitionId: cupComp.id,
      seasonId: activeSeason.id,
      matchdayId: cupMds[0].id,
      venueId: insertedVenues[0].id,
      homeTeamId: insertedTeams[0].id,
      awayTeamId: insertedTeams[7].id,
      stage: "quarter_final",
      bracketSlot: "QF1",
      kickoffAt: new Date(now - 10 * dayMs),
      status: "full_time",
      homeScore: 2,
      awayScore: 0,
      isSample: true,
    },
    {
      competitionId: cupComp.id,
      seasonId: activeSeason.id,
      matchdayId: cupMds[0].id,
      venueId: insertedVenues[1].id,
      homeTeamId: insertedTeams[3].id,
      awayTeamId: insertedTeams[4].id,
      stage: "quarter_final",
      bracketSlot: "QF2",
      kickoffAt: new Date(now - 10 * dayMs),
      status: "full_time",
      homeScore: 1,
      awayScore: 1,
      homePenaltyScore: 4,
      awayPenaltyScore: 2,
      isSample: true,
    },
    {
      competitionId: cupComp.id,
      seasonId: activeSeason.id,
      matchdayId: cupMds[0].id,
      venueId: insertedVenues[0].id,
      homeTeamId: insertedTeams[1].id,
      awayTeamId: insertedTeams[6].id,
      stage: "quarter_final",
      bracketSlot: "QF3",
      kickoffAt: new Date(now - 9 * dayMs),
      status: "full_time",
      homeScore: 3,
      awayScore: 1,
      isSample: true,
    },
    {
      competitionId: cupComp.id,
      seasonId: activeSeason.id,
      matchdayId: cupMds[0].id,
      venueId: insertedVenues[2].id,
      homeTeamId: insertedTeams[2].id,
      awayTeamId: insertedTeams[5].id,
      stage: "quarter_final",
      bracketSlot: "QF4",
      kickoffAt: new Date(now - 9 * dayMs),
      status: "full_time",
      homeScore: 2,
      awayScore: 1,
      isSample: true,
    },
    {
      competitionId: cupComp.id,
      seasonId: activeSeason.id,
      matchdayId: cupMds[1].id,
      venueId: insertedVenues[0].id,
      homeTeamId: insertedTeams[0].id,
      awayTeamId: insertedTeams[3].id,
      stage: "semi_final",
      bracketSlot: "SF1",
      kickoffAt: new Date(now + 18 * dayMs),
      status: "scheduled",
      isSample: true,
    },
    {
      competitionId: cupComp.id,
      seasonId: activeSeason.id,
      matchdayId: cupMds[1].id,
      venueId: insertedVenues[0].id,
      homeTeamId: insertedTeams[1].id,
      awayTeamId: insertedTeams[2].id,
      stage: "semi_final",
      bracketSlot: "SF2",
      kickoffAt: new Date(now + 19 * dayMs),
      status: "scheduled",
      isSample: true,
    },
  ]);

  // Archived 2024/25 sample matches so Archives & Player career stats show rich historical data
  const archiveMd = await db
    .insert(matchdays)
    .values({
      competitionId: archiveComp.id,
      number: 1,
      name: "Archived Sample Round",
      stage: "regular",
    })
    .returning();

  const archiveSpec: Array<[number, number, number, number]> = [
    [0, 1, 2, 1],
    [0, 2, 3, 1],
    [0, 3, 2, 0],
    [1, 2, 2, 1],
    [1, 3, 1, 1],
    [2, 3, 2, 1],
    [4, 5, 2, 0],
    [4, 6, 1, 1],
    [5, 7, 2, 1],
    [6, 7, 3, 0],
    [0, 4, 2, 1],
    [1, 5, 2, 0],
  ];

  for (let i = 0; i < archiveSpec.length; i++) {
    const [hIdx, aIdx, hs, as] = archiveSpec[i];
    const home = insertedTeams[hIdx];
    const away = insertedTeams[aIdx];
    const hSquad = teamSquads.get(home.id)!;
    const aSquad = teamSquads.get(away.id)!;

    const [am] = await db
      .insert(matches)
      .values({
        competitionId: archiveComp.id,
        seasonId: archiveSeason.id,
        matchdayId: archiveMd[0].id,
        venueId: insertedVenues[0].id,
        homeTeamId: home.id,
        awayTeamId: away.id,
        stage: "regular",
        kickoffAt: new Date(`2025-02-${String(10 + i).padStart(2, "0")}T16:00:00Z`),
        status: "full_time",
        homeScore: hs,
        awayScore: as,
        motmPlayerId: hSquad[9].id,
        isSample: true,
      })
      .returning();

    await insertApprovedLineup(am.id, home.id, "4-3-3", "locked");
    await insertApprovedLineup(am.id, away.id, "4-4-2", "locked");

    const evs: Array<typeof matchEvents.$inferInsert> = [];
    for (let g = 0; g < hs; g++) {
      evs.push({
        matchId: am.id,
        teamId: home.id,
        playerId: hSquad[9 - (g % 2)].id,
        relatedPlayerId: hSquad[7].id,
        eventType: "goal",
        minute: 20 + g * 25,
        half: g === 0 ? "1H" : "2H",
        description: "Archived sample goal.",
        approvalStatus: "approved",
      });
    }
    for (let g = 0; g < as; g++) {
      evs.push({
        matchId: am.id,
        teamId: away.id,
        playerId: aSquad[9].id,
        eventType: "goal",
        minute: 55 + g * 15,
        half: "2H",
        description: "Archived sample goal.",
        approvalStatus: "approved",
      });
    }
    if (evs.length > 0) await db.insert(matchEvents).values(evs);
  }

  // News articles & media assets
  await db.insert(mediaAssets).values([
    {
      fileName: "hero-stadium.jpg",
      originalName: "hero-stadium.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 245000,
      storageProvider: "local",
      url: "/images/hero-stadium.jpg",
      altText: "Floodlit university football stadium pitch at twilight",
      category: "gallery",
      approvalStatus: "approved",
    },
    {
      fileName: "news-kickoff.jpg",
      originalName: "news-kickoff.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 198000,
      storageProvider: "local",
      url: "/images/news-kickoff.jpg",
      altText: "Match ball placed on the centre spot before kickoff",
      category: "news_cover",
      approvalStatus: "approved",
    },
    {
      fileName: "news-training.jpg",
      originalName: "news-training.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 210000,
      storageProvider: "local",
      url: "/images/news-training.jpg",
      altText: "Players warming up ahead of matchday",
      category: "news_cover",
      approvalStatus: "approved",
    },
    {
      fileName: "news-trophy.jpg",
      originalName: "news-trophy.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 185000,
      storageProvider: "local",
      url: "/images/news-trophy.jpg",
      altText: "Championship trophy under stadium spotlight",
      category: "gallery",
      approvalStatus: "approved",
    },
  ]);

  await db.insert(newsArticles).values([
    {
      title: "Platform Launch: Configurable Digital Home for University Football (Sample)",
      slug: "platform-launch-configurable-digital-home-sample",
      excerpt:
        "Welcome to the official progressive web platform dedicated to the Mechatronics Department and powered by Aurenix Technology. All sample competition details can be customised by league administrators.",
      content:
        "This sample announcement demonstrates the competition's editorial newsroom engine.\n\nSupporters can install the platform directly onto Android, iOS, tablet, and desktop home screens for instant standalone access, offline fixture browsing, live scoreboard updates, and low-data browsing across campus.\n\nTeam coaches, match officials, team managers, and news editors operate inside separate, role-protected portals with strict server-side authorisation and complete audit trails.\n\nAdministrators can replace all sample teams, players, branding settings, venues, and announcements once official season registration opens.",
      category: "announcement",
      coverImageUrl: "/images/hero-stadium.jpg",
      authorName: "Competition Desk (Sample)",
      status: "published",
      publishedAt: new Date(now - 1 * dayMs),
      isFeatured: true,
      isSample: true,
    },
    {
      title: "Matchday 5 Live Spotlight: Title Rivals Meet Under the Floodlights (Sample)",
      slug: "matchday-5-live-spotlight-sample",
      excerpt:
        "Tactical formations, verified starting XIs, and key head-to-head matchups ahead of the headline evening clash on Main Stadium Pitch A.",
      content:
        "Both sample sides enter Matchday 5 showing strong attacking momentum and organised midfield pressing.\n\nApproved lineups are automatically published inside the Match Centre prior to kickoff, complete with interactive tactical formation maps, captain designations, and substitute benches.\n\nSupporters watching live or following remotely can cast non-betting match outcome predictions and vote for Player of the Match—even with queued offline sync if campus mobile reception briefly drops.",
      category: "preview",
      coverImageUrl: "/images/news-kickoff.jpg",
      matchId: liveMatch.id,
      authorName: "PRO Newsroom (Sample)",
      status: "published",
      publishedAt: new Date(now - 2 * dayMs),
      isFeatured: true,
      isSample: true,
    },
    {
      title: "Match Report: Clinical Opening Round Sets the Tempo for the Season (Sample)",
      slug: "match-report-opening-round-sample",
      excerpt:
        "A disciplined pressing display, sharp set-piece routines, and a well-earned clean sheet highlighted our sample opening fixture.",
      content:
        "With three unanswered goals and commanding midfield possession, the sample season opened in emphatic style.\n\nEvery verified goal, assist, yellow card, red card, substitution, and clean sheet feeds atomically into the official league standings and Golden Boot leaderboards via PostgreSQL transactions.\n\nRead the full minute-by-minute match timeline and download the official PDF match sheet directly from the Match Centre.",
      category: "report",
      coverImageUrl: "/images/news-training.jpg",
      matchId: firstCompletedMatchId || liveMatch.id,
      authorName: "Editorial Desk (Sample)",
      status: "published",
      publishedAt: new Date(now - 5 * dayMs),
      isFeatured: false,
      isSample: true,
    },
    {
      title: "Knockout Cup Semi-Finals Confirmed as Four Departments Advance (Sample)",
      slug: "knockout-cup-semi-finals-confirmed-sample",
      excerpt:
        "Following four fiercely contested quarter-finals—including a dramatic penalty shootout—the stage is set for the championship semi-finals.",
      content:
        "Inspect the complete Knockout Cup bracket inside the Standings section to view quarter-final scores, penalty shootout records, and scheduled semi-final kickoff times.\n\nCoaches must submit their tactical starting eleven and substitute rosters via the Coach Portal at least 45 minutes prior to kickoff for official administrator verification.",
      category: "media",
      coverImageUrl: "/images/news-trophy.jpg",
      authorName: "Media Team (Sample)",
      status: "published",
      publishedAt: new Date(now - 8 * dayMs),
      isFeatured: false,
      isSample: true,
    },
    {
      title: "Tactical Q&A: Preparing Student Squads for Digital Lineup Deadlines (Sample)",
      slug: "tactical-qa-digital-lineup-deadlines-sample",
      excerpt:
        "How permanent Digital Player IDs and streamlined lineup approval workflows protect competition integrity and reduce matchday delays.",
      content:
        "Every registered athlete receives a permanent, unique Digital Player ID (such as UFL-2026-0001) that preserves career statistics across seasons and transfers while preventing duplicate registrations.\n\nPrivate student verification records remain strictly restricted to authorised administrators and are never exposed on public profile pages.",
      category: "interview",
      coverImageUrl: "/images/news-training.jpg",
      authorName: "PRO Newsroom (Sample)",
      status: "published",
      publishedAt: new Date(now - 12 * dayMs),
      isFeatured: false,
      isSample: true,
    },
  ]);

  await db.insert(announcements).values([
    {
      title: "Sample Competition Data Active",
      body: "All displayed teams, players, scores, and news articles are clearly labelled sample placeholders until official league records are configured.",
      severity: "info",
      audience: "public",
      isPwaBanner: false,
      isPinned: true,
      isActive: true,
    },
    {
      title: "Matchday 6 Fixture Notice: Postponed Tie (Sample)",
      body: "Electrical Athletic (Sample) vs Systems Dynamics SC (Sample) has been marked postponed pending rescheduled pitch confirmation.",
      severity: "important",
      audience: "public",
      isPwaBanner: false,
      isPinned: false,
      isActive: true,
    },
    {
      title: "Lineup Submission Deadline Reminder",
      body: "Coaches must submit official starting XI and substitute rosters at least 45 minutes prior to scheduled kickoff.",
      severity: "important",
      audience: "coaches",
      isPwaBanner: false,
      isPinned: true,
      isActive: true,
    },
  ]);

  // Transactionally compute all standings, team statistics & player statistics!
  await recalculateCompetition(mainComp.id);
  await recalculateCompetition(archiveComp.id);
  await recalculateCompetition(cupComp.id);

  console.log("✔ Seeded complete sample competition, 8 teams, 112 players, live/completed/upcoming matches, knockout bracket, archives, news & announcements.");
  console.log("✔ Recalculated official standings, team statistics, and player statistics.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
