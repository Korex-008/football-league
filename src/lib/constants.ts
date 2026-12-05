export const REQUIRED_FOOTER_DEDICATION = "Dedicated to the Mechatronics Department";
export const REQUIRED_FOOTER_POWERED_BY = "Powered by Aurenix Technology";

export const ROLE_SLUGS = {
  SUPER_ADMIN: "super_admin",
  COMPETITION_ADMIN: "competition_admin",
  MATCH_OFFICIAL: "match_official",
  COACH: "coach",
  TEAM_MANAGER: "team_manager",
  NEWS_EDITOR: "news_editor",
} as const;

export type RoleSlug = (typeof ROLE_SLUGS)[keyof typeof ROLE_SLUGS];

export const ROLE_DEFINITIONS: Array<{
  slug: RoleSlug;
  name: string;
  description: string;
  defaultPortal: string;
  permissions: string[];
}> = [
  {
    slug: "super_admin",
    name: "Super Admin",
    description: "Highest authority across accounts, branding, competitions, official records, approvals, audit logs, and system settings.",
    defaultPortal: "/admin",
    permissions: [
      "admin.users.manage",
      "admin.settings.manage",
      "admin.audit.read",
      "admin.exports.all",
      "competitions.manage",
      "teams.manage",
      "players.manage",
      "players.private.read",
      "fixtures.manage",
      "officials.assign",
      "scores.official.write",
      "events.approve",
      "lineups.review",
      "lineups.unlock",
      "registrations.review",
      "transfers.review",
      "reports.review",
      "news.manage",
      "news.publish",
      "announcements.manage",
      "media.manage",
    ],
  },
  {
    slug: "competition_admin",
    name: "Competition Admin",
    description: "Manages seasons, teams, players, fixtures, official scores, match approvals, lineups, and registrations.",
    defaultPortal: "/admin",
    permissions: [
      "admin.audit.read",
      "admin.exports.all",
      "competitions.manage",
      "teams.manage",
      "players.manage",
      "players.private.read",
      "fixtures.manage",
      "officials.assign",
      "scores.official.write",
      "events.approve",
      "lineups.review",
      "registrations.review",
      "transfers.review",
      "reports.review",
      "announcements.manage",
      "media.manage",
    ],
  },
  {
    slug: "match_official",
    name: "Match Official",
    description: "Referee or official accessing assigned matches, submitting match reports, incidents, statistics, and event proposals.",
    defaultPortal: "/official",
    permissions: ["official.matches.read", "official.events.submit", "official.reports.submit"],
  },
  {
    slug: "coach",
    name: "Coach",
    description: "Assigned strictly to a specific team to manage lineup drafts, interactive formations, submissions, and player requests.",
    defaultPortal: "/coach",
    permissions: [
      "coach.team.read",
      "coach.lineups.write",
      "coach.lineups.submit",
      "coach.registrations.request",
      "coach.transfers.request",
    ],
  },
  {
    slug: "team_manager",
    name: "Team Manager",
    description: "Assigned strictly to a specific team to maintain permitted team metadata and submit registration or transfer requests.",
    defaultPortal: "/manager",
    permissions: [
      "manager.team.read",
      "manager.team.update_permitted",
      "manager.registrations.request",
      "manager.transfers.request",
    ],
  },
  {
    slug: "news_editor",
    name: "News Editor",
    description: "PRO / Newsroom editor creating previews, reports, interviews, announcements, and uploading approved media.",
    defaultPortal: "/newsroom",
    permissions: ["news.manage", "news.publish", "announcements.manage", "media.manage"],
  },
];

export const ALL_PERMISSIONS: Array<{ slug: string; name: string; module: string }> = [
  { slug: "admin.users.manage", name: "Manage Users & Roles", module: "admin" },
  { slug: "admin.settings.manage", name: "Manage System Settings & Branding", module: "admin" },
  { slug: "admin.audit.read", name: "View Audit Logs", module: "admin" },
  { slug: "admin.exports.all", name: "Export All Competition Data", module: "admin" },
  { slug: "competitions.manage", name: "Manage Seasons & Competitions", module: "competitions" },
  { slug: "teams.manage", name: "Create & Edit Teams", module: "teams" },
  { slug: "players.manage", name: "Register, Edit & Suspend Players", module: "players" },
  { slug: "players.private.read", name: "View Private Player Records", module: "players" },
  { slug: "fixtures.manage", name: "Create & Schedule Fixtures", module: "fixtures" },
  { slug: "officials.assign", name: "Assign Match Officials", module: "fixtures" },
  { slug: "scores.official.write", name: "Enter & Correct Official Scores", module: "matches" },
  { slug: "events.approve", name: "Approve Match Events", module: "matches" },
  { slug: "lineups.review", name: "Review & Approve/Reject Lineups", module: "lineups" },
  { slug: "lineups.unlock", name: "Unlock Post-Kickoff Lineups", module: "lineups" },
  { slug: "registrations.review", name: "Review Player Registration Requests", module: "players" },
  { slug: "transfers.review", name: "Review Player Transfer Requests", module: "players" },
  { slug: "reports.review", name: "Review Match Official Reports", module: "matches" },
  { slug: "news.manage", name: "Create & Edit News Articles", module: "newsroom" },
  { slug: "news.publish", name: "Publish News Articles", module: "newsroom" },
  { slug: "announcements.manage", name: "Manage Official Announcements", module: "newsroom" },
  { slug: "media.manage", name: "Upload & Manage Media Assets", module: "newsroom" },
  { slug: "official.matches.read", name: "View Assigned Matches", module: "official" },
  { slug: "official.events.submit", name: "Submit Match Events", module: "official" },
  { slug: "official.reports.submit", name: "Submit Official Match Reports", module: "official" },
  { slug: "coach.team.read", name: "View Assigned Team Squad & Fixtures", module: "coach" },
  { slug: "coach.lineups.write", name: "Create & Edit Lineup Drafts", module: "coach" },
  { slug: "coach.lineups.submit", name: "Submit Lineups for Approval", module: "coach" },
  { slug: "coach.registrations.request", name: "Request Player Registration", module: "coach" },
  { slug: "coach.transfers.request", name: "Request Player Transfer", module: "coach" },
  { slug: "manager.team.read", name: "View Assigned Team Information", module: "manager" },
  { slug: "manager.team.update_permitted", name: "Update Permitted Team Details", module: "manager" },
  { slug: "manager.registrations.request", name: "Submit Player Registration Request", module: "manager" },
  { slug: "manager.transfers.request", name: "Submit Player Transfer Request", module: "manager" },
];

export const MATCH_STATUS_LABELS: Record<string, string> = {
  scheduled: "Scheduled",
  live: "LIVE",
  half_time: "Half-Time",
  full_time: "Full-Time",
  postponed: "Postponed",
  cancelled: "Cancelled",
};

export const EVENT_TYPE_LABELS: Record<string, string> = {
  goal: "Goal",
  own_goal: "Own Goal",
  penalty_goal: "Penalty Goal",
  penalty_missed: "Missed Penalty",
  yellow_card: "Yellow Card",
  red_card: "Red Card",
  second_yellow: "Second Yellow (Red)",
  substitution: "Substitution",
  injury: "Injury",
  incident: "Match Incident",
};

export const TIE_BREAK_LABELS: Record<string, string> = {
  points: "Total Points",
  goal_difference: "Goal Difference (GD)",
  goals_for: "Goals Scored (GF)",
  head_to_head: "Head-to-Head Record",
  wins: "Total Wins",
  fair_play: "Fair Play (Fewest Cards)",
};

export const DEFAULT_BRANDING = {
  competitionName: "University Football League",
  shortName: "UFL",
  institutionName: "University Sports Authority (Configurable)",
  departmentName: "Mechatronics Department",
  tagline: "Official Configurable University Football Competition Platform",
  primaryColor: "#059669",
  accentColor: "#10B981",
  logoUrl: "",
  showSampleBanner: true,
  contactEmail: "configure-contact@university.example",
  timezone: "UTC",
  lineupPublishMinutesBeforeKickoff: 30,
  officialDirectEventPublish: false,
  pwaAnnouncement: "",
  requireNewsApproval: false,
};

export type BrandingSettings = typeof DEFAULT_BRANDING;

export function getPortalForRoles(roleSlugs: string[]): string {
  if (roleSlugs.includes("super_admin") || roleSlugs.includes("competition_admin")) return "/admin";
  if (roleSlugs.includes("coach")) return "/coach";
  if (roleSlugs.includes("match_official")) return "/official";
  if (roleSlugs.includes("team_manager")) return "/manager";
  if (roleSlugs.includes("news_editor")) return "/newsroom";
  return "/account";
}
