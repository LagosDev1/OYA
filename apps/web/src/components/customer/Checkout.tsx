"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { naira, type OrderDTO, type PaymentMethod } from "@oya/shared";
import { api } from "@/lib/api";
import { cartTotals, useCart } from "@/lib/cart";
import { useSession } from "@/lib/session";
import { useMounted } from "@/lib/hooks";
import { LoginCard } from "../LoginCard";
import { toast } from "../Toast";

export function Checkout() {
  const mounted = useMounted();
  const router = useRouter();
  const me = useSession((s) => s.sessions.customer);
  const { lines, vendor, clear } = useCart();
  const { subtotal, total } = cartTotals(lines, vendor?.deliveryFee);
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [busy, setBusy] = useState(false);
  useEffect(() => setAddress((a) => a || localStorage.getItem("oya.address") || ""), []);

  if (!mounted) return null;
  if (!lines.length || !vendor)
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center">
        <div>
          <p className="font-display text-3xl text-forest">Your cart is empty</p>
          <Link href="/#kitchens" className="btn-primary mt-6">
            Find a kitchen
          </Link>
        </div>
      </div>
    );

  const place = async () => {
    setBusy(true);
    localStorage.setItem("oya.address", address.trim());
    try {
      const order = await api<OrderDTO>("/orders", {
        role: "customer",
        body: {
          vendorId: vendor.id,
          items: lines.map((l) => ({ menuItemId: l.item.id, quantity: l.quantity })),
          deliveryAddress: address,
          paymentMethod: method,
          note: note || undefined,
        },
      });
      if (method === "online") {
        const pay = await api<{ reference: string; authorizationUrl?: string; simulated?: boolean }>("/payments/initiate", {
          role: "customer",
          body: { orderId: order.id },
        });
        if (pay.authorizationUrl) {
          clear();
          window.location.href = pay.authorizationUrl;
          return;
        }
        if (pay.simulated) await api(`/payments/simulate/${pay.reference}`, { role: "customer", method: "POST", body: {} });
      }
      toast.ok("Order placed! The kitchen has been notified.");
      router.push(`/orders/${order.id}`);
      setTimeout(clear, 600);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto grid max-w-6xl gap-8 px-4 pb-24 pt-28 sm:px-6 lg:grid-cols-[1fr_400px]">
      <div className="space-y-6">
        <h1 className="font-display text-5xl font-semibold text-forest">Checkout</h1>
        {!me ? (
          <LoginCard role="customer" demo={[{ label: "Demo customer", phone: "08030000000" }]} />
        ) : (
          <>
            <section className="card space-y-3 p-6">
              <h2 className="font-display text-2xl font-semibold text-forest">Where should we bring am?</h2>
              <textarea
                className="input min-h-24"
                placeholder="e.g. 14 Church Street, the blue gate opposite the mosque"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
              <input className="input" placeholder="Note for the kitchen (optional) — e.g. no pepper" value={note} onChange={(e) => setNote(e.target.value)} />
              <p className="text-sm text-stone-500">Rider will call {me.user.phone} if they can&apos;t find you.</p>
            </section>
            <section className="card p-6">
              <h2 className="font-display text-2xl font-semibold text-forest">How will you pay?</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {(
                  [
                    ["cash", "💵", "Cash on delivery", "Pay the rider when food arrives"],
                    ["online", "💳", "Pay online", "Card, bank transfer or USSD"],
                  ] as const
                ).map(([m, e, t, d]) => (
                  <button
                    key={m}
                    onClick={() => setMethod(m)}
                    className={`relative rounded-2xl p-4 text-left ring-2 transition ${method === m ? "bg-forest-100 ring-forest" : "bg-white ring-black/5 hover:ring-forest/30"}`}
                  >
                    {method === m && (
                      <motion.span layoutId="pay" className="absolute right-3 top-3 grid size-6 place-items-center rounded-full bg-forest text-xs text-cream">
                        ✓
                      </motion.span>
                    )}
                    <span className="text-2xl">{e}</span>
                    <p className="mt-2 font-semibold">{t}</p>
                    <p className="text-sm text-stone-500">{d}</p>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
      <aside className="card h-fit p-6 lg:sticky lg:top-24">
        <p className="text-sm text-stone-500">Order from</p>
        <p className="font-display text-2xl font-semibold text-forest">{vendor.name}</p>
        <ul className="mt-4 space-y-2">
          {lines.map((l) => (
            <li key={l.item.id} className="flex justify-between text-sm">
              <span>
                {l.quantity} × {l.item.name}
              </span>
              <span className="font-medium">{naira(l.item.price * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 space-y-1 border-t border-black/5 pt-4 text-sm">
          <div className="flex justify-between text-stone-600">
            <span>Subtotal</span>
            <span>{naira(subtotal)}</span>
          </div>
          <div className="flex justify-between text-stone-600">
            <span>Delivery</span>
            <span>{naira(vendor.deliveryFee)}</span>
          </div>
          <div className="flex justify-between pt-2 text-xl font-bold text-forest">
            <span>Total</span>
            <span>{naira(total)}</span>
          </div>
        </div>
        <button className="btn-accent mt-6 w-full !py-4 text-base" disabled={!me || busy || address.trim().length < 5} onClick={place}>
          {busy ? "Placing order…" : method === "cash" ? `Place order · ${naira(total)}` : `Pay ${naira(total)}`}
        </button>
        {me && address.trim().length < 5 && <p className="mt-2 text-center text-xs text-stone-500">Add your delivery address to continue</p>}
      </aside>
    </main>
  );
}
