import type { FastifyInstance } from "fastify";
import { and, asc, desc, eq, gte, inArray, notInArray, sql } from "drizzle-orm";
import { menuItemInputSchema, menuItemPatchSchema } from "@oya/shared";
import { schema, type DB } from "../db/client.js";
import { HttpError, requireRole } from "../lib/auth.js";
import { invalidate, keys } from "../lib/cache.js";
import { loadOrders, toMenuItem, toVendor } from "../lib/dto.js";
import { rt } from "../realtime.js";

const { vendors, menuItems, orders } = schema;

/** Everything a kitchen does: menu, stock, opening, orders, earnings. */
export async function vendorOpsRoutes(app: FastifyInstance, { db }: { db: DB }) {
  app.addHook("preHandler", requireRole("vendor"));

  const myVendor = async (vendorId?: string) => {
    if (!vendorId) throw new HttpError(403, "No kitchen is linked to this account.");
    const [v] = await db.select().from(vendors).where(eq(vendors.id, vendorId));
    if (!v) throw new HttpError(404, "Kitchen not found.");
    return v;
  };
  const bust = (v: typeof vendors.$inferSelect) =>
    invalidate(keys.vendors, keys.vendor(v.slug), keys.vendor(v.id), keys.menu(v.id));

  app.get("/vendor/me", async (req) => {
    const v = await myVendor(req.user.vendorId);
    const menu = await db
      .select()
      .from(menuItems)
      .where(eq(menuItems.vendorId, v.id))
      .orderBy(asc(menuItems.category), asc(menuItems.name));
    return { vendor: toVendor(v), menu: menu.map(toMenuItem) };
  });

  app.patch("/vendor/open-status", async (req) => {
    const isOpen = Boolean((req.body as { isOpen?: boolean })?.isOpen);
    const v = await myVendor(req.user.vendorId);
    const [u] = await db.update(vendors).set({ isOpen }).where(eq(vendors.id, v.id)).returning();
    await bust(u!);
    rt.vendorChanged(toVendor(u!));
    return toVendor(u!);
  });

  app.post("/vendor/menu-items", async (req) => {
    const v = await myVendor(req.user.vendorId);
    const input = menuItemInputSchema.parse(req.body);
    const [m] = await db
      .insert(menuItems)
      .values({ ...input, photoUrl: input.photoUrl ?? null, vendorId: v.id })
      .returning();
    await bust(v);
    rt.menuChanged(toMenuItem(m!));
    return toMenuItem(m!);
  });

  app.patch<{ Params: { id: string } }>("/vendor/menu-items/:id", async (req) => {
    const v = await myVendor(req.user.vendorId);
    const patch = menuItemPatchSchema.parse(req.body);
    const [m] = await db
      .update(menuItems)
      .set({ ...patch, updatedAt: new Date() })
      .where(and(eq(menuItems.id, req.params.id), eq(menuItems.vendorId, v.id)))
      .returning();
    if (!m) throw new HttpError(404, "Menu item not found.");
    await bust(v);
    rt.menuChanged(toMenuItem(m));
    return toMenuItem(m);
  });

  app.delete<{ Params: { id: string } }>("/vendor/menu-items/:id", async (req) => {
    const v = await myVendor(req.user.vendorId);
    const where = and(eq(menuItems.id, req.params.id), eq(menuItems.vendorId, v.id));
    try {
      await db.delete(menuItems).where(where);
    } catch {
      // Item appears in past orders: hide it instead of deleting history.
      const [m] = await db.update(menuItems).set({ isAvailable: false, quantity: 0 }).where(where).returning();
      if (m) rt.menuChanged(toMenuItem(m));
    }
    await bust(v);
    return { ok: true };
  });

  app.get<{ Querystring: { scope?: string } }>("/vendor/orders", async (req) => {
    const v = await myVendor(req.user.vendorId);
    const done = ["delivered", "cancelled"] as const;
    const rows = await db
      .select({ id: orders.id })
      .from(orders)
      .where(
        and(
          eq(orders.vendorId, v.id),
          req.query.scope === "history" ? inArray(orders.status, [...done]) : notInArray(orders.status, [...done]),
          // Unpaid card/transfer checkouts never reach the kitchen.
          sql`jsonb_exists(${orders.timeline}, 'placed')`,
        ),
      )
      .orderBy(desc(orders.createdAt))
      .limit(100);
    return loadOrders(db, rows.map((r) => r.id));
  });

  app.get("/vendor/earnings", async (req) => {
    const v = await myVendor(req.user.vendorId);
    const since = new Date(Date.now() - 7 * 86_400_000);
    const rows = await db
      .select({ subtotal: orders.subtotal, createdAt: orders.createdAt })
      .from(orders)
      .where(and(eq(orders.vendorId, v.id), eq(orders.status, "delivered"), gte(orders.createdAt, since)));
    const today = new Date().toDateString();
    const days = [...Array(7)].map((_, i) => {
      const d = new Date(Date.now() - (6 - i) * 86_400_000);
      const sum = rows.filter((r) => r.createdAt.toDateString() === d.toDateString()).reduce((s, r) => s + r.subtotal, 0);
      return { day: d.toLocaleDateString("en-NG", { weekday: "short" }), total: sum };
    });
    const todayRows = rows.filter((r) => r.createdAt.toDateString() === today);
    return {
      today: todayRows.reduce((s, r) => s + r.subtotal, 0),
      todayOrders: todayRows.length,
      week: rows.reduce((s, r) => s + r.subtotal, 0),
      weekOrders: rows.length,
      days,
      commissionRate: 0.1,
    };
  });
}
