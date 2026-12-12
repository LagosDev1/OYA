import { fileURLToPath } from "node:url";
import path from "node:path";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { env } from "../env.js";
import * as schema from "./schema.js";

export type DB = NodePgDatabase<typeof schema>;
export { schema };

const migrationsFolder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../drizzle");

/**
 * Production: real PostgreSQL through a connection pool (put PgBouncer in front at scale).
 * Local dev with no DATABASE_URL: embedded Postgres (PGlite) stored in apps/api/.pglite,
 * so the whole platform runs with `npm run dev` and nothing else installed.
 */
async function connect(): Promise<{ db: DB; close: () => Promise<void> }> {
  if (env.databaseUrl) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const pool = new Pool({ connectionString: env.databaseUrl, max: Number(process.env.PG_POOL_MAX || 20) });
    const db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder });
    return { db, close: () => pool.end() };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dataDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../.pglite");
  const client = new PGlite(dataDir);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder });
  return { db: db as unknown as DB, close: () => client.close() };
}

let instance: Awaited<ReturnType<typeof connect>> | null = null;
export async function getDb() {
  instance ??= await connect();
  return instance;
}
