import { existsSync } from "node:fs";

// Load apps/api/.env when present (Node 20.12+).
if (existsSync(".env")) process.loadEnvFile(".env");

const num = (v: string | undefined, d: number) => (v && !Number.isNaN(Number(v)) ? Number(v) : d);

export const env = {
  isProd: process.env.NODE_ENV === "production",
  port: num(process.env.PORT, 4000),
  databaseUrl: process.env.DATABASE_URL || "",
  redisUrl: process.env.REDIS_URL || "",
  jwtSecret: process.env.JWT_SECRET || "oya-dev-secret-change-me",
  corsOrigin: (process.env.CORS_ORIGIN || "http://localhost:3000").split(",").map((s) => s.trim()),
  paystackSecret: process.env.PAYSTACK_SECRET_KEY || "",
  vendorAcceptTimeoutMin: num(process.env.VENDOR_ACCEPT_TIMEOUT_MIN, 5),
};

if (env.isProd && env.jwtSecret === "oya-dev-secret-change-me") {
  throw new Error("Set JWT_SECRET in production");
}
