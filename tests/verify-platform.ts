/**
 * Automated Verification Suite for Critical Platform Workflows
 * Run with: npx tsx tests/verify-platform.ts
 */
import "dotenv/config";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { hashPassword, verifyPassword, isStrongPassword, generateSecurePassword } from "../src/lib/auth";
import { sortStandingRows } from "../src/lib/recalculate";
import { toPublicPlayer, hashStudentId, buildNameDobDedupeKey } from "../src/lib/player-id";
import { FORMATIONS } from "../src/lib/formations";
import { buildCsv, sanitizeHexColor, isSafeHttpOrLocalUrl } from "../src/lib/utils";
import { REQUIRED_FOOTER_DEDICATION, REQUIRED_FOOTER_POWERED_BY } from "../src/lib/constants";

function run() {
  console.log("Running University Football League verification tests...\n");

  // 1. Password hashing & timing-safe verification
  const pw = generateSecurePassword(14);
  assert.equal(isStrongPassword(pw).ok, true, "Generated password must satisfy strength check");
  const hashed = hashPassword(pw);
  assert.ok(hashed.startsWith("scrypt$"), "Must use salted scrypt hash");
  assert.equal(verifyPassword(pw, hashed), true, "Valid password should verify");
  assert.equal(verifyPassword(`${pw}x`, hashed), false, "Wrong password must fail");
  assert.equal(isStrongPassword("short").ok, false, "Weak password must be rejected");
  console.log("✔ 1. Password hashing, generation & strength enforcement passed");

  // 2. Digital Player ID deduplication & PII stripping
  const h1 = hashStudentId("  ENG/2026/001 ");
  const h2 = hashStudentId("eng-2026-001");
  assert.equal(h1, h2, "Student ID hashing must normalize whitespace, case & separators");
  const k1 = buildNameDobDedupeKey("Daniel", "Adeola", "2003-05-11");
  const k2 = buildNameDobDedupeKey("  daniel ", "ADEOLA", "2003-05-11");
  assert.equal(k1, k2, "Name+DOB dedupe key must normalize casing");

  const leakedCheck = toPublicPlayer({
    id: 1,
    publicId: "UFL-2026-0001",
    firstName: "Daniel",
    lastName: "Adeola",
    fullName: "Daniel Adeola",
    primaryPosition: "FWD",
    registrationStatus: "approved",
    dateOfBirth: "2003-05-11",
    studentIdNumber: "SECRET-MATRIC-999",
    email: "private@example.com",
    phone: "+123456789",
  } as unknown as Parameters<typeof toPublicPlayer>[0]);
  assert.equal("dateOfBirth" in leakedCheck, false, "Private DOB must not leak");
  assert.equal("studentIdNumber" in leakedCheck, false, "Private Student ID must not leak");
  assert.equal("email" in leakedCheck, false, "Private email must not leak");
  assert.equal("phone" in leakedCheck, false, "Private phone must not leak");
  console.log("✔ 2. Duplicate player fingerprinting & public PII exclusion passed");

  // 3. Standings & configurable tie-break sorting (including head-to-head!)
  const makeTeam = (id: number, name: string, pts: number, gf: number, ga: number, yc = 0) => ({
    teamId: id,
    teamName: name,
    groupName: null,
    played: 3,
    won: Math.floor(pts / 3),
    drawn: pts % 3,
    lost: 3 - Math.floor(pts / 3) - (pts % 3),
    goalsFor: gf,
    goalsAgainst: ga,
    goalDifference: gf - ga,
    points: pts,
    cleanSheets: 1,
    homeWon: 1,
    awayWon: 0,
    yellowCards: yc,
    redCards: 0,
    possessionTotal: 150,
    possessionCount: 3,
    totalShots: 20,
    formList: ["W", "W", "L"] as Array<"W" | "D" | "L">,
  });

  const tA = makeTeam(1, "Alpha", 6, 5, 3, 4);
  const tB = makeTeam(2, "Beta", 6, 5, 3, 2);
  const h2hMatches = [{ homeTeamId: 2, awayTeamId: 1, homeScore: 2, awayScore: 0 }];

  const sortedH2H = sortStandingRows(
    [tA, tB],
    ["points", "goal_difference", "goals_for", "head_to_head"],
    h2hMatches,
    3,
    1
  );
  assert.equal(sortedH2H[0].teamId, 2, "Beta beat Alpha head-to-head so Beta must rank 1st");

  const sortedFairPlay = sortStandingRows([tA, tB], ["points", "fair_play"], [], 3, 1);
  assert.equal(sortedFairPlay[0].teamId, 2, "Beta has fewer yellow cards so ranks higher on fair play");
  console.log("✔ 3. Automatic standings & configurable tie-break engine (GD, GF, H2H, Fair Play) passed");

  // 4. Tactical formations integrity (11 unique slots per formation)
  for (const [name, slots] of Object.entries(FORMATIONS)) {
    assert.equal(slots.length, 11, `Formation ${name} must define exactly 11 slots`);
    assert.equal(slots[0].roleGroup, "GK", `Formation ${name} slot 0 must be GK`);
  }
  console.log(`✔ 4. All ${Object.keys(FORMATIONS).length} tactical pitch formations verified (11 slots each)`);

  // 5. Security sanitisation (CSV formula injection, hex colour, URL protocol)
  const csv = buildCsv(["Name"], [["=CMD()"]]);
  assert.ok(csv.includes("'=CMD()"), "CSV export must neutralize formula injection");
  assert.equal(sanitizeHexColor("#10b981"), "#10B981");
  assert.equal(sanitizeHexColor("javascript:alert(1)"), "#059669");
  assert.equal(isSafeHttpOrLocalUrl("javascript:alert(1)"), false);
  assert.equal(isSafeHttpOrLocalUrl("https://example.com/logo.png"), true);
  assert.equal(isSafeHttpOrLocalUrl("/images/hero-stadium.jpg"), true);
  assert.equal(isSafeHttpOrLocalUrl("//evil.com/x.png"), false);
  console.log("✔ 5. CSV injection protection, hex colour & URL safety checks passed");

  // 6. Mandatory branding statements & PWA manifest/service worker integrity
  assert.equal(REQUIRED_FOOTER_DEDICATION, "Dedicated to the Mechatronics Department");
  assert.equal(REQUIRED_FOOTER_POWERED_BY, "Powered by Aurenix Technology");

  const manifestRaw = fs.readFileSync(path.join(process.cwd(), "public", "manifest.webmanifest"), "utf8");
  const manifest = JSON.parse(manifestRaw);
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "/");
  assert.ok(manifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable"), "Manifest must include maskable icon");
  for (const icon of manifest.icons) {
    const p = path.join(process.cwd(), "public", icon.src.replace(/^\//, ""));
    assert.ok(fs.existsSync(p), `Missing manifest icon file: ${icon.src}`);
  }

  const sw = fs.readFileSync(path.join(process.cwd(), "public", "sw.js"), "utf8");
  for (const priv of ["/admin", "/coach", "/official", "/newsroom", "/manager", "/api/admin", "/api/coach"]) {
    assert.ok(sw.includes(`"${priv}"`), `Service worker must exclude private prefix ${priv}`);
  }
  assert.ok(sw.includes("SKIP_WAITING"), "Service worker must handle explicit safe update messaging");
  assert.ok(sw.includes("/offline"), "Service worker must precache & serve /offline fallback");

  // 7. Ensure public header & footer do NOT expose private portal paths
  const headerSrc = fs.readFileSync(path.join(process.cwd(), "src/components/layout/PublicHeader.tsx"), "utf8");
  const footerSrc = fs.readFileSync(path.join(process.cwd(), "src/components/layout/PublicFooter.tsx"), "utf8");
  for (const priv of ['href="/admin"', 'href="/coach"', 'href="/official"', 'href="/newsroom"', 'href="/manager"']) {
    assert.equal(headerSrc.includes(priv), false, `PublicHeader must NOT expose ${priv}`);
    assert.equal(footerSrc.includes(priv), false, `PublicFooter must NOT expose ${priv}`);
  }
  console.log("✔ 6. Mandatory branding, PWA manifest/icons, SW private-route exclusion & public nav check passed\n");
  console.log("ALL STATIC & UNIT VERIFICATION CHECKS PASSED ✔");
}

run();
