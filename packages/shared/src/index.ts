import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Roles                                                               */
/* ------------------------------------------------------------------ */
export const ROLES = ["customer", "vendor", "rider", "admin"] as const;
export type Role = (typeof ROLES)[number];

/* ------------------------------------------------------------------ */
/* Order status model (shared by food now; logistics/laundry later)    */
/* ------------------------------------------------------------------ */
export const ORDER_STATUSES = [
  "awaiting_payment",
  "placed",
  "accepted",
  "preparing",
  "ready_for_pickup",
  "rider_assigned",
  "picked_up",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: "Waiting for payment",
  placed: "Order placed",
  accepted: "Accepted by kitchen",
  preparing: "Preparing your food",
  ready_for_pickup: "Ready for pickup",
  rider_assigned: "Rider on the way to kitchen",
  picked_up: "On the way to you",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** The steps the customer sees on the tracking stepper. */
export const CUSTOMER_STEPS: OrderStatus[] = [
  "placed",
  "accepted",
  "preparing",
  "ready_for_pickup",
  "rider_assigned",
  "picked_up",
  "delivered",
];

/**
 * Every allowed transition and who may perform it.
 * The API enforces this with `UPDATE ... WHERE status = <from>`,
 * so two people racing on the same order can never both win.
 */
export const TRANSITIONS: Record<OrderStatus, Partial<Record<OrderStatus, Role[]>>> = {
  // Card/transfer orders wait here until Paystack confirms; the kitchen never sees them before that.
  awaiting_payment: { placed: [], cancelled: ["customer", "admin"] },
  placed: { accepted: ["vendor"], cancelled: ["vendor", "customer", "admin"] },
  accepted: { preparing: ["vendor"], cancelled: ["vendor", "admin"] },
  preparing: { ready_for_pickup: ["vendor"], cancelled: ["admin"] },
  ready_for_pickup: { rider_assigned: ["rider", "admin"], cancelled: ["admin"] },
  rider_assigned: { picked_up: ["rider"], ready_for_pickup: ["admin"], cancelled: ["admin"] },
  picked_up: { delivered: ["rider"], cancelled: ["admin"] },
  delivered: {},
  cancelled: {},
};

export function canTransition(from: OrderStatus, to: OrderStatus, role: Role): boolean {
  return TRANSITIONS[from]?.[to]?.includes(role) ?? false;
}

export function nextStatusFor(role: Role, from: OrderStatus): OrderStatus | null {
  const entry = Object.entries(TRANSITIONS[from] ?? {}).find(
    ([to, roles]) => to !== "cancelled" && roles?.includes(role),
  );
  return (entry?.[0] as OrderStatus) ?? null;
}

export const isActive = (s: OrderStatus) => s !== "delivered" && s !== "cancelled";

/* ------------------------------------------------------------------ */
/* 3D food models the web app can render procedurally                  */
/* ------------------------------------------------------------------ */
export const FOOD_MODELS = ["rice", "soup", "skewer", "drink", "pastry", "plantain", "burger"] as const;
export type FoodModel = (typeof FOOD_MODELS)[number];

/* ------------------------------------------------------------------ */
/* Validation schemas (used by API and forms)                          */
/* ------------------------------------------------------------------ */
export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^(\+234|0)[789][01]\d{8}$/, "Enter a Nigerian phone number, like 0803 123 4567"));

export const requestOtpSchema = z.object({ phone: phoneSchema, role: z.enum(ROLES).default("customer") });
export const verifyOtpSchema = z.object({
  phone: phoneSchema,
  code: z.string().regex(/^\d{6}$/, "The code is 6 digits"),
  role: z.enum(ROLES).default("customer"),
  name: z.string().trim().min(1).max(80).optional(),
});

export const menuItemInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(240).default(""),
  category: z.string().trim().min(2).max(40).default("Mains"),
  price: z.coerce.number().int().min(50).max(1_000_000),
  quantity: z.coerce.number().int().min(0).max(100_000),
  isAvailable: z.boolean().default(true),
  model: z.enum(FOOD_MODELS).default("rice"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#D9480F"),
  photoUrl: z.string().url().nullable().optional(),
});
export const menuItemPatchSchema = menuItemInputSchema.partial();

/** online = Paystack (card or bank transfer). wallet = the customer's Oya wallet. */
export const PAYMENT_METHODS = ["online", "wallet", "cash"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** Paystack checkout channels we offer. */
export const PAY_CHANNELS = ["card", "bank_transfer"] as const;
export type PayChannel = (typeof PAY_CHANNELS)[number];

export const WALLET_MIN_TOPUP = 100;
export const WALLET_MAX_TOPUP = 1_000_000;

export const startPaymentSchema = z.object({
  orderId: z.string().uuid(),
  channel: z.enum(PAY_CHANNELS),
  callbackUrl: z.string().url(),
});
export const walletTopupSchema = z.object({
  amount: z.number().int().min(WALLET_MIN_TOPUP, `The smallest top-up is ₦${WALLET_MIN_TOPUP}`).max(WALLET_MAX_TOPUP, "That's above the top-up limit"),
  channel: z.enum(PAY_CHANNELS),
  callbackUrl: z.string().url(),
});

export interface WalletTxDTO {
  id: string;
  kind: "topup" | "order" | "refund";
  /** Positive = money in, negative = money out (naira). */
  amount: number;
  balanceAfter: number;
  description: string;
  orderId: string | null;
  createdAt: string;
}
export interface WalletDTO {
  balance: number;
  transactions: WalletTxDTO[];
}
export interface PaymentStartDTO {
  reference: string;
  /** Paystack checkout page. Absent in development without a key: use simulateUrl flow. */
  authorizationUrl?: string;
  simulated?: boolean;
}
export interface PaymentResultDTO {
  reference: string;
  status: "pending" | "success" | "failed" | "abandoned";
  purpose: "order" | "topup";
  amount: number;
  orderId: string | null;
  walletBalance: number;
  message?: string;
}

export const createOrderSchema = z.object({
  vendorId: z.string().uuid(),
  items: z
    .array(z.object({ menuItemId: z.string().uuid(), quantity: z.number().int().min(1).max(50) }))
    .min(1)
    .max(40),
  deliveryAddress: z.string().trim().min(5, "Tell the rider where to find you").max(300),
  paymentMethod: z.enum(PAYMENT_METHODS),
  note: z.string().trim().max(300).optional(),
});

export const statusChangeSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  reason: z.string().max(200).optional(),
  cashCollected: z.number().int().min(0).optional(),
});

/* ------------------------------------------------------------------ */
/* DTOs returned by the API                                            */
/* ------------------------------------------------------------------ */
export interface VendorDTO {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  cuisine: string;
  area: string;
  address: string;
  isOpen: boolean;
  status: "pending" | "approved" | "suspended";
  rating: number;
  ratingCount: number;
  prepMinutes: number;
  deliveryFee: number;
  color: string;
  heroModel: FoodModel;
}

export interface MenuItemDTO {
  id: string;
  vendorId: string;
  name: string;
  description: string;
  category: string;
  price: number;
  quantity: number;
  isAvailable: boolean;
  model: FoodModel;
  color: string;
  photoUrl: string | null;
}

/** A dish plus the kitchen it comes from, for cross-kitchen browsing. */
export interface DishDTO extends MenuItemDTO {
  vendor: Pick<VendorDTO, "id" | "slug" | "name" | "rating" | "ratingCount" | "isOpen" | "deliveryFee" | "prepMinutes" | "area">;
}

export interface OrderItemDTO {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderDTO {
  id: string;
  code: string;
  status: OrderStatus;
  vendorId: string;
  vendorName: string;
  vendorAddress: string;
  customerId: string;
  customerName: string | null;
  customerPhone: string;
  riderId: string | null;
  riderName: string | null;
  riderPhone: string | null;
  items: OrderItemDTO[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: "unpaid" | "paid" | "refunded";
  payChannel: PayChannel | null;
  cashCollected: number | null;
  deliveryAddress: string;
  note: string | null;
  timeline: Partial<Record<OrderStatus, string>>;
  cancelReason: string | null;
  rating: number | null;
  createdAt: string;
  updatedAt: string;
}

/** Socket.IO events. Rooms: user:<id>, vendor:<id>, order:<id>, menu:<vendorId>, riders, admin */
export interface ServerToClientEvents {
  "order:updated": (order: OrderDTO) => void;
  "order:new": (order: OrderDTO) => void;
  "job:available": (order: OrderDTO) => void;
  "job:taken": (payload: { orderId: string }) => void;
  "menu:updated": (item: MenuItemDTO) => void;
  "vendor:updated": (vendor: VendorDTO) => void;
}
export interface ClientToServerEvents {
  "order:watch": (orderId: string, ack?: (ok: boolean) => void) => void;
  "menu:watch": (vendorId: string) => void;
  "rider:location": (p: { lat: number; lng: number }) => void;
}

export const naira = (n: number) => "₦" + Math.round(n).toLocaleString("en-NG");
