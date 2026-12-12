import { createHash, randomInt } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { and, desc, eq, gt } from "drizzle-orm";
import { requestOtpSchema, verifyOtpSchema } from "@oya/shared";
import { schema, type DB } from "../db/client.js";
import { env } from "../env.js";
import { HttpError, requireRole, type AuthUser } from "../lib/auth.js";

const { users, otpCodes, vendors, riders } = schema;
const normalize = (p: string) => (p.startsWith("0") ? "+234" + p.slice(1) : p);
const hash = (phone: string, code: string) => createHash("sha256").update(`${env.jwtSecret}:${phone}:${code}`).digest("hex");

/** In demo mode every login accepts 123456 so anyone can try every dashboard (DEMO_MODE). */
const DEMO_CODE = "123456";

export async function authRoutes(app: FastifyInstance, { db }: { db: DB }) {
  app.post(
    "/auth/request-otp",
    { config: { rateLimit: { max: env.isProd ? 20 : 200, timeWindow: "10 minutes" } } },
    async (req) => {
      const { phone: raw } = requestOtpSchema.parse(req.body);
      const phone = normalize(raw);
      const code = env.demoMode ? DEMO_CODE : String(randomInt(100000, 1000000));
      await db.insert(otpCodes).values({
        phone,
        codeHash: hash(phone, code),
        expiresAt: new Date(Date.now() + 10 * 60_000),
      });
      if (!env.demoMode) {
        // TODO: send through your SMS provider (Termii / Africa's Talking).
        req.log.info({ phone }, "OTP issued");
      }
      return { ok: true, ...(env.demoMode ? { devCode: code } : {}) };
    },
  );

  app.post(
    "/auth/verify-otp",
    { config: { rateLimit: { max: env.isProd ? 10 : 200, timeWindow: "10 minutes" } } },
    async (req) => {
      const body = verifyOtpSchema.parse(req.body);
      const phone = normalize(body.phone);
      const [otp] = await db
        .select()
        .from(otpCodes)
        .where(and(eq(otpCodes.phone, phone), gt(otpCodes.expiresAt, new Date())))
        .orderBy(desc(otpCodes.createdAt))
        .limit(1);
      if (!otp || otp.attempts >= 5) throw new HttpError(400, "That code has expired. Request a new one.");
      if (otp.codeHash !== hash(phone, body.code)) {
        await db.update(otpCodes).set({ attempts: otp.attempts + 1 }).where(eq(otpCodes.id, otp.id));
        throw new HttpError(400, "Wrong code. Check the SMS and try again.");
      }
      await db.delete(otpCodes).where(eq(otpCodes.phone, phone));

      let [user] = await db.select().from(users).where(eq(users.phone, phone));
      if (!user) {
        if (body.role !== "customer") {
          throw new HttpError(403, "This number isn't registered as a " + body.role + ". Contact Oya to get onboarded.");
        }
        [user] = await db.insert(users).values({ phone, name: body.name ?? null, role: "customer" }).returning();
      }
      if (user!.role !== body.role) {
        throw new HttpError(403, `This number is registered as a ${user!.role}. Use the ${user!.role} app.`);
      }

      const payload: AuthUser = { sub: user!.id, role: user!.role, phone };
      if (user!.role === "vendor") {
        const [v] = await db.select({ id: vendors.id }).from(vendors).where(eq(vendors.ownerUserId, user!.id));
        payload.vendorId = v?.id;
      }
      if (user!.role === "rider") {
        const [r] = await db.select({ id: riders.id }).from(riders).where(eq(riders.userId, user!.id));
        payload.riderId = r?.id;
      }
      const token = app.jwt.sign(payload, { expiresIn: "30d" });
      return { token, user: { id: user!.id, name: user!.name, phone, role: user!.role } };
    },
  );

  app.get("/me", { preHandler: requireRole() }, async (req) => {
    const [u] = await db.select().from(users).where(eq(users.id, req.user.sub));
    if (!u) throw new HttpError(401, "Please log in again.");
    return { id: u.id, name: u.name, phone: u.phone, role: u.role };
  });

  app.patch("/me", { preHandler: requireRole() }, async (req) => {
    const name = String((req.body as { name?: string })?.name ?? "").trim().slice(0, 80);
    if (!name) throw new HttpError(400, "Tell us your name.");
    await db.update(users).set({ name }).where(eq(users.id, req.user.sub));
    return { ok: true };
  });
}
