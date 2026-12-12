import { and, eq, gte, isNull, sql } from "drizzle-orm";
import type { z } from "zod";
import { canTransition, type OrderStatus, type Role, type createOrderSchema } from "@oya/shared";
import { schema, type DB } from "../db/client.js";
import { HttpError, type AuthUser } from "./auth.js";
import { loadOrder, toMenuItem } from "./dto.js";
import { invalidate, keys } from "./cache.js";
import { rt } from "../realtime.js";

const { orders, orderItems, menuItems, vendors, riders } = schema;

const code = () => "OYA-" + Math.random().toString(36).slice(2, 7).toUpperCase();
const stamp = (status: OrderStatus) =>
  sql`${orders.timeline} || jsonb_build_object(${status}::text, to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))`;

/**
 * Place an order. Stock is reserved with a conditional UPDATE per line
 * (`quantity >= wanted`) inside one transaction, so two customers can never
 * buy the last plate of jollof at the same time.
 */
export async function placeOrder(db: DB, user: AuthUser, input: z.infer<typeof createOrderSchema>) {
  const [vendor] = await db.select().from(vendors).where(eq(vendors.id, input.vendorId));
  if (!vendor || vendor.status !== "approved") throw new HttpError(404, "That kitchen isn't on Oya.");
  if (!vendor.isOpen) throw new HttpError(409, `${vendor.name} is closed right now. Try another kitchen.`);

  // merge duplicate lines
  const wanted = new Map<string, number>();
  for (const l of input.items) wanted.set(l.menuItemId, (wanted.get(l.menuItemId) ?? 0) + l.quantity);

  const { orderId, changed } = await db.transaction(async (tx) => {
    const lines: { menuItemId: string; name: string; quantity: number; unitPrice: number }[] = [];
    const changed: (typeof menuItems.$inferSelect)[] = [];
    for (const [menuItemId, qty] of wanted) {
      const [row] = await tx
        .update(menuItems)
        .set({
          quantity: sql`${menuItems.quantity} - ${qty}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(menuItems.id, menuItemId),
            eq(menuItems.vendorId, vendor.id),
            eq(menuItems.isAvailable, true),
            gte(menuItems.quantity, qty),
          ),
        )
        .returning();
      if (!row) {
        const [item] = await tx.select().from(menuItems).where(eq(menuItems.id, menuItemId));
        throw new HttpError(
          409,
          item
            ? item.quantity > 0
              ? `Only ${item.quantity} ${item.name} left. Reduce the quantity and try again.`
              : `${item.name} just sold out. Remove it from your cart to continue.`
            : "An item in your cart is no longer on the menu.",
        );
      }
      changed.push(row);
      lines.push({ menuItemId, name: row.name, quantity: qty, unitPrice: row.price });
    }
    const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
    const [o] = await tx
      .insert(orders)
      .values({
        code: code(),
        customerId: user.sub,
        vendorId: vendor.id,
        subtotal,
        deliveryFee: vendor.deliveryFee,
        total: subtotal + vendor.deliveryFee,
        paymentMethod: input.paymentMethod,
        deliveryAddress: input.deliveryAddress,
        note: input.note || null,
        timeline: { placed: new Date().toISOString() },
      })
      .returning({ id: orders.id });
    await tx.insert(orderItems).values(lines.map((l) => ({ ...l, orderId: o!.id })));
    return { orderId: o!.id, changed };
  });

  await invalidate(keys.menu(vendor.id));
  changed.forEach((m) => rt.menuChanged(toMenuItem(m)));
  const dto = (await loadOrder(db, orderId))!;
  rt.orderPlaced(dto);
  rt.orderChanged(dto);
  return dto;
}

async function restoreStock(db: DB, orderId: string, vendorId: string) {
  const lines = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  for (const l of lines) {
    const [m] = await db
      .update(menuItems)
      .set({ quantity: sql`${menuItems.quantity} + ${l.quantity}`, updatedAt: new Date() })
      .where(eq(menuItems.id, l.menuItemId))
      .returning();
    if (m) rt.menuChanged(toMenuItem(m));
  }
  await invalidate(keys.menu(vendorId));
}

/**
 * Move an order to a new status. Validates the role against the shared
 * state machine, checks ownership, then updates with `WHERE status = from`
 * (optimistic concurrency): the server is the single source of truth.
 */
export async function transition(
  db: DB,
  orderId: string,
  to: OrderStatus,
  actor: AuthUser | { role: "system"; sub: "system" },
  extra: { reason?: string; cashCollected?: number } = {},
) {
  const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!o) throw new HttpError(404, "Order not found.");
  const role = actor.role;

  if (role !== "system") {
    if (!canTransition(o.status, to, role as Role)) {
      throw new HttpError(409, `This order is already "${o.status.replace(/_/g, " ")}". Refresh to see the latest.`);
    }
    if (role === "vendor" && actor.vendorId !== o.vendorId) throw new HttpError(403, "Not your order.");
    if (role === "customer" && actor.sub !== o.customerId) throw new HttpError(403, "Not your order.");
    if (role === "rider" && to !== "rider_assigned" && actor.riderId !== o.riderId)
      throw new HttpError(403, "This delivery belongs to another rider.");
  }

  const patch: Record<string, unknown> = {
    status: to,
    updatedAt: new Date(),
    timeline: stamp(to),
  };
  const where = [eq(orders.id, orderId), eq(orders.status, o.status)];

  if (to === "rider_assigned") {
    const riderId = role === "rider" ? (actor as AuthUser).riderId : undefined;
    if (!riderId) throw new HttpError(400, "Only a rider can take a job.");
    const [r] = await db.select().from(riders).where(eq(riders.id, riderId));
    if (!r?.isOnline) throw new HttpError(409, "Go online before accepting jobs.");
    patch.riderId = riderId;
    where.push(isNull(orders.riderId));
  }
  if (to === "ready_for_pickup" && o.status === "rider_assigned") patch.riderId = null; // admin un-assign
  if (to === "cancelled") patch.cancelReason = extra.reason ?? "Cancelled";
  if (to === "delivered" && o.paymentMethod === "cash") {
    patch.cashCollected = extra.cashCollected ?? o.total;
    patch.paymentStatus = "paid";
  }

  const [updated] = await db.update(orders).set(patch as never).where(and(...where)).returning();
  if (!updated) throw new HttpError(409, "Someone else just updated this order. Refresh to see the latest.");

  if (to === "cancelled") await restoreStock(db, o.id, o.vendorId);

  const dto = (await loadOrder(db, orderId))!;
  const riderUserId = dto.riderId
    ? (await db.select({ u: riders.userId }).from(riders).where(eq(riders.id, dto.riderId)))[0]?.u
    : null;
  rt.orderChanged(dto, riderUserId);
  if (to === "ready_for_pickup") rt.jobAvailable(dto);
  if (to === "rider_assigned" || (to === "cancelled" && o.status === "ready_for_pickup")) rt.jobTaken(dto.id);
  return dto;
}
