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
  // Comma-separated. A "*" matches any part of a hostname, e.g. https://oya-*.vercel.app
  corsOrigin: (process.env.CORS_ORIGIN || "http://localhost:3000")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((o) => (o.includes("*") ? new RegExp("^" + o.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[a-z0-9-]+") + "$") : o)),
  // Demo mode: seed demo kitchens/riders and accept code 123456 for every login.
  // On by default outside production. Turn off once a real SMS provider is wired up.
  demoMode: process.env.DEMO_MODE ? process.env.DEMO_MODE === "true" : process.env.NODE_ENV !== "production",
  paystackSecret: process.env.PAYSTACK_SECRET_KEY || "",
  vendorAcceptTimeoutMin: num(process.env.VENDOR_ACCEPT_TIMEOUT_MIN, 5),
};

if (env.isProd && env.jwtSecret === "oya-dev-secret-change-me") {
  throw new Error("Set JWT_SECRET in production");
}
