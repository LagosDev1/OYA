import { getDb } from "./db/client.js";
import { seedIfEmpty } from "./db/seed.js";
import { buildApp } from "./app.js";
import { attachRealtime } from "./realtime.js";
import { startJobs } from "./jobs.js";
import { env } from "./env.js";

const { db, close } = await getDb();
if (env.demoMode) await seedIfEmpty(db);

const app = await buildApp(db);
await app.ready();
const io = attachRealtime(app, app.server, db);
const stopJobs = startJobs(db, app.log);

await app.listen({ port: env.port, host: "0.0.0.0" });
console.log(`🛵 Oya API on http://localhost:${env.port}  (db: ${env.databaseUrl ? "postgres" : "embedded pglite"}, redis: ${env.redisUrl ? "on" : "off"})`);

const shutdown = async () => {
  stopJobs();
  io.close();
  await app.close();
  await close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
