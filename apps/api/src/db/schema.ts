import { sql } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["customer", "vendor", "rider", "admin"]);
export const serviceTypeEnum = pgEnum("service_type", ["food", "logistics", "laundry"]);
export const vendorStatusEnum = pgEnum("vendor_status", ["pending", "approved", "suspended"]);
export const orderStatusEnum = pgEnum("order_status", [
  "awaiting_payment",
  "placed",
  "accepted",
  "preparing",
  "ready_for_pickup",
  "rider_assigned",
  "picked_up",
  "delivered",
  "cancelled",
]);
export const paymentMethodEnum = pgEnum("payment_method", ["cash", "online", "wallet"]);
export const paymentStatusEnum = pgEnum("payment_status", ["unpaid", "paid", "refunded"]);

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: id(),
  phone: text("phone").notNull().unique(),
  name: text("name"),
  role: roleEnum("role").notNull().default("customer"),
  email: text("email"),
  /** Naira. Only ever changed together with a wallet_transactions row. */
  walletBalance: integer("wallet_balance").notNull().default(0),
  createdAt: createdAt(),
});

/** OTPs live in Postgres so any API instance can verify them. Codes are hashed. */
export const otpCodes = pgTable(
  "otp_codes",
  {
    id: id(),
    phone: text("phone").notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("otp_phone_idx").on(t.phone, t.createdAt)],
);

export const addresses = pgTable("addresses", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  addressText: text("address_text").notNull(),
  latitude: doublePrecision("latitude"),
  longitude: doublePrecision("longitude"),
});

export const vendors = pgTable(
  "vendors",
  {
    id: id(),
    ownerUserId: uuid("owner_user_id").notNull().references(() => users.id),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    tagline: text("tagline").notNull().default(""),
    cuisine: text("cuisine").notNull().default("Nigerian"),
    serviceType: serviceTypeEnum("service_type").notNull().default("food"),
    address: text("address").notNull(),
    area: text("area").notNull(),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    isOpen: boolean("is_open").notNull().default(false),
    status: vendorStatusEnum("status").notNull().default("pending"),
    rating: real("rating").notNull().default(0),
    ratingCount: integer("rating_count").notNull().default(0),
    prepMinutes: integer("prep_minutes").notNull().default(20),
    deliveryFee: integer("delivery_fee").notNull().default(500),
    color: text("color").notNull().default("#1F4D3A"),
    heroModel: text("hero_model").notNull().default("rice"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("vendors_slug_idx").on(t.slug),
    index("vendors_owner_idx").on(t.ownerUserId),
    index("vendors_listing_idx").on(t.status, t.serviceType),
  ],
);

export const menuItems = pgTable(
  "menu_items",
  {
    id: id(),
    vendorId: uuid("vendor_id").notNull().references(() => vendors.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    category: text("category").notNull().default("Mains"),
    price: integer("price").notNull(),
    /** Portions the kitchen has left today. Orders decrement this atomically. */
    quantity: integer("quantity").notNull().default(0),
    isAvailable: boolean("is_available").notNull().default(true),
    model: text("model").notNull().default("rice"),
    color: text("color").notNull().default("#D9480F"),
    photoUrl: text("photo_url"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("menu_vendor_idx").on(t.vendorId)],
);

export const riders = pgTable("riders", {
  id: id(),
  userId: uuid("user_id").notNull().unique().references(() => users.id),
  isOnline: boolean("is_online").notNull().default(false),
  vehicle: text("vehicle").notNull().default("Okada"),
  currentLatitude: doublePrecision("current_latitude"),
  currentLongitude: doublePrecision("current_longitude"),
  status: vendorStatusEnum("status").notNull().default("approved"),
});

export const orders = pgTable(
  "orders",
  {
    id: id(),
    code: text("code").notNull(),
    customerId: uuid("customer_id").notNull().references(() => users.id),
    vendorId: uuid("vendor_id").notNull().references(() => vendors.id),
    riderId: uuid("rider_id").references(() => riders.id),
    serviceType: serviceTypeEnum("service_type").notNull().default("food"),
    status: orderStatusEnum("status").notNull().default("placed"),
    subtotal: integer("subtotal").notNull(),
    deliveryFee: integer("delivery_fee").notNull(),
    total: integer("total").notNull(),
    paymentMethod: paymentMethodEnum("payment_method").notNull(),
    paymentStatus: paymentStatusEnum("payment_status").notNull().default("unpaid"),
    /** card | bank_transfer for Paystack orders (what the customer picked). */
    payChannel: text("pay_channel"),
    cashCollected: integer("cash_collected"),
    deliveryAddress: text("delivery_address").notNull(),
    note: text("note"),
    cancelReason: text("cancel_reason"),
    /** When each status was reached, e.g. { placed: "2026-…", accepted: "…" } */
    timeline: jsonb("timeline").$type<Record<string, string>>().notNull().default(sql`'{}'::jsonb`),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("orders_vendor_status_idx").on(t.vendorId, t.status),
    index("orders_customer_idx").on(t.customerId, t.createdAt),
    index("orders_rider_idx").on(t.riderId, t.status),
    index("orders_status_created_idx").on(t.status, t.createdAt),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: id(),
    orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    menuItemId: uuid("menu_item_id").notNull().references(() => menuItems.id),
    name: text("name").notNull(),
    quantity: integer("quantity").notNull(),
    unitPrice: integer("unit_price").notNull(),
  },
  (t) => [index("order_items_order_idx").on(t.orderId)],
);

/**
 * One row per Paystack checkout. purpose=order pays an order; purpose=topup funds a wallet.
 * We only store the gateway reference, never card or bank details.
 */
export const payments = pgTable(
  "payments",
  {
    id: id(),
    userId: uuid("user_id").references(() => users.id),
    orderId: uuid("order_id").references(() => orders.id),
    purpose: text("purpose").notNull().default("order"),
    method: paymentMethodEnum("method").notNull(),
    channel: text("channel"),
    /** Naira. Paystack is charged amount × 100 (kobo). */
    amount: integer("amount").notNull(),
    providerReference: text("provider_reference").unique(),
    /** pending → success | failed | abandoned */
    status: text("status").notNull().default("pending"),
    paidChannel: text("paid_channel"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("payments_user_idx").on(t.userId, t.createdAt), index("payments_order_idx").on(t.orderId)],
);

/**
 * Wallet ledger. users.wallet_balance is the running balance, changed only together
 * with a row here (same transaction). `reference` is unique so a payment or refund
 * can never be credited twice, even if Paystack retries its webhook.
 */
export const walletTransactions = pgTable(
  "wallet_transactions",
  {
    id: id(),
    userId: uuid("user_id").notNull().references(() => users.id),
    kind: text("kind").notNull(), // topup | order | refund
    amount: integer("amount").notNull(), // + in, − out
    balanceAfter: integer("balance_after").notNull(),
    description: text("description").notNull(),
    orderId: uuid("order_id").references(() => orders.id),
    reference: text("reference").notNull().unique(),
    createdAt: createdAt(),
  },
  (t) => [index("wallet_tx_user_idx").on(t.userId, t.createdAt)],
);

export const ratings = pgTable(
  "ratings",
  {
    id: id(),
    orderId: uuid("order_id").notNull().references(() => orders.id),
    raterId: uuid("rater_id").notNull().references(() => users.id),
    targetType: text("target_type").notNull(),
    targetId: uuid("target_id").notNull(),
    score: integer("score").notNull(),
    comment: text("comment"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("ratings_once_idx").on(t.orderId, t.raterId, t.targetType)],
);

export const promoCodes = pgTable("promo_codes", {
  id: id(),
  code: text("code").notNull().unique(),
  discountType: text("discount_type").notNull(),
  value: integer("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  usageLimit: integer("usage_limit"),
});
