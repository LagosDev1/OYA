"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { naira, type PaymentResultDTO } from "@oya/shared";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useMounted } from "@/lib/hooks";
import { LockIcon } from "../PayIcons";

/**
 * Paystack sends the customer back here (?reference=… plus our own ?ref=…).
 * We ask the API, which asks Paystack, and keep checking for up to two minutes
 * because bank transfers can take a little while to land.
 */
export function PayReturn() {
  const mounted = useMounted();
  const params = useSearchParams();
  const router = useRouter();
  const me = useSession((s) => s.sessions.customer);
  const ref = params.get("ref") ?? params.get("reference") ?? params.get("trxref");
  const simulated = params.get("sim") === "1";
  const [res, setRes] = useState<PaymentResultDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const started = useRef(Date.now());

  useEffect(() => {
    if (!mounted || !ref || !me) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      try {
        const r = await api<PaymentResultDTO>(`/payments/${encodeURIComponent(ref)}`, { role: "customer" });
        if (stop) return;
        setRes(r);
        if (r.status === "pending" && !simulated && Date.now() - started.current < 120_000) timer = setTimeout(check, 2500);
      } catch (e) {
        if (!stop) setError((e as Error).message);
      }
    };
    void check();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [mounted, ref, me, simulated]);

  // Paid for an order: go and watch it.
  useEffect(() => {
    if (res?.status !== "success") return;
    const next = res.purpose === "order" ? `/orders/${res.orderId}` : sessionStorage.getItem("oya.afterTopup");
    if (!next) return;
    sessionStorage.removeItem("oya.afterTopup");
    const t = setTimeout(() => router.replace(next), 2200);
    return () => clearTimeout(t);
  }, [res, router]);

  const simulatePay = async () => {
    if (!ref) return;
    setPaying(true);
    try {
      setRes(await api<PaymentResultDTO>(`/payments/${encodeURIComponent(ref)}/simulate`, { role: "customer", method: "POST", body: {} }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPaying(false);
    }
  };

  if (!mounted) return null;
  const back = res?.purpose === "order" && res.orderId ? `/orders/${res.orderId}` : "/wallet";
  const waitedLong = res?.status === "pending" && Date.now() - started.current > 115_000;

  return (
    <main className="grid min-h-dvh place-items-center bg-cream p-5">
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="w-full max-w-sm rounded-[2rem] bg-white p-7 text-center shadow-[0_30px_60px_-30px_rgba(0,0,0,0.35)]">
        <AnimatePresence mode="wait">
          {!me ? (
            <State key="signin" icon="!" tone="bg-sand text-ink" title="Sign in to see this payment" body="Use the same phone number you paid with.">
              <Link href="/checkout" className="btn-primary mt-6 w-full">
                Sign in
              </Link>
            </State>
          ) : error ? (
            <State key="err" icon="!" tone="bg-[#FFE5E5] text-[#E5484D]" title="We couldn't check this payment" body={error}>
              <Link href="/wallet" className="btn-primary mt-6 w-full">
                Go to wallet
              </Link>
            </State>
          ) : !res ? (
            <Spinner key="load" title="Checking your payment…" />
          ) : res.status === "success" ? (
            <State
              key="ok"
              icon="✓"
              tone="bg-[#34C759] text-white"
              title={res.purpose === "order" ? "Payment received" : `${naira(res.amount)} added`}
              body={res.purpose === "order" ? `${naira(res.amount)} paid. Your order has gone to the kitchen.` : `Your wallet balance is now ${naira(res.walletBalance)}.`}
            >
              <Link href={res.purpose === "order" ? back : "/"} className="btn-primary mt-6 w-full">
                {res.purpose === "order" ? "Track my order" : "Order food"}
              </Link>
              {res.purpose === "topup" && (
                <Link href="/wallet" className="mt-3 block text-sm font-medium text-stone-500">
                  View wallet
                </Link>
              )}
            </State>
          ) : res.status === "pending" && simulated ? (
            <motion.div key="sim" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <span className="inline-block rounded-full bg-[#FFF4D6] px-3 py-1 text-xs font-semibold text-amber-800">Test mode · no real money</span>
              <p className="mt-4 text-sm text-stone-500">{res.purpose === "order" ? "Pay for your order" : "Fund your wallet"}</p>
              <p className="text-4xl font-bold tracking-tight text-ink">{naira(res.amount)}</p>
              <p className="mt-3 text-sm text-stone-500">Paystack isn&apos;t connected on this computer yet, so this stands in for its checkout page.</p>
              <button className="btn-primary mt-6 w-full" disabled={paying} onClick={simulatePay}>
                {paying ? "Paying…" : `Pay ${naira(res.amount)}`}
              </button>
              <Link href={back} className="mt-3 block text-sm font-medium text-stone-500">
                Cancel
              </Link>
            </motion.div>
          ) : res.status === "pending" && !waitedLong ? (
            <Spinner key="wait" title="Confirming your payment…" body="Bank transfers can take a minute to arrive. Keep this page open." />
          ) : (
            <State
              key="no"
              icon="×"
              tone="bg-[#FFE5E5] text-[#E5484D]"
              title={res.status === "pending" ? "Still waiting for your bank" : "Payment not completed"}
              body={
                res.message ??
                (res.status === "pending"
                  ? "If you've sent the money, it will show up automatically once your bank confirms. You won't be charged twice."
                  : "No money was taken. You can try again.")
              }
            >
              <Link href={back} className="btn-primary mt-6 w-full">
                {res.purpose === "order" ? "Back to my order" : "Try again"}
              </Link>
            </State>
          )}
        </AnimatePresence>
        <p className="mt-6 flex items-center justify-center gap-1 text-xs text-stone-400">
          <LockIcon className="size-3.5" /> Payments are processed securely by Paystack
        </p>
      </motion.div>
    </main>
  );
}

function State({ icon, tone, title, body, children }: { icon: string; tone: string; title: string; body: string; children?: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
      <motion.span
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 15, delay: 0.1 }}
        className={`mx-auto grid size-16 place-items-center rounded-full text-3xl font-bold ${tone}`}
      >
        {icon}
      </motion.span>
      <h1 className="mt-5 text-2xl font-bold tracking-tight text-ink">{title}</h1>
      <p className="mt-2 text-[15px] text-stone-500">{body}</p>
      {children}
    </motion.div>
  );
}

function Spinner({ title, body }: { title: string; body?: string }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.span
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 0.9, ease: "linear" }}
        className="mx-auto block size-14 rounded-full border-4 border-sand border-t-ink"
      />
      <h1 className="mt-5 text-xl font-bold tracking-tight text-ink">{title}</h1>
      {body && <p className="mt-2 text-[15px] text-stone-500">{body}</p>}
    </motion.div>
  );
}
