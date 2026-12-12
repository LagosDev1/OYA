import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { and, desc, eq } from "drizzle-orm";
import {
  startPaymentSchema,
  walletTopupSchema,
  type PaymentResultDTO,
  type PaymentStartDTO,
  type WalletDTO,
} from "@oya/shared";
import { schema, type DB } from "../db/client.js";
import { env } from "../env.js";
import { HttpError, requireRole } from "../lib/auth.js";
import { transition } from "../lib/orders.js";
import { credit } from "../lib/wallet.js";
import * as paystack from "../lib/paystack.js";

const { orders, payments, users, walletTransactions } = schema;

/** Simulated checkout only on a developer's machine with no Paystack key. */
const canSimulate = () => !env.paystackSecret && !env.isProd;

/** Paystack must send the customer back to one of our own sites, never anywhere else. */
function checkCallback(url: string) {
  let origin: string;
  try {
    origin = new URL(url).origin;
  } catch {
    throw new HttpError(400, "Bad return address.");
  }
  const ok = env.corsOrigin.some((o) => (typeof o === "string" ? o === origin : o.test(origin)));
  if (!ok) throw new HttpError(400, "Bad return address.");
  return url;
}

const newReference = (prefix: string) => `oya_${prefix}_${Date.now().toString(36)}${randomBytes(4).toString("hex")}`;

export async function paymentRoutes(app: FastifyInstance, { db }: { db: DB }) {
  const emailFor = async (userId: string, phone: string) => {
    const [u] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId));
    return u?.email || `${phone.replace(/\D/g, "")}@customers.oya.ng`;
  };

  /**
   * Apply a confirmed Paystack result. Safe to call many times for the same reference
   * (callback page, webhook, retries): the conditional UPDATE lets only the first one through.
   */
  async function settle(reference: string, v: paystack.Verified, log = app.log) {
    const [p] = await db.select().from(payments).where(eq(payments.providerReference, reference));
    if (!p || p.status !== "pending") return;
    if (v.status === "failed") {
      await db.update(payments).set({ status: "failed" }).where(and(eq(payments.id, p.id), eq(payments.status, "pending")));
      return;
    }
    if (v.status !== "success") return; // abandoned / ongoing: the customer may still finish a transfer
    if (v.currency !== "NGN" || v.amount !== p.amount * 100) {
      log.error({ reference, expected: p.amount * 100, got: v.amount, currency: v.currency }, "payment amount mismatch");
      await db.update(payments).set({ status: "amount_mismatch" }).where(eq(payments.id, p.id));
      return;
    }

    let confirmOrder: string | null = null;
    await db.transaction(async (tx) => {
      const [won] = await tx
        .update(payments)
        .set({ status: "success", paidAt: new Date(), paidChannel: v.channel })
        .where(and(eq(payments.id, p.id), eq(payments.status, "pending")))
        .returning({ id: payments.id });
      if (!won) return;

      if (p.purpose === "topup") {
        await credit(tx, {
          userId: p.userId!,
          amount: p.amount,
          kind: "topup",
          description: `Wallet top-up · ${v.channel === "bank_transfer" ? "bank transfer" : "card"}`,
          reference: `pay:${reference}`,
        });
        return;
      }

      const [o] = await tx
        .update(orders)
        .set({ paymentStatus: "paid", payChannel: v.channel ?? p.channel, updatedAt: new Date() })
        .where(and(eq(orders.id, p.orderId!), eq(orders.status, "awaiting_payment"), eq(orders.paymentStatus, "unpaid")))
        .returning({ id: orders.id, code: orders.code });
      if (o) {
        confirmOrder = o.id;
        return;
      }
      // Paid after the order expired, or paid twice: never keep money for nothing.
      const [ord] = await tx.select({ code: orders.code }).from(orders).where(eq(orders.id, p.orderId!));
      await credit(tx, {
        userId: p.userId!,
        amount: p.amount,
        kind: "refund",
        description: `Payment for order ${ord?.code ?? ""} returned to wallet`,
        reference: `pay:${reference}`,
        orderId: p.orderId,
      });
    });
    if (confirmOrder) await transition(db, confirmOrder, "placed", { role: "system", sub: "system" });
  }

  async function result(reference: string, userId: string): Promise<PaymentResultDTO> {
    const [p] = await db.select().from(payments).where(eq(payments.providerReference, reference));
    if (!p || p.userId !== userId) throw new HttpError(404, "Payment not found.");
    const [u] = await db.select({ b: users.walletBalance }).from(users).where(eq(users.id, userId));
    const status = (["success", "failed", "abandoned"].includes(p.status) ? p.status : "pending") as PaymentResultDTO["status"];
    return {
      reference,
      status: p.status === "amount_mismatch" ? "failed" : status,
      purpose: p.purpose as "order" | "topup",
      amount: p.amount,
      orderId: p.orderId,
      walletBalance: u?.b ?? 0,
      message: p.status === "amount_mismatch" ? "The amount paid didn't match. Our team has been alerted." : undefined,
    };
  }

  async function startCheckout(input: {
    userId: string;
    phone: string;
    purpose: "order" | "topup";
    orderId: string | null;
    amount: number;
    channel: string;
    callbackUrl: string;
  }): Promise<PaymentStartDTO> {
    if (!env.paystackSecret && !canSimulate()) {
      throw new HttpError(503, "Card and transfer payments aren't switched on yet. Pay from your wallet or with cash.");
    }
    const reference = newReference(input.purpose === "topup" ? "w" : "o");
    await db.insert(payments).values({
      userId: input.userId,
      orderId: input.orderId,
      purpose: input.purpose,
      method: "online",
      channel: input.channel,
      amount: input.amount,
      providerReference: reference,
    });
    if (canSimulate()) return { reference, simulated: true };
    const callbackUrl = new URL(input.callbackUrl);
    callbackUrl.searchParams.set("ref", reference); // Paystack also adds ?reference=
    const init = await paystack.initialize({
      email: await emailFor(input.userId, input.phone),
      amountKobo: input.amount * 100,
      reference,
      callbackUrl: callbackUrl.toString(),
      channels: [input.channel],
      metadata: { purpose: input.purpose, orderId: input.orderId, userId: input.userId },
    });
    return { reference, authorizationUrl: init.authorization_url };
  }

  /** Start paying for an order (card or bank transfer). Can be retried if the first attempt was abandoned. */
  app.post("/payments/start", { preHandler: requireRole("customer") }, async (req) => {
    const body = startPaymentSchema.parse(req.body);
    checkCallback(body.callbackUrl);
    const [o] = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, body.orderId), eq(orders.customerId, req.user.sub)));
    if (!o) throw new HttpError(404, "Order not found.");
    if (o.paymentStatus !== "unpaid" || o.status !== "awaiting_payment") throw new HttpError(409, "This order doesn't need paying.");
    await db.update(orders).set({ payChannel: body.channel }).where(eq(orders.id, o.id));
    return startCheckout({
      userId: req.user.sub,
      phone: req.user.phone,
      purpose: "order",
      orderId: o.id,
      amount: o.total,
      channel: body.channel,
      callbackUrl: body.callbackUrl,
    });
  });

  app.post("/wallet/topup", { preHandler: requireRole("customer") }, async (req) => {
    const body = walletTopupSchema.parse(req.body);
    checkCallback(body.callbackUrl);
    return startCheckout({
      userId: req.user.sub,
      phone: req.user.phone,
      purpose: "topup",
      orderId: null,
      amount: body.amount,
      channel: body.channel,
      callbackUrl: body.callbackUrl,
    });
  });

  app.get("/wallet", { preHandler: requireRole("customer") }, async (req): Promise<WalletDTO> => {
    const [u] = await db.select({ b: users.walletBalance }).from(users).where(eq(users.id, req.user.sub));
    const rows = await db
      .select()
      .from(walletTransactions)
      .where(eq(walletTransactions.userId, req.user.sub))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(50);
    return {
      balance: u?.b ?? 0,
      transactions: rows.map((t) => ({
        id: t.id,
        kind: t.kind as "topup" | "order" | "refund",
        amount: t.amount,
        balanceAfter: t.balanceAfter,
        description: t.description,
        orderId: t.orderId,
        createdAt: t.createdAt.toISOString(),
      })),
    };
  });

  /**
   * The page Paystack sends the customer back to calls this. We ask Paystack
   * directly (never trust the redirect alone), then settle.
   */
  app.get<{ Params: { ref: string } }>(
    "/payments/:ref",
    { preHandler: requireRole("customer"), config: { rateLimit: { max: 60, timeWindow: "1 minute" } } },
    async (req) => {
      const current = await result(req.params.ref, req.user.sub);
      if (current.status === "pending" && env.paystackSecret) {
        const v = await paystack.verify(req.params.ref);
        await settle(req.params.ref, v, req.log);
        return result(req.params.ref, req.user.sub);
      }
      return current;
    },
  );

  // Development only: stands in for Paystack's checkout page.
  app.post<{ Params: { ref: string } }>("/payments/:ref/simulate", { preHandler: requireRole("customer") }, async (req) => {
    if (!canSimulate()) throw new HttpError(404, "Not found");
    const [p] = await db.select().from(payments).where(eq(payments.providerReference, req.params.ref));
    if (!p || p.userId !== req.user.sub) throw new HttpError(404, "Payment not found.");
    await settle(req.params.ref, { status: "success", amount: p.amount * 100, currency: "NGN", channel: p.channel });
    return result(req.params.ref, req.user.sub);
  });

  /** Paystack → us. Signed with HMAC-SHA512 of the raw body using the secret key. */
  app.post("/payments/webhook", { config: { rateLimit: false } }, async (req, reply) => {
    if (!env.paystackSecret) return reply.code(404).send({ ok: false });
    const raw = (req as unknown as { rawBody?: string }).rawBody ?? "";
    const sig = String(req.headers["x-paystack-signature"] ?? "");
    const expected = createHmac("sha512", env.paystackSecret).update(raw).digest("hex");
    if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return reply.code(401).send({ ok: false });
    }
    const event = req.body as { event: string; data: { reference: string } & paystack.Verified };
    if (event.event === "charge.success") await settle(event.data.reference, event.data, req.log);
    return { ok: true };
  });
}
