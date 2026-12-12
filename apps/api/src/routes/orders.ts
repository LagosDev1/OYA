import type { FastifyInstance } from "fastify";
import { and, desc, eq, sql } from "drizzle-orm";
import { createOrderSchema, statusChangeSchema } from "@oya/shared";
import { schema, type DB } from "../db/client.js";
import { HttpError, requireRole } from "../lib/auth.js";
import { loadOrder, loadOrders } from "../lib/dto.js";
import { placeOrder, transition } from "../lib/orders.js";
import { invalidate, keys } from "../lib/cache.js";

const { orders, ratings, vendors } = schema;

export async function orderRoutes(app: FastifyInstance, { db }: { db: DB }) {
  app.post(
    "/orders",
    { preHandler: requireRole("customer"), config: { rateLimit: { max: 20, timeWindow: "1 minute" } } },
    async (req, reply) => {
      const order = await placeOrder(db, req.user, createOrderSchema.parse(req.body));
      reply.code(201);
      return order;
    },
  );

  app.get("/orders", { preHandler: requireRole("customer") }, async (req) => {
    const rows = await db
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.customerId, req.user.sub))
      .orderBy(desc(orders.createdAt))
      .limit(50);
    return loadOrders(db, rows.map((r) => r.id));
  });

  app.get<{ Params: { id: string } }>("/orders/:id", { preHandler: requireRole() }, async (req) => {
    const o = await loadOrder(db, req.params.id).catch(() => null);
    const u = req.user;
    const allowed =
      o &&
      (u.role === "admin" ||
        (u.role === "customer" && o.customerId === u.sub) ||
        (u.role === "vendor" && o.vendorId === u.vendorId) ||
        (u.role === "rider" && o.riderId === u.riderId));
    if (!allowed) throw new HttpError(404, "Order not found.");
    return o;
  });

  app.patch<{ Params: { id: string } }>("/orders/:id/status", { preHandler: requireRole() }, async (req) => {
    const body = statusChangeSchema.parse(req.body);
    return transition(db, req.params.id, body.status, req.user, body);
  });

  app.post<{ Params: { id: string } }>("/orders/:id/rating", { preHandler: requireRole("customer") }, async (req) => {
    const { score, comment } = req.body as { score: number; comment?: string };
    if (!Number.isInteger(score) || score < 1 || score > 5) throw new HttpError(400, "Pick 1 to 5 stars.");
    const [o] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, req.params.id), eq(orders.customerId, req.user.sub)));
    if (!o || o.status !== "delivered") throw new HttpError(409, "You can rate once your food is delivered.");
    const inserted = await db
      .insert(ratings)
      .values({
        orderId: o.id,
        raterId: req.user.sub,
        targetType: "vendor",
        targetId: o.vendorId,
        score,
        comment: comment?.slice(0, 300) || null,
      })
      .onConflictDoNothing()
      .returning();
    if (inserted.length) {
      const [v] = await db
        .update(vendors)
        .set({
          rating: sql`(${vendors.rating} * ${vendors.ratingCount} + ${score}) / (${vendors.ratingCount} + 1)`,
          ratingCount: sql`${vendors.ratingCount} + 1`,
        })
        .where(eq(vendors.id, o.vendorId))
        .returning();
      await invalidate(keys.vendors, keys.vendor(v!.slug), keys.vendor(v!.id));
    }
    return { ok: true };
  });
}
