import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required (Neon PostgreSQL connection string).");
}

const isNeonOrSsl =
  databaseUrl.includes("neon.tech") ||
  databaseUrl.includes("sslmode=require") ||
  databaseUrl.includes("ssl=true");

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: databaseUrl,
    max: process.env.VERCEL ? 5 : 15,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ...(isNeonOrSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = drizzle(pool, { schema });
export type Database = typeof db;
