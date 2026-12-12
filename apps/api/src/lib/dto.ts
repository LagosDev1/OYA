import { and, eq, inArray } from "drizzle-orm";
import type { MenuItemDTO, OrderDTO, VendorDTO, FoodModel } from "@oya/shared";
import type { DB } from "../db/client.js";
import { schema } from "../db/client.js";

const { vendors, menuItems, orders, orderItems, users, riders, ratings } = schema;

export const toVendor = (v: typeof vendors.$inferSelect): VendorDTO => ({
  id: v.id,
  slug: v.slug,
  name: v.name,
  tagline: v.tagline,
  cuisine: v.cuisine,
  area: v.area,
  address: v.address,
  isOpen: v.isOpen,
  status: v.status,
  rating: Math.round(v.rating * 10) / 10,
  ratingCount: v.ratingCount,
  prepMinutes: v.prepMinutes,
  deliveryFee: v.deliveryFee,
  color: v.color,
  heroModel: v.heroModel as FoodModel,
});

export const toMenuItem = (m: typeof menuItems.$inferSelect): MenuItemDTO => ({
  id: m.id,
  vendorId: m.vendorId,
  name: m.name,
  description: m.description,
  category: m.category,
  price: m.price,
  quantity: m.quantity,
  isAvailable: m.isAvailable && m.quantity > 0,
  model: m.model as FoodModel,
  color: m.color,
  photoUrl: m.photoUrl,
});

/** Load full order views in 4 queries no matter how many orders. */
export async function loadOrders(db: DB, ids: string[]): Promise<OrderDTO[]> {
  if (!ids.length) return [];
  const rows = await db
    .select({ o: orders, v: vendors, c: users })
    .from(orders)
    .innerJoin(vendors, eq(vendors.id, orders.vendorId))
    .innerJoin(users, eq(users.id, orders.customerId))
    .where(inArray(orders.id, ids));

  const riderIds = [...new Set(rows.map((r) => r.o.riderId).filter(Boolean))] as string[];
  const [items, riderRows, rateRows] = await Promise.all([
    db.select().from(orderItems).where(inArray(orderItems.orderId, ids)),
    riderIds.length
      ? db
          .select({ id: riders.id, name: users.name, phone: users.phone })
          .from(riders)
          .innerJoin(users, eq(users.id, riders.userId))
          .where(inArray(riders.id, riderIds))
      : Promise.resolve([]),
    db
      .select()
      .from(ratings)
      .where(and(inArray(ratings.orderId, ids), eq(ratings.targetType, "vendor"))),
  ]);

  const byId = new Map(
    rows.map(({ o, v, c }) => {
      const rider = riderRows.find((r) => r.id === o.riderId);
      const dto: OrderDTO = {
        id: o.id,
        code: o.code,
        status: o.status,
        vendorId: v.id,
        vendorName: v.name,
        vendorAddress: v.address,
        customerId: c.id,
        customerName: c.name,
        customerPhone: c.phone,
        riderId: o.riderId,
        riderName: rider?.name ?? null,
        riderPhone: rider?.phone ?? null,
        items: items
          .filter((i) => i.orderId === o.id)
          .map((i) => ({ menuItemId: i.menuItemId, name: i.name, quantity: i.quantity, unitPrice: i.unitPrice })),
        subtotal: o.subtotal,
        deliveryFee: o.deliveryFee,
        total: o.total,
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        payChannel: (o.payChannel as "card" | "bank_transfer" | null) ?? null,
        cashCollected: o.cashCollected,
        deliveryAddress: o.deliveryAddress,
        note: o.note,
        timeline: o.timeline as OrderDTO["timeline"],
        cancelReason: o.cancelReason,
        rating: rateRows.find((r) => r.orderId === o.id)?.score ?? null,
        createdAt: o.createdAt.toISOString(),
        updatedAt: o.updatedAt.toISOString(),
      };
      return [o.id, dto] as const;
    }),
  );
  return ids.map((id) => byId.get(id)).filter(Boolean) as OrderDTO[];
}

export async function loadOrder(db: DB, id: string) {
  return (await loadOrders(db, [id]))[0] ?? null;
}
