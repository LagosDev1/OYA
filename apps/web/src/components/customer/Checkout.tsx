"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { naira, type OrderDTO, type PayChannel, type PaymentMethod, type WalletDTO } from "@oya/shared";
import { api } from "@/lib/api";
import { cartTotals, useCart } from "@/lib/cart";
import { useSession } from "@/lib/session";
import { useMounted } from "@/lib/hooks";
import { useAddress } from "@/lib/address";
import { payForOrder } from "@/lib/pay";
import { LoginCard } from "../LoginCard";
import { Modal } from "../Modal";
import { toast } from "../Toast";
import { BankIcon, CardIcon, CashIcon, LockIcon, WalletIcon } from "../PayIcons";

type Choice = "card" | "bank_transfer" | "wallet" | "cash";
const METHOD: Record<Choice, PaymentMethod> = { card: "online", bank_transfer: "online", wallet: "wallet", cash: "cash" };

export function Checkout() {
  const mounted = useMounted();
  const router = useRouter();
  const me = useSession((s) => s.sessions.customer);
  const { lines, vendor, clear } = useCart();
  const { subtotal, total } = cartTotals(lines, vendor?.deliveryFee);
  const saved = useAddress((s) => s.address);
  const saveAddress = useAddress((s) => s.set);
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [choice, setChoice] = useState<Choice>("card");
  const [busy, setBusy] = useState(false);
  const [signIn, setSignIn] = useState(false);
  const [wallet, setWallet] = useState<number | null>(null);
  const placeAfterLogin = useRef(false);

  useEffect(() => setAddress((a) => a || saved), [saved]);
  useEffect(() => {
    if (!me) return setWallet(null);
    api<WalletDTO>("/wallet", { role: "customer" })
      .then((w) => setWallet(w.balance))
      .catch(() => setWallet(null));
  }, [me]);

  const short = wallet !== null ? Math.max(0, total - wallet) : 0;
  const ready = address.trim().length >= 5;

  const place = useCallback(async () => {
    if (!vendor) return;
    setBusy(true);
    saveAddress(address);
    try {
      const order = await api<OrderDTO>("/orders", {
        role: "customer",
        body: {
          vendorId: vendor.id,
          items: lines.map((l) => ({ menuItemId: l.item.id, quantity: l.quantity })),
          deliveryAddress: address,
          paymentMethod: METHOD[choice],
          note: note || undefined,
        },
      });
      if (order.status === "awaiting_payment") {
        clear(); // the plates are reserved; if they leave Paystack they can finish from the order page
        await payForOrder(order.id, choice as PayChannel);
        return; // the browser is leaving for Paystack
      }
      toast.ok(choice === "wallet" ? `Paid ${naira(order.total)} from your wallet. The kitchen has your order.` : "Order placed! The kitchen has been notified.");
      router.push(`/orders/${order.id}`);
      setTimeout(clear, 600);
      setBusy(false);
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  }, [vendor, lines, address, choice, note, clear, router, saveAddress]);

  // Signed in from the prompt: carry straight on with the order.
  useEffect(() => {
    if (me && placeAfterLogin.current) {
      placeAfterLogin.current = false;
      setSignIn(false);
      if (choice !== "wallet") void place();
    }
  }, [me, place, choice]);

  if (!mounted) return null;
  if (!lines.length || !vendor)
    return (
      <div className="grid min-h-dvh place-items-center bg-cream p-6 text-center">
        <div>
          <p className="text-3xl font-bold tracking-tight text-ink">Your cart is empty</p>
          <p className="mt-2 text-stone-500">Add something tasty first.</p>
          <Link href="/" className="btn-primary mt-6">
            Browse food
          </Link>
        </div>
      </div>
    );

  const onPrimary = () => {
    if (!me) {
      placeAfterLogin.current = true;
      setSignIn(true);
      return;
    }
    if (choice === "wallet" && short > 0) {
      router.push(`/wallet?amount=${Math.ceil(short / 100) * 100}&next=/checkout`);
      return;
    }
    void place();
  };

  const label = !me
    ? "Sign in to place order"
    : busy
      ? choice === "card" || choice === "bank_transfer"
        ? "Opening secure checkout…"
        : "Placing order…"
      : choice === "wallet" && short > 0
        ? `Top up ${naira(short)} to continue`
        : choice === "cash"
          ? `Place order · ${naira(total)}`
          : `Pay ${naira(total)}`;

  return (
    <main className="mx-auto grid min-h-dvh max-w-6xl gap-6 bg-cream px-5 pb-32 pt-24 lg:grid-cols-[1fr_400px] lg:gap-8">
      <div className="space-y-5">
        <div>
          <Link href={`/k/${vendor.slug}`} className="text-sm text-stone-500 hover:text-ink">
            ← {vendor.name}
          </Link>
          <h1 className="mt-1 text-4xl font-bold tracking-tight text-ink sm:text-5xl">Checkout</h1>
        </div>

        <section className="card space-y-3 p-5 sm:p-6">
          <h2 className="text-lg font-bold tracking-tight text-ink">Deliver to</h2>
          <textarea
            className="input min-h-24 !bg-white !ring-0 focus:!ring-2 focus:!ring-ink"
            placeholder="e.g. 14 Church Street, the blue gate opposite the mosque"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <input
            className="input !bg-white !ring-0 focus:!ring-2 focus:!ring-ink"
            placeholder="Note for the kitchen (optional) — e.g. no pepper"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          {me && <p className="text-sm text-stone-500">The rider will call {me.user.phone} if they can&apos;t find you.</p>}
        </section>

        <section className="card p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight text-ink">Pay with</h2>
            <span className="flex items-center gap-1 text-xs text-stone-500">
              <LockIcon className="size-3.5" /> Secured by Paystack
            </span>
          </div>
          <div className="mt-4 space-y-2.5">
            <Option id="card" choice={choice} set={setChoice} icon={<CardIcon />} title="Debit card" sub="Verve, Mastercard or Visa" />
            <Option id="bank_transfer" choice={choice} set={setChoice} icon={<BankIcon />} title="Bank transfer" sub="Transfer to a one-time account number" />
            <Option
              id="wallet"
              choice={choice}
              set={setChoice}
              icon={<WalletIcon />}
              title="Oya wallet"
              sub={
                !me ? (
                  "Sign in to see your balance"
                ) : wallet === null ? (
                  "Loading balance…"
                ) : short > 0 ? (
                  <span>
                    Balance {naira(wallet)} · <span className="font-semibold text-[#E5484D]">{naira(short)} short</span>
                  </span>
                ) : (
                  `Balance ${naira(wallet)} · pays instantly`
                )
              }
              right={
                me ? (
                  <Link href="/wallet?next=/checkout" onClick={(e) => e.stopPropagation()} className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-ink">
                    Top up
                  </Link>
                ) : null
              }
            />
            <Option id="cash" choice={choice} set={setChoice} icon={<CashIcon />} title="Cash on delivery" sub="Pay the rider when your food arrives" />
          </div>
        </section>
      </div>

      <aside className="card h-fit p-5 sm:p-6 lg:sticky lg:top-24">
        <p className="text-sm text-stone-500">Order from</p>
        <p className="text-2xl font-bold tracking-tight text-ink">{vendor.name}</p>
        <ul className="mt-4 space-y-2">
          {lines.map((l) => (
            <li key={l.item.id} className="flex justify-between gap-3 text-sm">
              <span className="text-stone-600">
                {l.quantity} × {l.item.name}
              </span>
              <span className="font-medium">{naira(l.item.price * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 space-y-1 border-t border-black/5 pt-4 text-sm">
          <Row k="Subtotal" v={naira(subtotal)} />
          <Row k="Delivery" v={naira(vendor.deliveryFee)} />
          <div className="flex justify-between pt-2 text-xl font-bold text-ink">
            <span>Total</span>
            <span>{naira(total)}</span>
          </div>
        </div>
        <button
          className="btn-primary mt-6 hidden w-full !py-4 text-base lg:flex"
          disabled={busy || (!!me && !ready)}
          onClick={onPrimary}
        >
          {label}
        </button>
        {me && !ready && <p className="mt-2 hidden text-center text-xs text-stone-500 lg:block">Add your delivery address to continue</p>}
      </aside>

      {/* phones: the main button sits at the bottom of the screen */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/5 bg-cream/90 p-4 backdrop-blur-xl lg:hidden">
        <button className="btn-primary w-full !py-4 text-base" disabled={busy || (!!me && !ready)} onClick={onPrimary}>
          {label}
        </button>
        {me && !ready && <p className="mt-1.5 text-center text-xs text-stone-500">Add your delivery address to continue</p>}
      </div>

      <Modal open={signIn} onClose={() => ((placeAfterLogin.current = false), setSignIn(false))}>
        <div className="flex flex-col items-center px-4 pb-6 pt-5 sm:p-8">
          <p className="mb-4 text-center text-sm text-stone-500">Sign in to place your order. We&apos;ll text you a code, no password needed.</p>
          <LoginCard role="customer" demo={[{ label: "Demo customer", phone: "08030000000" }]} onDone={() => setSignIn(false)} />
        </div>
      </Modal>
    </main>
  );
}

function Option({
  id,
  choice,
  set,
  icon,
  title,
  sub,
  right,
}: {
  id: Choice;
  choice: Choice;
  set: (c: Choice) => void;
  icon: ReactNode;
  title: string;
  sub: ReactNode;
  right?: ReactNode;
}) {
  const on = choice === id;
  return (
    <button
      onClick={() => set(id)}
      className={`relative flex w-full items-center gap-4 rounded-2xl p-4 text-left transition ${on ? "bg-white shadow-[0_10px_30px_-18px_rgba(0,0,0,0.35)] ring-2 ring-ink" : "bg-white/60 ring-1 ring-black/5 hover:bg-white"}`}
    >
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl transition ${on ? "bg-ink text-white" : "bg-sand text-ink"}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">{title}</span>
        <span className="block text-sm text-stone-500">{sub}</span>
      </span>
      {right}
      <span className={`grid size-6 shrink-0 place-items-center rounded-full border-2 transition ${on ? "border-ink bg-ink" : "border-stone-300"}`}>
        {on && <motion.span layoutId="pay-dot" className="size-2 rounded-full bg-white" />}
      </span>
    </button>
  );
}

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex justify-between text-stone-600">
    <span>{k}</span>
    <span>{v}</span>
  </div>
);
