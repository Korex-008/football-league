/**
 * Operator CLI Helper: Provision sample role accounts with CSPRNG one-time passwords.
 * Passwords are NEVER hardcoded in source code; each run generates fresh random passwords
 * printed strictly to stdout for local verification and marks accounts as mustChangePassword.
 *
 * Usage: npx tsx src/db/create-demo-accounts.ts
 */
import "dotenv/config";
import { db, pool } from "./index";
import {
  users,
  roles,
  userRoles,
  teams,
  seasons,
  matches,
  coachTeamAssignments,
  teamManagerAssignments,
  matchOfficials,
} from "./schema";
import { eq, asc } from "drizzle-orm";
import { generateSecurePassword, hashPassword } from "../lib/auth";

async function upsertAccount(email: string, fullName: string, roleSlug: string) {
  const plainPassword = generateSecurePassword(14);
  const passwordHash = hashPassword(plainPassword);

  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  let userId: number;
  if (existing) {
    await db
      .update(users)
      .set({ passwordHash, isActive: true, mustChangePassword: true, updatedAt: new Date() })
      .where(eq(users.id, existing.id));
    userId = existing.id;
  } else {
    const [created] = await db
      .insert(users)
      .values({ email, fullName, passwordHash, isActive: true, mustChangePassword: true })
      .returning();
    userId = created.id;
  }

  const [roleRow] = await db.select().from(roles).where(eq(roles.slug, roleSlug)).limit(1);
  if (!roleRow) {
    throw new Error(`Role '${roleSlug}' not found. Run 'npx tsx src/db/seed.ts' first.`);
  }
  await db.insert(userRoles).values({ userId, roleId: roleRow.id }).onConflictDoNothing();

  return { userId, email, roleSlug, plainPassword };
}

async function main() {
  const allTeams = await db.select().from(teams).orderBy(asc(teams.id));
  const [activeSeason] = await db.select().from(seasons).where(eq(seasons.status, "active")).limit(1);
  const allMatches = await db.select().from(matches).orderBy(asc(matches.id)).limit(5);

  const accounts = [
    await upsertAccount("admin.demo@ufl.local", "Sample Super Admin", "super_admin"),
    await upsertAccount("compadmin.demo@ufl.local", "Sample Competition Admin", "competition_admin"),
    await upsertAccount("coach1.demo@ufl.local", "Coach Team 1 (Sample)", "coach"),
    await upsertAccount("coach2.demo@ufl.local", "Coach Team 2 (Sample)", "coach"),
    await upsertAccount("official.demo@ufl.local", "Sample Match Official", "match_official"),
    await upsertAccount("manager1.demo@ufl.local", "Team Manager 1 (Sample)", "team_manager"),
    await upsertAccount("newsroom.demo@ufl.local", "Sample News Editor", "news_editor"),
  ];

  if (allTeams[0]) {
    await db
      .insert(coachTeamAssignments)
      .values({
        userId: accounts[2].userId,
        teamId: allTeams[0].id,
        seasonId: activeSeason?.id ?? null,
        title: "Head Coach",
        isActive: true,
      })
      .onConflictDoNothing();

    await db
      .insert(teamManagerAssignments)
      .values({
        userId: accounts[5].userId,
        teamId: allTeams[0].id,
        seasonId: activeSeason?.id ?? null,
        title: "Team Manager",
        isActive: true,
      })
      .onConflictDoNothing();
  }

  if (allTeams[1]) {
    await db
      .insert(coachTeamAssignments)
      .values({
        userId: accounts[3].userId,
        teamId: allTeams[1].id,
        seasonId: activeSeason?.id ?? null,
        title: "Head Coach",
        isActive: true,
      })
      .onConflictDoNothing();
  }

  for (const m of allMatches) {
    await db.insert(matchOfficials).values({
      matchId: m.id,
      userId: accounts[4].userId,
      role: "referee",
      officialName: "Sample Match Official",
    });
  }

  console.log("\n=== Provisioned Sample Role Accounts (Random One-Time Passwords) ===");
  for (const acc of accounts) {
    console.log(`Role: ${acc.roleSlug.padEnd(18)} | Email: ${acc.email.padEnd(28)} | Password: ${acc.plainPassword}`);
  }
  console.log("Store these credentials securely or change passwords in /account.\n");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
