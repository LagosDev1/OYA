import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import type { FastifyInstance } from "fastify";
import { eq } from "drizzle-orm";
import type { ClientToServerEvents, MenuItemDTO, OrderDTO, ServerToClientEvents, VendorDTO } from "@oya/shared";
import { env } from "./env.js";
import { redis } from "./lib/cache.js";
import type { AuthUser } from "./lib/auth.js";
import { schema, type DB } from "./db/client.js";

type IO = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, { user?: AuthUser }>;
let io: IO | null = null;

/**
 * Socket.IO with the Redis adapter: an event emitted on any API instance
 * reaches clients connected to every other instance. Without REDIS_URL it runs single-node.
 */
export function attachRealtime(app: FastifyInstance, server: HttpServer, db: DB) {
  io = new Server(server, {
    cors: { origin: env.corsOrigin, credentials: true },
    transports: ["websocket", "polling"],
  });
  if (redis) io.adapter(createAdapter(redis.duplicate(), redis.duplicate()));

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next(); // anonymous: may only watch public menus
    try {
      socket.data.user = app.jwt.verify<AuthUser>(token);
    } catch {
      /* treat as anonymous */
    }
    next();
  });

  io.on("connection", (socket) => {
    const u = socket.data.user;
    if (u) {
      socket.join(`user:${u.sub}`);
      if (u.role === "vendor" && u.vendorId) socket.join(`vendor:${u.vendorId}`);
      if (u.role === "rider") socket.join("riders");
      if (u.role === "admin") socket.join("admin");
    }

    socket.on("menu:watch", (vendorId) => {
      if (typeof vendorId === "string" && vendorId.length < 64) socket.join(`menu:${vendorId}`);
    });

    socket.on("order:watch", async (orderId, ack) => {
      if (!u || typeof orderId !== "string") return ack?.(false);
      const [o] = await db
        .select({ customerId: schema.orders.customerId })
        .from(schema.orders)
        .where(eq(schema.orders.id, orderId))
        .catch(() => []);
      const ok = !!o && (o.customerId === u.sub || u.role === "admin");
      if (ok) socket.join(`order:${orderId}`);
      ack?.(ok);
    });

    socket.on("rider:location", async ({ lat, lng }) => {
      if (u?.role !== "rider" || !u.riderId || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
      await db
        .update(schema.riders)
        .set({ currentLatitude: lat, currentLongitude: lng })
        .where(eq(schema.riders.id, u.riderId))
        .catch(() => {});
    });
  });
  return io;
}

export const rt = {
  orderChanged(order: OrderDTO, riderUserId?: string | null) {
    if (!io) return;
    io.to([`order:${order.id}`, `user:${order.customerId}`, `vendor:${order.vendorId}`, "admin"])
      .emit("order:updated", order);
    if (riderUserId) io.to(`user:${riderUserId}`).emit("order:updated", order);
  },
  orderPlaced(order: OrderDTO) {
    io?.to([`vendor:${order.vendorId}`, "admin"]).emit("order:new", order);
  },
  jobAvailable(order: OrderDTO) {
    io?.to("riders").emit("job:available", order);
  },
  jobTaken(orderId: string) {
    io?.to("riders").emit("job:taken", { orderId });
  },
  menuChanged(item: MenuItemDTO) {
    io?.to([`menu:${item.vendorId}`, `vendor:${item.vendorId}`]).emit("menu:updated", item);
  },
  vendorChanged(v: VendorDTO) {
    io?.to([`menu:${v.id}`, `vendor:${v.id}`, "admin"]).emit("vendor:updated", v);
  },
};
