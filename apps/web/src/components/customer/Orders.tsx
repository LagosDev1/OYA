"use client";
import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { STATUS_LABEL, isActive, naira, type MenuItemDTO, type OrderDTO, type VendorDTO } from "@oya/shared";
import { api } from "@/lib/api";
import { useApi, useMounted } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { useSocketEvent } from "@/lib/socket";
import { useCart } from "@/lib/cart";
import { LoginCard } from "../LoginCard";
import { StatusStepper } from "../StatusStepper";
import { Food3D } from "../Food3D";
import { toast } from "../Toast";
import { payForOrder } from "@/lib/pay";
import type { PayChannel } from "@oya/shared";

function Gate({ children }: { children: React.ReactNode }) {
  const mounted = useMounted();
  const me = useSession((s) => s.sessions.customer);
  if (!mounted) return null;
  if (!me)
    return (
      <div className="grid min-h-dvh place-items-center px-4 pt-20">
        <LoginCard role="customer" demo={[{ label: "Demo customer", phone: "08030000000" }]} />
      </div>
    );
  return <>{children}</>;
}

export function OrderHistory() {
  return (
    <Gate>
      <History />
    </Gate>
  );
}

function History() {
  const { data, setData, loading } = useApi<OrderDTO[]>("/orders", "customer");
  const cart = useCart();
  useSocketEvent("customer", "order:updated", (o) => setData((l) => l?.map((x) => (x.id === o.id ? o : x)) ?? null));

  const reorder = async (o: OrderDTO) => {
    try {
      const { vendor, menu } = await api<{ vendor: VendorDTO; menu: MenuItemDTO[] }>(`/vendors/${o.vendorId}`);
      cart.clear();
      let missing = 0;
      for (const l of o.items) {
        const item = menu.find((m) => m.id === l.menuItemId);
        if (item?.isAvailable) cart.add(vendor, item, l.quantity);
        else missing++;
      }
      if (missing) toast.info(`${missing} item(s) are sold out today and were skipped.`);
      cart.setOpen(true);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <main className="mx-auto max-w-3xl px-4 pb-24 pt-28 sm:px-6">
      <h1 className="font-display text-5xl font-semibold text-forest">My orders</h1>
      {loading && <div className="mt-8 h-40 animate-pulse rounded-3xl bg-sand" />}
      <ul className="mt-8 space-y-4">
        {data?.map((o, i) => (
          <motion.li key={o.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-display text-xl font-semibold text-forest">{o.vendorName}</p>
                <p className="text-sm text-stone-500">
                  {o.code} · {new Date(o.createdAt).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}
                </p>
              </div>
              <span className={`chip ${isActive(o.status) ? "bg-marigold-100 text-amber-900" : o.status === "cancelled" ? "bg-red-50 text-red-700" : "bg-forest-100 text-forest"}`}>
                {STATUS_LABEL[o.status]}
              </span>
            </div>
            <p className="mt-2 text-sm text-stone-600">{o.items.map((l) => `${l.quantity}× ${l.name}`).join(", ")}</p>
            <div className="mt-4 flex items-center justify-between">
              <p className="font-bold text-forest">{naira(o.total)}</p>
              <div className="flex gap-2">
                {isActive(o.status) ? (
                  <Link href={`/orders/${o.id}`} className="btn-primary !py-2">
                    Track
                  </Link>
                ) : (
                  <button className="btn-ghost !py-2" onClick={() => reorder(o)}>
                    Reorder
                  </button>
                )}
              </div>
            </div>
          </motion.li>
        ))}
      </ul>
      {data && !data.length && <p className="mt-8 text-stone-500">No orders yet. Your first plate is waiting.</p>}
    </main>
  );
}

export function OrderTracking({ id }: { id: string }) {
  return (
    <Gate>
      <Tracking id={id} />
    </Gate>
  );
}

function Tracking({ id }: { id: string }) {
  const { data: o, setData, error } = useApi<OrderDTO>(`/orders/${id}`, "customer");
  const [stars, setStars] = useState(0);
  useSocketEvent(
    "customer",
    "order:updated",
    (u) => {
      if (u.id !== id) return;
      if (o && o.status !== u.status) toast.info(STATUS_LABEL[u.status]);
      setData(u);
    },
    (s) => s.emit("order:watch", id),
  );

  if (error) return <p className="p-10 pt-32 text-center text-red-700">{error}</p>;
  if (!o) return <div className="mx-auto mt-28 h-96 max-w-3xl animate-pulse rounded-3xl bg-sand" />;

  const cancel = async () => {
    if (!confirm("Cancel this order?")) return;
    try {
      setData(await api<OrderDTO>(`/orders/${o.id}/status`, { role: "customer", method: "PATCH", body: { status: "cancelled", reason: "Cancelled by customer" } }));
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const rate = async (score: number) => {
    setStars(score);
    try {
      await api(`/orders/${o.id}/rating`, { role: "customer", body: { score } });
      setData({ ...o, rating: score });
      toast.ok("Thanks for rating!");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const model = o.status === "picked_up" || o.status === "rider_assigned" ? "skewer" : "rice";
  return (
    <main className="mx-auto grid max-w-6xl gap-8 px-4 pb-24 pt-28 sm:px-6 lg:grid-cols-[1fr_380px]">
      <div>
        <p className="text-sm font-semibold uppercase tracking-widest text-marigold-600">{o.code}</p>
        <motion.h1 key={o.status} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="font-display text-5xl font-semibold text-forest">
          {STATUS_LABEL[o.status]}
        </motion.h1>
        <p className="mt-2 text-stone-600">
          from <b>{o.vendorName}</b> to {o.deliveryAddress}
        </p>
        <div className="relative mt-6 h-64 overflow-hidden rounded-[2rem] bg-gradient-to-br from-marigold-100 to-sand">
          <Food3D kind={model} color={model === "rice" ? "#D9480F" : "#92400E"} className="absolute inset-0" spin={0.6} />
          {o.status === "picked_up" && (
            <motion.div className="absolute bottom-6 text-5xl" initial={{ left: "-10%" }} animate={{ left: "100%" }} transition={{ repeat: Infinity, duration: 5, ease: "linear" }}>
              🛵
            </motion.div>
          )}
        </div>
        {o.riderName && (
          <div className="card mt-6 flex items-center gap-4 p-5">
            <div className="grid size-12 place-items-center rounded-full bg-forest text-xl text-cream">🛵</div>
            <div className="flex-1">
              <p className="font-semibold">{o.riderName} is your rider</p>
              <p className="text-sm text-stone-500">{o.riderPhone}</p>
            </div>
            <a href={`tel:${o.riderPhone}`} className="btn-primary !py-2">
              Call
            </a>
          </div>
        )}
        {o.status === "delivered" && (
          <div className="card mt-6 p-6 text-center">
            <p className="font-display text-2xl text-forest">{o.rating ? "Thanks for your rating!" : "How was your food?"}</p>
            <div className="mt-3 flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <motion.button
                  key={n}
                  whileHover={{ scale: 1.2, rotate: -8 }}
                  whileTap={{ scale: 0.9 }}
                  disabled={!!o.rating}
                  onClick={() => rate(n)}
                  className={`text-4xl ${(o.rating ?? stars) >= n ? "text-marigold" : "text-stone-300"}`}
                >
                  ★
                </motion.button>
              ))}
            </div>
          </div>
        )}
      </div>
      <aside className="space-y-6">
        <div className="card p-6">
          <StatusStepper order={o} />
        </div>
        <div className="card p-6">
          <ul className="space-y-2 text-sm">
            {o.items.map((l) => (
              <li key={l.menuItemId} className="flex justify-between">
                <span>
                  {l.quantity} × {l.name}
                </span>
                <span>{naira(l.unitPrice * l.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex justify-between border-t border-black/5 pt-3 font-bold text-forest">
            <span>Total</span>
            <span>{naira(o.total)}</span>
          </div>
          <p className="mt-2 text-sm text-stone-500">{payLabel(o)}</p>
          {o.status === "awaiting_payment" && <FinishPayment order={o} />}
          {(o.status === "placed" || o.status === "awaiting_payment") && (
            <button className="btn-ghost mt-3 w-full !text-red-700" onClick={cancel}>
              Cancel order
            </button>
          )}
        </div>
      </aside>
    </main>
  );
}

function payLabel(o: OrderDTO) {
  const how =
    o.paymentMethod === "cash"
      ? "Cash on delivery"
      : o.paymentMethod === "wallet"
        ? "Oya wallet"
        : o.payChannel === "bank_transfer"
          ? "Bank transfer"
          : "Card";
  const state =
    o.paymentStatus === "paid" ? "paid" : o.paymentStatus === "refunded" ? "refunded to your wallet" : o.paymentMethod === "cash" ? "pay on delivery" : "not paid yet";
  return `${how} · ${state}`;
}

/** The customer left Paystack before paying: let them finish (or switch card ↔ transfer). */
function FinishPayment({ order }: { order: OrderDTO }) {
  const [busy, setBusy] = useState<PayChannel | null>(null);
  const go = async (c: PayChannel) => {
    setBusy(c);
    try {
      await payForOrder(order.id, c);
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(null);
    }
  };
  return (
    <div className="mt-4 rounded-2xl bg-[#FFF4D6] p-4">
      <p className="text-sm font-semibold text-amber-900">Finish paying to send this order to the kitchen.</p>
      <p className="text-xs text-amber-800">Your plates are held for 30 minutes.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button className="btn-primary !py-2.5 text-sm" disabled={!!busy} onClick={() => go("card")}>
          {busy === "card" ? "Opening…" : "Pay by card"}
        </button>
        <button className="btn-primary !py-2.5 text-sm" disabled={!!busy} onClick={() => go("bank_transfer")}>
          {busy === "bank_transfer" ? "Opening…" : "Bank transfer"}
        </button>
      </div>
    </div>
  );
}
