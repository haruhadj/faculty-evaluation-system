import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../drizzle/schema";
import { sql } from "drizzle-orm";
import type { AuthProfile } from "./supabase";

let client: ReturnType<typeof postgres> | null = null;
let database: ReturnType<typeof drizzle<typeof schema>> | null = null;

type Database = NonNullable<ReturnType<typeof getDb>>;
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** Lock public period metadata before assuming a caller without UPDATE access. */
export async function lockActivePeriod(transaction: Transaction) {
  const periods = await transaction.execute(
    sql`select id from public.evaluation_periods where is_active for share`
  );
  return periods[0]?.id as string | undefined;
}

/** Carry the verified caller's claims into RLS for this transaction only. */
export async function authorizeTransaction(
  transaction: Transaction,
  profile: AuthProfile
) {
  const claims = JSON.stringify({
    sub: profile.id,
    role: "authenticated",
    app_metadata: { session_version: profile.session_version ?? 0 },
  });
  await transaction.execute(
    sql`select set_config('request.jwt.claim.sub', ${profile.id}, true), set_config('request.jwt.claims', ${claims}, true)`
  );
  await transaction.execute(sql`set local role authenticated`);
}

/**
 * Drizzle is used for migrations and server-side jobs that need a direct
 * transaction. Request-time reads use the caller-scoped Supabase client so
 * Postgres RLS evaluates the user's JWT.
 */
export function getDb() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return null;
  if (!client) {
    client = postgres(connectionString, { prepare: false, max: 5 });
    database = drizzle(client, { schema });
  }
  return database;
}

export async function closeDb() {
  if (client) await client.end();
  client = null;
  database = null;
}
