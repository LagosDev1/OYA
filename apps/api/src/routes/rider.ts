import type { FastifyInstance } from "fastify";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { schema, type DB } from "../db/client.js";
import { HttpError, requireRole } from "../lib/auth.js";
import { loadOrders } from "../lib/dto.js";
import { transition } from "../lib/orders.js";

const { riders, orders, users } = schema;
export const RIDER_SHARE = 0.8; // rider keeps 80% of the delivery fee

export async function riderRoutes(app: FastifyInstance, { db }: { db: DB }) {
  app.addHook("preHandler", requireRole("rider"));

  const me = async (riderId?: string) => {
    if (!riderId) throw new HttpError(403, "No rider profile on this account.");
    const [r] = await db
      .select({ r: riders, name: users.name })
      .from(riders)
      .innerJoin(users, eq(users.id, riders.userId))
      .where(eq(riders.id, riderId));
    if (!r) throw new HttpError(404, "Rider not found.");
    return r;
  };

  app.get("/riders/me", async (req) => {
    const { r, name } = await me(req.user.riderId);
    return { id: r.id, name, isOnline: r.isOnline, vehicle: r.vehicle };
  });

  app.patch("/riders/me/availability", async (req) => {
    const isOnline = Boolean((req.body as { isOnline?: boolean })?.isOnline);
    const { r } = await me(req.user.riderId);
    await db.update(riders).set({ isOnline }).where(eq(riders.id, r.id));
    return { isOnline };
  });

  app.get("/riders/me/jobs", async () => {
    const rows = await db
      .select({ id: orders.id })
      .from(orders)
      .where(and(eq(orders.status, "ready_for_pickup"), isNull(orders.riderId)))
      .orderBy(orders.updatedAt)
      .limit(30);
    return loadOrders(db, rows.map((x) => x.id));
  });

  app.post<{ Params: { id: string } }>("/jobs/:id/accept", async (req) =>
    transition(db, req.params.id, "rider_assigned", req.user),
  );

  app.get<{ Querystring: { scope?: string } }>("/riders/me/deliveries", async (req) => {
    const { r } = await me(req.user.riderId);
    const statuses =
      req.query.scope === "history" ? (["delivered"] as const) : (["rider_assigned", "picked_up"] as const);
    const rows = await db
      .select({ id: orders.id })
      .from(orders)
      .where(and(eq(orders.riderId, r.id), inArray(orders.status, [...statuses])))
      .orderBy(desc(orders.updatedAt))
      .limit(50);
    return loadOrders(db, rows.map((x) => x.id));
  });

  app.get("/riders/me/earnings", async (req) => {
    const { r } = await me(req.user.riderId);
    const rows = await db
      .select({ fee: orders.deliveryFee, cash: orders.cashCollected, at: orders.updatedAt })
      .from(orders)
      .where(and(eq(orders.riderId, r.id), eq(orders.status, "delivered")));
    const today = new Date().toDateString();
    const t = rows.filter((x) => x.at.toDateString() === today);
    return {
      today: Math.round(t.reduce((s, x) => s + x.fee * RIDER_SHARE, 0)),
      todayTrips: t.length,
      total: Math.round(rows.reduce((s, x) => s + x.fee * RIDER_SHARE, 0)),
      trips: rows.length,
      cashToRemit: t.reduce((s, x) => s + (x.cash ?? 0), 0),
    };
  });
}
