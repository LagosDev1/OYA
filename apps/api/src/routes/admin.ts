import type { FastifyInstance } from "fastify";
import { count, desc, eq, gte, sql } from "drizzle-orm";
import { schema, type DB } from "../db/client.js";
import { HttpError, requireRole } from "../lib/auth.js";
import { invalidate, keys } from "../lib/cache.js";
import { loadOrders, toVendor } from "../lib/dto.js";
import { transition } from "../lib/orders.js";
import { rt } from "../realtime.js";

const { orders, vendors, riders } = schema;

export async function adminRoutes(app: FastifyInstance, { db }: { db: DB }) {
  app.addHook("preHandler", requireRole("admin"));

  app.get("/admin/stats", async () => {
    const since = new Date(new Date().setHours(0, 0, 0, 0));
    const [[today], [active], [online], top] = await Promise.all([
      db
        .select({
          orders: count(),
          revenue: sql<number>`coalesce(sum(case when ${orders.status} = 'delivered' then ${orders.total} end), 0)::int`,
        })
        .from(orders)
        .where(gte(orders.createdAt, since)),
      db.select({ n: count() }).from(orders).where(sql`${orders.status} not in ('delivered','cancelled')`),
      db.select({ n: count() }).from(riders).where(eq(riders.isOnline, true)),
      db
        .select({ name: vendors.name, n: count(), revenue: sql<number>`sum(${orders.subtotal})::int` })
        .from(orders)
        .innerJoin(vendors, eq(vendors.id, orders.vendorId))
        .where(eq(orders.status, "delivered"))
        .groupBy(vendors.name)
        .orderBy(desc(count()))
        .limit(5),
    ]);
    return {
      ordersToday: today!.orders,
      revenueToday: today!.revenue,
      activeOrders: active!.n,
      ridersOnline: online!.n,
      topVendors: top,
    };
  });

  app.get<{ Querystring: { status?: string } }>("/admin/orders", async (req) => {
    const rows = await db
      .select({ id: orders.id })
      .from(orders)
      .where(req.query.status ? eq(orders.status, req.query.status as never) : undefined)
      .orderBy(desc(orders.createdAt))
      .limit(100);
    return loadOrders(db, rows.map((r) => r.id));
  });

  app.get("/admin/vendors", async () => (await db.select().from(vendors).orderBy(vendors.name)).map(toVendor));

  app.patch<{ Params: { id: string } }>("/admin/vendors/:id/status", async (req) => {
    const status = (req.body as { status?: string })?.status;
    if (!["approved", "suspended", "pending"].includes(status ?? "")) throw new HttpError(400, "Bad status.");
    const [v] = await db
      .update(vendors)
      .set({ status: status as "approved" })
      .where(eq(vendors.id, req.params.id))
      .returning();
    if (!v) throw new HttpError(404, "Vendor not found.");
    await invalidate(keys.vendors, keys.vendor(v.slug), keys.vendor(v.id));
    rt.vendorChanged(toVendor(v));
    return toVendor(v);
  });

  app.post<{ Params: { id: string } }>("/admin/orders/:id/cancel", async (req) =>
    transition(db, req.params.id, "cancelled", req.user, {
      reason: (req.body as { reason?: string })?.reason ?? "Cancelled by Oya support",
    }),
  );

  app.post<{ Params: { id: string } }>("/admin/orders/:id/unassign", async (req) =>
    transition(db, req.params.id, "ready_for_pickup", req.user),
  );
}
