import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  doublePrecision,
  uniqueIndex,
  index,
  primaryKey,
} from "drizzle-orm/pg-core";

// ============================================================================
// 1. AUTHENTICATION, RBAC & SESSIONS
// ============================================================================

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    fullName: text("full_name").notNull(),
    phone: text("phone"),
    avatarUrl: text("avatar_url"),
    isActive: boolean("is_active").notNull().default(true),
    mustChangePassword: boolean("must_change_password").notNull().default(false),
    passwordResetTokenHash: text("password_reset_token_hash"),
    passwordResetExpiresAt: timestamp("password_reset_expires_at", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_users_email").on(t.email)]
);

export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(), // super_admin, competition_admin, match_official, coach, team_manager, news_editor
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  isSystem: boolean("is_system").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const permissions = pgTable("permissions", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  module: text("module").notNull(),
  description: text("description").notNull().default(""),
});

export const rolePermissions = pgTable(
  "role_permissions",
  {
    roleId: integer("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: integer("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permissionId] })]
);

export const userRoles = pgTable(
  "user_roles",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: integer("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    grantedById: integer("granted_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_user_roles_user_role").on(t.userId, t.roleId),
    index("idx_user_roles_user").on(t.userId),
  ]
);

export const sessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    tokenHash: text("token_hash").notNull().unique(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_sessions_user").on(t.userId),
    index("idx_sessions_expires").on(t.expiresAt),
  ]
);

// ============================================================================
// 2. SEASONS, COMPETITIONS, TEAMS & ASSIGNMENTS
// ============================================================================

export const teams = pgTable(
  "teams",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    shortName: text("short_name").notNull(),
    slug: text("slug").notNull().unique(),
    logoUrl: text("logo_url"),
    primaryColor: text("primary_color").notNull().default("#059669"),
    secondaryColor: text("secondary_color").notNull().default("#0F172A"),
    department: text("department").notNull().default("Configurable Department"),
    foundedYear: integer("founded_year"),
    homeGround: text("home_ground"),
    bio: text("bio").notNull().default(""),
    coachName: text("coach_name"),
    managerName: text("manager_name"),
    status: text("status").notNull().default("active"), // active, archived, suspended
    isSample: boolean("is_sample").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_teams_status").on(t.status)]
);

export const seasons = pgTable(
  "seasons",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    status: text("status").notNull().default("active"), // upcoming, active, archived
    championTeamId: integer("champion_team_id").references(() => teams.id, { onDelete: "set null" }),
    summary: text("summary").notNull().default(""),
    isSample: boolean("is_sample").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_seasons_status").on(t.status)]
);

export const competitions = pgTable(
  "competitions",
  {
    id: serial("id").primaryKey(),
    seasonId: integer("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    shortName: text("short_name").notNull(),
    slug: text("slug").notNull().unique(),
    format: text("format").notNull().default("league"), // league, group_knockout, knockout
    pointsWin: integer("points_win").notNull().default(3),
    pointsDraw: integer("points_draw").notNull().default(1),
    pointsLoss: integer("points_loss").notNull().default(0),
    tieBreakRulesJson: jsonb("tie_break_rules_json")
      .$type<string[]>()
      .notNull()
      .default(["points", "goal_difference", "goals_for", "head_to_head", "wins", "fair_play"]),
    qualificationSpots: integer("qualification_spots").notNull().default(4),
    relegationSpots: integer("relegation_spots").notNull().default(2),
    maxSquadSize: integer("max_squad_size").notNull().default(28),
    lineupDeadlineMinutes: integer("lineup_deadline_minutes").notNull().default(45),
    allowMultiTeamRegistration: boolean("allow_multi_team_registration").notNull().default(false),
    isPrimary: boolean("is_primary").notNull().default(false),
    isSample: boolean("is_sample").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_competitions_season").on(t.seasonId)]
);

export const competitionTeams = pgTable(
  "competition_teams",
  {
    id: serial("id").primaryKey(),
    competitionId: integer("competition_id")
      .notNull()
      .references(() => competitions.id, { onDelete: "cascade" }),
    teamId: integer("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    groupName: text("group_name"),
    seed: integer("seed"),
    registeredAt: timestamp("registered_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_competition_teams").on(t.competitionId, t.teamId),
    index("idx_comp_teams_comp").on(t.competitionId),
  ]
);

export const coachTeamAssignments = pgTable(
  "coach_team_assignments",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    teamId: integer("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    seasonId: integer("season_id").references(() => seasons.id, { onDelete: "set null" }),
    title: text("title").notNull().default("Head Coach"),
    isActive: boolean("is_active").notNull().default(true),
    assignedById: integer("assigned_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_coach_team_active").on(t.userId, t.teamId),
    index("idx_coach_assign_user").on(t.userId),
  ]
);

export const teamManagerAssignments = pgTable(
  "team_manager_assignments",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    teamId: integer("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    seasonId: integer("season_id").references(() => seasons.id, { onDelete: "set null" }),
    title: text("title").notNull().default("Team Manager"),
    isActive: boolean("is_active").notNull().default(true),
    assignedById: integer("assigned_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_manager_team_active").on(t.userId, t.teamId),
    index("idx_manager_assign_user").on(t.userId),
  ]
);

// ============================================================================
// 3. DIGITAL PLAYER ID, REGISTRATION & TRANSFERS
// ============================================================================

export const players = pgTable(
  "players",
  {
    id: serial("id").primaryKey(),
    publicId: text("public_id").notNull().unique(), // Permanent e.g. UFL-2026-0001
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    fullName: text("full_name").notNull(),
    // Private fields — NEVER returned on public endpoints!
    dateOfBirth: text("date_of_birth"),
    studentIdNumber: text("student_id_number"),
    email: text("email"),
    phone: text("phone"),
    eligibilityNotes: text("eligibility_notes"),
    // Public profile metadata
    nationality: text("nationality"),
    preferredFoot: text("preferred_foot").default("Right"),
    heightCm: integer("height_cm"),
    primaryPosition: text("primary_position").notNull().default("MID"), // GK, DEF, MID, FWD
    secondaryPosition: text("secondary_position"),
    photoUrl: text("photo_url"),
    registrationStatus: text("registration_status").notNull().default("approved"), // pending, approved, suspended, archived
    isSample: boolean("is_sample").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_players_public_id").on(t.publicId),
    index("idx_players_status").on(t.registrationStatus),
    index("idx_players_full_name").on(t.fullName),
  ]
);

export const playerIdentifiers = pgTable(
  "player_identifiers",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    idType: text("id_type").notNull(), // digital_id, matric_hash, dedupe_key
    idValue: text("id_value").notNull().unique(),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
    issuedById: integer("issued_by_id").references(() => users.id, { onDelete: "set null" }),
  },
  (t) => [index("idx_player_identifiers_player").on(t.playerId)]
);

export const teamMemberships = pgTable(
  "team_memberships",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    teamId: integer("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    seasonId: integer("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    competitionId: integer("competition_id").references(() => competitions.id, { onDelete: "set null" }),
    jerseyNumber: integer("jersey_number").notNull(),
    squadRole: text("squad_role").notNull().default("Squad Player"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    leftAt: timestamp("left_at", { withTimezone: true }),
    isActive: boolean("is_active").notNull().default(true),
    status: text("status").notNull().default("active"), // active, transferred, released, suspended
  },
  (t) => [
    index("idx_memberships_team_active").on(t.teamId, t.isActive),
    index("idx_memberships_player_active").on(t.playerId, t.isActive),
    index("idx_memberships_season").on(t.seasonId),
  ]
);

export const playerRegistrationRequests = pgTable(
  "player_registration_requests",
  {
    id: serial("id").primaryKey(),
    teamId: integer("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    seasonId: integer("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    competitionId: integer("competition_id").references(() => competitions.id, { onDelete: "set null" }),
    requestedById: integer("requested_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    requestType: text("request_type").notNull().default("new_registration"), // new_registration, correction
    existingPlayerId: integer("existing_player_id").references(() => players.id, { onDelete: "set null" }),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    dateOfBirth: text("date_of_birth"),
    studentIdNumber: text("student_id_number"),
    studentIdHash: text("student_id_hash"),
    primaryPosition: text("primary_position").notNull().default("MID"),
    jerseyNumber: integer("jersey_number").notNull(),
    heightCm: integer("height_cm"),
    preferredFoot: text("preferred_foot").default("Right"),
    photoUrl: text("photo_url"),
    notes: text("notes").notNull().default(""),
    status: text("status").notNull().default("pending"), // pending, approved, rejected
    reviewedById: integer("reviewed_by_id").references(() => users.id, { onDelete: "set null" }),
    reviewNotes: text("review_notes"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdPlayerId: integer("created_player_id").references(() => players.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_reg_req_status").on(t.status),
    index("idx_reg_req_team").on(t.teamId),
  ]
);

export const playerTransferRequests = pgTable(
  "player_transfer_requests",
  {
    id: serial("id").primaryKey(),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    fromTeamId: integer("from_team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    toTeamId: integer("to_team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    seasonId: integer("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    competitionId: integer("competition_id").references(() => competitions.id, { onDelete: "set null" }),
    requestedById: integer("requested_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    requestedJerseyNumber: integer("requested_jersey_number"),
    reason: text("reason").notNull().default(""),
    status: text("status").notNull().default("pending"), // pending, approved, rejected
    reviewedById: integer("reviewed_by_id").references(() => users.id, { onDelete: "set null" }),
    reviewNotes: text("review_notes"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_transfer_req_status").on(t.status)]
);

// ============================================================================
// 4. VENUES, MATCHDAYS, MATCHES, EVENTS, STATS & OFFICIALS
// ============================================================================

export const venues = pgTable("venues", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  code: text("code").notNull().unique(),
  address: text("address").notNull().default("University Sports Complex (Configurable)"),
  surface: text("surface").notNull().default("Natural Turf"),
  capacity: integer("capacity"),
  notes: text("notes").notNull().default(""),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const matchdays = pgTable(
  "matchdays",
  {
    id: serial("id").primaryKey(),
    competitionId: integer("competition_id")
      .notNull()
      .references(() => competitions.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    name: text("name").notNull(),
    stage: text("stage").notNull().default("regular"), // regular, group, quarter_final, semi_final, final
    startDate: text("start_date"),
    endDate: text("end_date"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_matchdays_comp").on(t.competitionId)]
);

export const matches = pgTable(
  "matches",
  {
    id: serial("id").primaryKey(),
    competitionId: integer("competition_id")
      .notNull()
      .references(() => competitions.id, { onDelete: "cascade" }),
    seasonId: integer("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    matchdayId: integer("matchday_id").references(() => matchdays.id, { onDelete: "set null" }),
    venueId: integer("venue_id").references(() => venues.id, { onDelete: "set null" }),
    homeTeamId: integer("home_team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "restrict" }),
    awayTeamId: integer("away_team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "restrict" }),
    groupName: text("group_name"),
    stage: text("stage").notNull().default("regular"),
    bracketSlot: text("bracket_slot"),
    kickoffAt: timestamp("kickoff_at", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("scheduled"), // scheduled, live, half_time, full_time, postponed, cancelled
    minute: integer("minute"),
    homeScore: integer("home_score").notNull().default(0),
    awayScore: integer("away_score").notNull().default(0),
    homeHalftimeScore: integer("home_halftime_score"),
    awayHalftimeScore: integer("away_halftime_score"),
    homePenaltyScore: integer("home_penalty_score"),
    awayPenaltyScore: integer("away_penalty_score"),
    motmPlayerId: integer("motm_player_id").references(() => players.id, { onDelete: "set null" }),
    attendance: integer("attendance"),
    refereeName: text("referee_name"),
    weatherNote: text("weather_note"),
    reportSummary: text("report_summary"),
    officialReportStatus: text("official_report_status").notNull().default("none"), // none, submitted, approved, rejected
    officialReportNotes: text("official_report_notes"),
    officialReportSubmittedById: integer("official_report_submitted_by_id").references(() => users.id, { onDelete: "set null" }),
    officialReportReviewedById: integer("official_report_reviewed_by_id").references(() => users.id, { onDelete: "set null" }),
    highlightUrl: text("highlight_url"),
    lineupPublishedAt: timestamp("lineup_published_at", { withTimezone: true }),
    lineupLockedAt: timestamp("lineup_locked_at", { withTimezone: true }),
    isFeatured: boolean("is_featured").notNull().default(false),
    isSample: boolean("is_sample").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_matches_comp_status").on(t.competitionId, t.status),
    index("idx_matches_kickoff").on(t.kickoffAt),
    index("idx_matches_home").on(t.homeTeamId),
    index("idx_matches_away").on(t.awayTeamId),
  ]
);

export const matchEvents = pgTable(
  "match_events",
  {
    id: serial("id").primaryKey(),
    matchId: integer("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    teamId: integer("team_id").references(() => teams.id, { onDelete: "set null" }),
    playerId: integer("player_id").references(() => players.id, { onDelete: "set null" }),
    relatedPlayerId: integer("related_player_id").references(() => players.id, { onDelete: "set null" }), // assist or subbed-off player
    eventType: text("event_type").notNull(), // goal, own_goal, penalty_goal, penalty_missed, yellow_card, red_card, second_yellow, substitution, injury, incident
    minute: integer("minute").notNull(),
    addedTime: integer("added_time").notNull().default(0),
    half: text("half").notNull().default("1H"), // 1H, 2H, ET1, ET2, PEN
    description: text("description").notNull().default(""),
    approvalStatus: text("approval_status").notNull().default("approved"), // pending, approved, rejected
    recordedById: integer("recorded_by_id").references(() => users.id, { onDelete: "set null" }),
    approvedById: integer("approved_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_match_events_match").on(t.matchId),
    index("idx_match_events_player").on(t.playerId),
    index("idx_match_events_approval").on(t.approvalStatus),
  ]
);

export const matchStatistics = pgTable("match_statistics", {
  id: serial("id").primaryKey(),
  matchId: integer("match_id")
    .notNull()
    .unique()
    .references(() => matches.id, { onDelete: "cascade" }),
  homePossession: integer("home_possession").notNull().default(50),
  awayPossession: integer("away_possession").notNull().default(50),
  homeShots: integer("home_shots").notNull().default(0),
  awayShots: integer("away_shots").notNull().default(0),
  homeShotsOnTarget: integer("home_shots_on_target").notNull().default(0),
  awayShotsOnTarget: integer("away_shots_on_target").notNull().default(0),
  homeCorners: integer("home_corners").notNull().default(0),
  awayCorners: integer("away_corners").notNull().default(0),
  homeFouls: integer("home_fouls").notNull().default(0),
  awayFouls: integer("away_fouls").notNull().default(0),
  homeOffsides: integer("home_offsides").notNull().default(0),
  awayOffsides: integer("away_offsides").notNull().default(0),
  homeSaves: integer("home_saves").notNull().default(0),
  awaySaves: integer("away_saves").notNull().default(0),
  homePasses: integer("home_passes").notNull().default(0),
  awayPasses: integer("away_passes").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const matchOfficials = pgTable(
  "match_officials",
  {
    id: serial("id").primaryKey(),
    matchId: integer("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    role: text("role").notNull().default("referee"), // referee, assistant_1, assistant_2, fourth_official, match_commissioner
    officialName: text("official_name").notNull(),
    assignedById: integer("assigned_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_match_officials_match").on(t.matchId),
    index("idx_match_officials_user").on(t.userId),
  ]
);

// ============================================================================
// 5. LINEUPS & APPROVAL WORKFLOW
// ============================================================================

export const lineups = pgTable(
  "lineups",
  {
    id: serial("id").primaryKey(),
    matchId: integer("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    teamId: integer("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    formation: text("formation").notNull().default("4-3-3"),
    status: text("status").notNull().default("draft"), // draft, submitted, approved, rejected, locked
    captainPlayerId: integer("captain_player_id").references(() => players.id, { onDelete: "set null" }),
    goalkeeperPlayerId: integer("goalkeeper_player_id").references(() => players.id, { onDelete: "set null" }),
    coachNotes: text("coach_notes").notNull().default(""),
    rejectionReason: text("rejection_reason"),
    version: integer("version").notNull().default(1),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    updatedById: integer("updated_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_lineups_match_team").on(t.matchId, t.teamId),
    index("idx_lineups_status").on(t.status),
  ]
);

export const lineupPlayers = pgTable(
  "lineup_players",
  {
    id: serial("id").primaryKey(),
    lineupId: integer("lineup_id")
      .notNull()
      .references(() => lineups.id, { onDelete: "cascade" }),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    slotType: text("slot_type").notNull().default("starter"), // starter, substitute
    positionLabel: text("position_label").notNull().default("CM"),
    slotIndex: integer("slot_index").notNull().default(0),
    pitchX: doublePrecision("pitch_x").notNull().default(50), // 0..100
    pitchY: doublePrecision("pitch_y").notNull().default(50), // 0..100
    jerseyNumber: integer("jersey_number").notNull().default(1),
    isCaptain: boolean("is_captain").notNull().default(false),
    isGoalkeeper: boolean("is_goalkeeper").notNull().default(false),
  },
  (t) => [
    uniqueIndex("uq_lineup_players_lineup_player").on(t.lineupId, t.playerId),
    index("idx_lineup_players_lineup").on(t.lineupId),
  ]
);

export const lineupSubmissions = pgTable(
  "lineup_submissions",
  {
    id: serial("id").primaryKey(),
    lineupId: integer("lineup_id")
      .notNull()
      .references(() => lineups.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    submittedById: integer("submitted_by_id").references(() => users.id, { onDelete: "set null" }),
    formation: text("formation").notNull(),
    snapshotJson: jsonb("snapshot_json").notNull(),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_lineup_sub_lineup").on(t.lineupId)]
);

export const lineupApprovals = pgTable(
  "lineup_approvals",
  {
    id: serial("id").primaryKey(),
    lineupId: integer("lineup_id")
      .notNull()
      .references(() => lineups.id, { onDelete: "cascade" }),
    submissionId: integer("submission_id").references(() => lineupSubmissions.id, { onDelete: "set null" }),
    decision: text("decision").notNull(), // approved, rejected, locked, unlocked
    reviewedById: integer("reviewed_by_id").references(() => users.id, { onDelete: "set null" }),
    reason: text("reason").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_lineup_appr_lineup").on(t.lineupId)]
);

// ============================================================================
// 6. DERIVED STANDINGS & AGGREGATED STATISTICS (RECALCULATED IN TRANSACTIONS)
// ============================================================================

export const standings = pgTable(
  "standings",
  {
    id: serial("id").primaryKey(),
    competitionId: integer("competition_id")
      .notNull()
      .references(() => competitions.id, { onDelete: "cascade" }),
    seasonId: integer("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    teamId: integer("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    groupName: text("group_name"),
    position: integer("position").notNull().default(1),
    played: integer("played").notNull().default(0),
    won: integer("won").notNull().default(0),
    drawn: integer("drawn").notNull().default(0),
    lost: integer("lost").notNull().default(0),
    goalsFor: integer("goals_for").notNull().default(0),
    goalsAgainst: integer("goals_against").notNull().default(0),
    goalDifference: integer("goal_difference").notNull().default(0),
    points: integer("points").notNull().default(0),
    form: text("form").notNull().default(""), // e.g. "W,D,W,W,L"
    cleanSheets: integer("clean_sheets").notNull().default(0),
    yellowCards: integer("yellow_cards").notNull().default(0),
    redCards: integer("red_cards").notNull().default(0),
    zone: text("zone").notNull().default("neutral"), // qualification, playoff, neutral, relegation
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_standings_comp_team").on(t.competitionId, t.teamId),
    index("idx_standings_comp_pos").on(t.competitionId, t.position),
  ]
);

export const playerStatistics = pgTable(
  "player_statistics",
  {
    id: serial("id").primaryKey(),
    seasonId: integer("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    competitionId: integer("competition_id")
      .notNull()
      .references(() => competitions.id, { onDelete: "cascade" }),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    teamId: integer("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    appearances: integer("appearances").notNull().default(0),
    starts: integer("starts").notNull().default(0),
    minutesPlayed: integer("minutes_played").notNull().default(0),
    goals: integer("goals").notNull().default(0),
    penaltyGoals: integer("penalty_goals").notNull().default(0),
    ownGoals: integer("own_goals").notNull().default(0),
    assists: integer("assists").notNull().default(0),
    cleanSheets: integer("clean_sheets").notNull().default(0),
    yellowCards: integer("yellow_cards").notNull().default(0),
    redCards: integer("red_cards").notNull().default(0),
    motmAwards: integer("motm_awards").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_player_stats_comp_player_team").on(t.competitionId, t.playerId, t.teamId),
    index("idx_player_stats_goals").on(t.competitionId, t.goals),
  ]
);

export const teamStatistics = pgTable(
  "team_statistics",
  {
    id: serial("id").primaryKey(),
    seasonId: integer("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    competitionId: integer("competition_id")
      .notNull()
      .references(() => competitions.id, { onDelete: "cascade" }),
    teamId: integer("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    played: integer("played").notNull().default(0),
    won: integer("won").notNull().default(0),
    drawn: integer("drawn").notNull().default(0),
    lost: integer("lost").notNull().default(0),
    goalsFor: integer("goals_for").notNull().default(0),
    goalsAgainst: integer("goals_against").notNull().default(0),
    cleanSheets: integer("clean_sheets").notNull().default(0),
    homeWon: integer("home_won").notNull().default(0),
    awayWon: integer("away_won").notNull().default(0),
    avgPossession: integer("avg_possession").notNull().default(50),
    totalShots: integer("total_shots").notNull().default(0),
    yellowCards: integer("yellow_cards").notNull().default(0),
    redCards: integer("red_cards").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("uq_team_stats_comp_team").on(t.competitionId, t.teamId)]
);

// ============================================================================
// 7. NEWS, ANNOUNCEMENTS, MEDIA ASSETS (URLs ONLY — NEVER BINARY IN DB)
// ============================================================================

export const newsArticles = pgTable(
  "news_articles",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    excerpt: text("excerpt").notNull(),
    content: text("content").notNull(),
    category: text("category").notNull().default("announcement"), // preview, report, announcement, interview, media
    coverImageUrl: text("cover_image_url"),
    videoUrl: text("video_url"),
    matchId: integer("match_id").references(() => matches.id, { onDelete: "set null" }),
    authorId: integer("author_id").references(() => users.id, { onDelete: "set null" }),
    authorName: text("author_name").notNull().default("Competition Editorial Desk"),
    status: text("status").notNull().default("published"), // draft, pending_review, published, archived
    publishedAt: timestamp("published_at", { withTimezone: true }),
    isFeatured: boolean("is_featured").notNull().default(false),
    isSample: boolean("is_sample").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_news_status_pub").on(t.status, t.publishedAt),
    index("idx_news_category").on(t.category),
  ]
);

export const announcements = pgTable(
  "announcements",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    severity: text("severity").notNull().default("info"), // info, important, urgent
    audience: text("audience").notNull().default("public"), // public, coaches, officials, all_portals
    isPwaBanner: boolean("is_pwa_banner").notNull().default(false),
    isPinned: boolean("is_pinned").notNull().default(false),
    startsAt: timestamp("starts_at", { withTimezone: true }).defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdById: integer("created_by_id").references(() => users.id, { onDelete: "set null" }),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_announcements_active").on(t.isActive, t.audience)]
);

export const mediaAssets = pgTable(
  "media_assets",
  {
    id: serial("id").primaryKey(),
    fileName: text("file_name").notNull().unique(),
    originalName: text("original_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    storageProvider: text("storage_provider").notNull().default("local"), // local, vercel_blob, external_url
    url: text("url").notNull(),
    altText: text("alt_text").notNull().default(""),
    category: text("category").notNull().default("gallery"), // team_logo, player_photo, news_cover, gallery, highlight_thumb
    teamId: integer("team_id").references(() => teams.id, { onDelete: "set null" }),
    matchId: integer("match_id").references(() => matches.id, { onDelete: "set null" }),
    uploadedById: integer("uploaded_by_id").references(() => users.id, { onDelete: "set null" }),
    approvalStatus: text("approval_status").notNull().default("approved"), // pending, approved, rejected
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_media_category").on(t.category)]
);

// ============================================================================
// 8. NOTIFICATIONS, AUDIT LOGS, SYSTEM SETTINGS & SUPPORTER INTERACTIONS
// ============================================================================

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    targetRole: text("target_role"),
    targetTeamId: integer("target_team_id").references(() => teams.id, { onDelete: "cascade" }),
    type: text("type").notNull().default("system"), // fixture, lineup_deadline, lineup_decision, registration_decision, transfer, announcement, match_report
    title: text("title").notNull(),
    body: text("body").notNull(),
    linkUrl: text("link_url"),
    isRead: boolean("is_read").notNull().default(false),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_notif_user").on(t.userId, t.isRead),
    index("idx_notif_team").on(t.targetTeamId),
  ]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    actorUserId: integer("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    actorEmail: text("actor_email"),
    actorRole: text("actor_role"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    summary: text("summary").notNull(),
    metadataJson: jsonb("metadata_json"),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_audit_created").on(t.createdAt),
    index("idx_audit_entity").on(t.entityType, t.entityId),
  ]
);

export const systemSettings = pgTable("system_settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  valueJson: jsonb("value_json").notNull(),
  description: text("description").notNull().default(""),
  isPublic: boolean("is_public").notNull().default(false),
  updatedById: integer("updated_by_id").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const supporterInteractions = pgTable(
  "supporter_interactions",
  {
    id: serial("id").primaryKey(),
    type: text("type").notNull(), // motm_vote, prediction
    matchId: integer("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    targetKey: text("target_key").notNull(), // playerId or 'home' | 'draw' | 'away'
    voterFingerprint: text("voter_fingerprint").notNull(),
    metadataJson: jsonb("metadata_json"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_supporter_vote").on(t.type, t.matchId, t.voterFingerprint),
    index("idx_supporter_match").on(t.matchId, t.type),
  ]
);
