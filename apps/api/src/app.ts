import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import rateLimit from "@fastify/rate-limit";
import { ZodError } from "zod";
import { env } from "./env.js";
import type { DB } from "./db/client.js";
import { redis } from "./lib/cache.js";
import { HttpError } from "./lib/auth.js";
import { authRoutes } from "./routes/auth.js";
import { vendorRoutes } from "./routes/vendors.js";
import { vendorOpsRoutes } from "./routes/vendorOps.js";
import { orderRoutes } from "./routes/orders.js";
import { riderRoutes } from "./routes/rider.js";
import { adminRoutes } from "./routes/admin.js";
import { paymentRoutes } from "./routes/payments.js";

export async function buildApp(db: DB) {
  const app = Fastify({
    logger: { level: env.isProd ? "info" : "warn" },
    trustProxy: true,
    forceCloseConnections: true,
    bodyLimit: 256 * 1024,
  });

  // Keep the raw body for webhook signature checks.
  app.addContentTypeParser("application/json", { parseAs: "string" }, (req, body, done) => {
    (req as unknown as { rawBody: string }).rawBody = body as string;
    let parsed: unknown;
    try {
      parsed = body ? JSON.parse(body as string) : {};
    } catch {
      return done(new HttpError(400, "Invalid JSON"), undefined);
    }
    done(null, parsed);
  });

  await app.register(cors, {
    origin: env.corsOrigin,
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    maxAge: 86400,
  });
  await app.register(jwt, { secret: env.jwtSecret });
  await app.register(rateLimit, {
    global: true,
    max: 300,
    timeWindow: "1 minute",
    ...(redis ? { redis } : {}),
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ZodError) {
      return reply.code(400).send({ error: err.issues[0]?.message ?? "Check your input and try again." });
    }
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    if (status >= 500) req.log.error(err);
    reply.code(status).send({
      error: status >= 500 ? "Something went wrong on our side. Please try again." : (err as Error).message,
    });
  });

  app.get("/health", async () => ({ ok: true, uptime: process.uptime() }));

  await app.register(
    async (v1) => {
      for (const routes of [authRoutes, vendorRoutes, vendorOpsRoutes, orderRoutes, riderRoutes, adminRoutes, paymentRoutes]) {
        await v1.register(routes, { db });
      }
    },
    { prefix: "/api/v1" },
  );
  return app;
}
