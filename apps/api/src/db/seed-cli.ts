import { getDb } from "./client.js";
import { seedIfEmpty } from "./seed.js";

const { db, close } = await getDb();
await seedIfEmpty(db);
await close();
