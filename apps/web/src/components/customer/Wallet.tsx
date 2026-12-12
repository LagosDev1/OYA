"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { naira, WALLET_MAX_TOPUP, WALLET_MIN_TOPUP, type PayChannel, type WalletDTO } from "@oya/shared";
import { useApi, useMounted } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { fundWallet } from "@/lib/pay";
import { LoginCard } from "../LoginCard";
import { toast } from "../Toast";
import { BankIcon, CardIcon, LockIcon } from "../PayIcons";

const QUICK = [1000, 2000, 5000, 10000];

export function Wallet() {
  const mounted = useMounted();
  const me = useSession((s) => s.sessions.customer);
  const params = useSearchParams();
  const next = params.get("next") ?? undefined;
  const preset = Number(params.get("amount")) || 0;
  const { data, loading } = useApi<WalletDTO>(mounted && me ? "/wallet" : null, "customer");
  const [open, setOpen] = useState(preset > 0 || !!next);
  const [amount, setAmount] = useState(preset ? String(preset) : "");
  const [channel, setChannel] = useState<PayChannel>("card");
  const [busy, setBusy] = useState(false);

  if (!mounted) return null;
  if (!me)
    return (
      <main className="grid min-h-dvh place-items-center bg-cream px-5 pt-20">
        <div className="w-full max-w-md">
          <h1 className="mb-4 text-center text-3xl font-bold tracking-tight text-ink">Your Oya wallet</h1>
          <LoginCard role="customer" demo={[{ label: "Demo customer", phone: "08030000000" }]} />
        </div>
      </main>
    );

  const n = Number(amount.replace(/\D/g, "")) || 0;
  const valid = n >= WALLET_MIN_TOPUP && n <= WALLET_MAX_TOPUP;
  const fund = async () => {
    setBusy(true);
    try {
      await fundWallet(n, channel, next);
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto min-h-dvh max-w-xl space-y-5 bg-cream px-5 pb-24 pt-24">
      {next && (
        <Link href={next} className="text-sm text-stone-500 hover:text-ink">
          ← Back to checkout
        </Link>
      )}

      <motion.section
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="relative overflow-hidden rounded-[2rem] bg-ink p-6 text-white shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)]"
      >
        <div className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-white/[0.06]" />
        <div className="pointer-events-none absolute -bottom-24 right-10 size-56 rounded-full bg-white/[0.04]" />
        <p className="relative text-sm text-white/60">Oya wallet</p>
        <motion.p key={data?.balance} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="relative mt-1 text-5xl font-bold tracking-tight">
          {loading && !data ? "₦…" : naira(data?.balance ?? 0)}
        </motion.p>
        <p className="relative mt-1 text-sm text-white/50">Pay for food instantly. Refunds land here too.</p>
        <button onClick={() => setOpen((o) => !o)} className="relative mt-5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink transition active:scale-95">
          {open ? "Close" : "+ Fund wallet"}
        </button>
      </motion.section>

      <AnimatePresence initial={false}>
        {open && (
          <motion.section
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="card space-y-4 p-5">
              <h2 className="text-lg font-bold tracking-tight text-ink">How much?</h2>
              <label className="flex items-center gap-2 rounded-2xl bg-white px-4 py-3 ring-1 ring-black/5 focus-within:ring-2 focus-within:ring-ink">
                <span className="text-2xl font-bold text-stone-400">₦</span>
                <input
                  autoFocus
                  inputMode="numeric"
                  placeholder="0"
                  value={n ? n.toLocaleString("en-NG") : ""}
                  onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 7))}
                  className="w-full bg-transparent text-2xl font-bold text-ink outline-none"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                {QUICK.map((q) => (
                  <button
                    key={q}
                    onClick={() => setAmount(String(q))}
                    className={`rounded-full px-4 py-2 text-sm font-semibold transition ${n === q ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-black/5"}`}
                  >
                    {naira(q)}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["card", "Card", <CardIcon key="c" className="size-5" />],
                    ["bank_transfer", "Bank transfer", <BankIcon key="b" className="size-5" />],
                  ] as const
                ).map(([c, label, icon]) => (
                  <button
                    key={c}
                    onClick={() => setChannel(c)}
                    className={`flex items-center justify-center gap-2 rounded-2xl px-3 py-3 text-sm font-semibold transition ${channel === c ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-black/5"}`}
                  >
                    {icon}
                    {label}
                  </button>
                ))}
              </div>
              <button className="btn-primary w-full !py-4 text-base" disabled={!valid || busy} onClick={fund}>
                {busy ? "Opening secure checkout…" : valid ? `Fund ${naira(n)}` : n > WALLET_MAX_TOPUP ? `Max ${naira(WALLET_MAX_TOPUP)}` : `Minimum ${naira(WALLET_MIN_TOPUP)}`}
              </button>
              <p className="flex items-center justify-center gap-1 text-xs text-stone-400">
                <LockIcon className="size-3.5" /> Secured by Paystack. Oya never sees your card details.
              </p>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <section>
        <h2 className="mb-3 px-1 text-lg font-bold tracking-tight text-ink">History</h2>
        <div className="card divide-y divide-black/5 overflow-hidden">
          {(data?.transactions ?? []).map((t) => (
            <motion.div layout key={t.id} className="flex items-center gap-3 px-5 py-4">
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-full text-lg font-bold ${t.amount > 0 ? "bg-[#34C759]/15 text-green-700" : "bg-sand text-ink"}`}
              >
                {t.amount > 0 ? "↓" : "↑"}
              </span>
              <div className="min-w-0 flex-1">
                {t.orderId ? (
                  <Link href={`/orders/${t.orderId}`} className="block truncate font-medium text-ink hover:underline">
                    {t.description}
                  </Link>
                ) : (
                  <p className="truncate font-medium text-ink">{t.description}</p>
                )}
                <p className="text-xs text-stone-400">
                  {new Date(t.createdAt).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                </p>
              </div>
              <p className={`font-bold ${t.amount > 0 ? "text-green-700" : "text-ink"}`}>
                {t.amount > 0 ? "+" : "−"}
                {naira(Math.abs(t.amount))}
              </p>
            </motion.div>
          ))}
          {!loading && !data?.transactions.length && <p className="px-5 py-10 text-center text-sm text-stone-400">No transactions yet. Fund your wallet to pay for food in one tap.</p>}
        </div>
      </section>
    </main>
  );
}
