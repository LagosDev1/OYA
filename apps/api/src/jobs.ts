import { and, eq, lt } from "drizzle-orm";
import type { FastifyBaseLogger } from "fastify";
import { schema, type DB } from "./db/client.js";
import { env } from "./env.js";
import { transition } from "./lib/orders.js";

/**
 * Background sweeper. Safe to run on every API instance: each cancel is a
 * conditional UPDATE, so only one instance wins per order.
 * (At larger scale move this to a BullMQ worker with delayed jobs.)
 */
export function startJobs(db: DB, log: FastifyBaseLogger) {
  const tick = async () => {
    const cutoff = new Date(Date.now() - env.vendorAcceptTimeoutMin * 60_000);
    const stale = await db
      .select({ id: schema.orders.id })
      .from(schema.orders)
      .where(and(eq(schema.orders.status, "placed"), lt(schema.orders.createdAt, cutoff)))
      .limit(50);
    for (const { id } of stale) {
      await transition(db, id, "cancelled", { role: "system", sub: "system" }, {
        reason: "The kitchen didn't respond in time. You have not been charged.",
      }).catch(() => {});
      log.info({ orderId: id }, "auto-cancelled unaccepted order");
    }
    // Card/transfer checkouts nobody finished: release the reserved plates.
    const payCutoff = new Date(Date.now() - 30 * 60_000);
    const unpaid = await db
      .select({ id: schema.orders.id })
      .from(schema.orders)
      .where(and(eq(schema.orders.status, "awaiting_payment"), lt(schema.orders.createdAt, payCutoff)))
      .limit(50);
    for (const { id } of unpaid) {
      await transition(db, id, "cancelled", { role: "system", sub: "system" }, {
        reason: "Payment wasn't completed within 30 minutes.",
      }).catch(() => {});
    }
  };
  const timer = setInterval(() => tick().catch((e) => log.error(e)), 30_000);
  return () => clearInterval(timer);
}
