import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { and, eq } from "drizzle-orm";
import { schema, type DB } from "../db/client.js";
import { env } from "../env.js";
import { HttpError, requireRole } from "../lib/auth.js";
import { loadOrder } from "../lib/dto.js";
import { rt } from "../realtime.js";

const { orders, payments } = schema;

/**
 * Online payments via Paystack. We store only the gateway reference — never card data.
 * With no PAYSTACK_SECRET_KEY, payments are simulated so the flow works in development.
 */
export async function paymentRoutes(app: FastifyInstance, { db }: { db: DB }) {
  const markPaid = async (reference: string) => {
    const [p] = await db
      .update(payments)
      .set({ status: "success" })
      .where(and(eq(payments.providerReference, reference), eq(payments.status, "pending")))
      .returning();
    if (!p) return;
    await db.update(orders).set({ paymentStatus: "paid", updatedAt: new Date() }).where(eq(orders.id, p.orderId));
    const dto = await loadOrder(db, p.orderId);
    if (dto) rt.orderChanged(dto);
  };

  app.post("/payments/initiate", { preHandler: requireRole("customer") }, async (req) => {
    const { orderId } = req.body as { orderId: string };
    const [o] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.customerId, req.user.sub)));
    if (!o) throw new HttpError(404, "Order not found.");
    if (o.paymentStatus === "paid") throw new HttpError(409, "This order is already paid.");
    const reference = `oya_${o.code}_${randomUUID().slice(0, 8)}`;
    await db.insert(payments).values({ orderId, method: "online", amount: o.total, providerReference: reference });

    if (!env.paystackSecret) return { reference, simulated: true };

    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.paystackSecret}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: `${req.user.phone.replace("+", "")}@customers.oya.ng`,
        amount: o.total * 100, // kobo
        reference,
        channels: ["card", "bank_transfer", "ussd"],
      }),
    });
    const json = (await res.json()) as { status: boolean; data?: { authorization_url: string } };
    if (!json.status || !json.data) throw new HttpError(502, "Payment couldn't start. Try again or pay cash.");
    return { reference, authorizationUrl: json.data.authorization_url };
  });

  // Development only: pretend Paystack confirmed the payment.
  app.post<{ Params: { ref: string } }>("/payments/simulate/:ref", { preHandler: requireRole("customer") }, async (req) => {
    if (env.paystackSecret) throw new HttpError(404, "Not found");
    await markPaid(req.params.ref);
    return { ok: true };
  });

  app.post("/payments/webhook", async (req, reply) => {
    const raw = (req as unknown as { rawBody?: string }).rawBody ?? "";
    const sig = String(req.headers["x-paystack-signature"] ?? "");
    const expected = createHmac("sha512", env.paystackSecret).update(raw).digest("hex");
    if (!env.paystackSecret || sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return reply.code(401).send({ ok: false });
    }
    const event = req.body as { event: string; data: { reference: string } };
    if (event.event === "charge.success") await markPaid(event.data.reference);
    return { ok: true };
  });
}
