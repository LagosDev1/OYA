import type { FastifyInstance } from "fastify";
import { and, asc, desc, eq, gt, or } from "drizzle-orm";
import type { DishDTO } from "@oya/shared";
import { schema, type DB } from "../db/client.js";
import { cached, keys } from "../lib/cache.js";
import { HttpError } from "../lib/auth.js";
import { toMenuItem, toVendor } from "../lib/dto.js";

const { vendors, menuItems } = schema;
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

/** Public, read-heavy endpoints: cached in Redis and marked CDN-cacheable. */
export async function vendorRoutes(app: FastifyInstance, { db }: { db: DB }) {
  app.get("/vendors", async (_req, reply) => {
    reply.header("Cache-Control", "public, s-maxage=15, stale-while-revalidate=60");
    return cached(keys.vendors, 15, async () => {
      const rows = await db
        .select()
        .from(vendors)
        .where(and(eq(vendors.status, "approved"), eq(vendors.serviceType, "food")))
        .orderBy(desc(vendors.isOpen), desc(vendors.rating));
      return rows.map(toVendor);
    });
  });

  /** Popular dishes across every approved kitchen (open kitchens first, best rated first). */
  app.get("/dishes", async (_req, reply) => {
    reply.header("Cache-Control", "public, s-maxage=10, stale-while-revalidate=60");
    return cached(keys.dishes, 10, async () => {
      const rows = await db
        .select({ m: menuItems, v: vendors })
        .from(menuItems)
        .innerJoin(vendors, eq(vendors.id, menuItems.vendorId))
        .where(and(eq(vendors.status, "approved"), eq(menuItems.isAvailable, true), gt(menuItems.quantity, 0)))
        .orderBy(desc(vendors.isOpen), desc(vendors.rating), desc(menuItems.price))
        .limit(60);
      return rows.map(({ m, v }): DishDTO => {
        const vd = toVendor(v);
        return {
          ...toMenuItem(m),
          vendor: {
            id: vd.id,
            slug: vd.slug,
            name: vd.name,
            rating: vd.rating,
            ratingCount: vd.ratingCount,
            isOpen: vd.isOpen,
            deliveryFee: vd.deliveryFee,
            prepMinutes: vd.prepMinutes,
            area: vd.area,
          },
        };
      });
    });
  });

  app.get<{ Params: { slug: string } }>("/vendors/:slug", async (req, reply) => {
    reply.header("Cache-Control", "public, s-maxage=5, stale-while-revalidate=30");
    const { slug } = req.params;
    const vendor = await cached(keys.vendor(slug), 15, async () => {
      const [v] = await db
        .select()
        .from(vendors)
        .where(isUuid(slug) ? or(eq(vendors.slug, slug), eq(vendors.id, slug)) : eq(vendors.slug, slug));
      return v ? toVendor(v) : null;
    });
    if (!vendor || vendor.status !== "approved") throw new HttpError(404, "We couldn't find that kitchen.");
    const menu = await cached(keys.menu(vendor.id), 10, async () =>
      (
        await db
          .select()
          .from(menuItems)
          .where(eq(menuItems.vendorId, vendor.id))
          .orderBy(asc(menuItems.category), asc(menuItems.name))
      ).map(toMenuItem),
    );
    return { vendor, menu };
  });
}
