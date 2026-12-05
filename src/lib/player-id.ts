import crypto from "crypto";
import { db } from "@/db";
import { players, playerIdentifiers } from "@/db/schema";
import { eq, like, desc } from "drizzle-orm";

export function normalizeText(val: string): string {
  return val.trim().replace(/\s+/g, " ");
}

export function hashStudentId(studentId: string): string {
  const cleaned = studentId.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  return crypto.createHash("sha256").update(`ufl-student:${cleaned}`).digest("hex");
}

export function buildNameDobDedupeKey(firstName: string, lastName: string, dob?: string | null): string | null {
  if (!dob || !dob.trim()) return null;
  const cleanFirst = firstName.trim().toLowerCase().replace(/[^a-z]/g, "");
  const cleanLast = lastName.trim().toLowerCase().replace(/[^a-z]/g, "");
  const cleanDob = dob.trim();
  if (!cleanFirst || !cleanLast) return null;
  return crypto
    .createHash("sha256")
    .update(`ufl-person:${cleanFirst}:${cleanLast}:${cleanDob}`)
    .digest("hex");
}

export async function generateNextPlayerPublicId(
  prefix = "UFL",
  year = new Date().getFullYear()
): Promise<string> {
  const pattern = `${prefix}-${year}-%`;
  const [latest] = await db
    .select({ publicId: players.publicId })
    .from(players)
    .where(like(players.publicId, pattern))
    .orderBy(desc(players.publicId))
    .limit(1);

  let nextNum = 1;
  if (latest?.publicId) {
    const seg = latest.publicId.split("-").pop();
    const parsed = Number(seg);
    if (Number.isFinite(parsed) && parsed >= 1) {
      nextNum = parsed + 1;
    }
  }
  return `${prefix}-${year}-${String(nextNum).padStart(4, "0")}`;
}

export async function findDuplicatePlayer(params: {
  studentIdNumber?: string | null;
  firstName: string;
  lastName: string;
  dateOfBirth?: string | null;
}): Promise<{ duplicate: boolean; reason?: string; playerId?: number; publicId?: string }> {
  if (params.studentIdNumber && params.studentIdNumber.trim().length > 0) {
    const hashed = hashStudentId(params.studentIdNumber);
    const [existing] = await db
      .select({
        playerId: playerIdentifiers.playerId,
        publicId: players.publicId,
      })
      .from(playerIdentifiers)
      .innerJoin(players, eq(playerIdentifiers.playerId, players.id))
      .where(eq(playerIdentifiers.idValue, `matric:${hashed}`))
      .limit(1);

    if (existing) {
      return {
        duplicate: true,
        reason: `A player with this student/matriculation identifier is already registered (${existing.publicId}).`,
        playerId: existing.playerId,
        publicId: existing.publicId,
      };
    }
  }

  const dedupe = buildNameDobDedupeKey(params.firstName, params.lastName, params.dateOfBirth);
  if (dedupe) {
    const [existing] = await db
      .select({
        playerId: playerIdentifiers.playerId,
        publicId: players.publicId,
      })
      .from(playerIdentifiers)
      .innerJoin(players, eq(playerIdentifiers.playerId, players.id))
      .where(eq(playerIdentifiers.idValue, `person:${dedupe}`))
      .limit(1);

    if (existing) {
      return {
        duplicate: true,
        reason: `A player with the same full name and date of birth already exists (${existing.publicId}).`,
        playerId: existing.playerId,
        publicId: existing.publicId,
      };
    }
  }

  return { duplicate: false };
}

/**
 * Strips all private PII fields before exposing a player on public APIs or SSR pages.
 */
export function toPublicPlayer<
  T extends {
    id: number;
    publicId: string;
    firstName: string;
    lastName: string;
    fullName: string;
    nationality?: string | null;
    preferredFoot?: string | null;
    heightCm?: number | null;
    primaryPosition: string;
    secondaryPosition?: string | null;
    photoUrl?: string | null;
    registrationStatus: string;
    isSample?: boolean;
  }
>(p: T) {
  return {
    id: p.id,
    publicId: p.publicId,
    firstName: p.firstName,
    lastName: p.lastName,
    fullName: p.fullName,
    nationality: p.nationality ?? null,
    preferredFoot: p.preferredFoot ?? null,
    heightCm: p.heightCm ?? null,
    primaryPosition: p.primaryPosition,
    secondaryPosition: p.secondaryPosition ?? null,
    photoUrl: p.photoUrl ?? null,
    registrationStatus: p.registrationStatus,
    isSample: Boolean(p.isSample),
  };
}
