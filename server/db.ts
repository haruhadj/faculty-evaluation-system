import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../drizzle/schema";

let client: ReturnType<typeof postgres> | null = null;
let database: ReturnType<typeof drizzle<typeof schema>> | null = null;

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
