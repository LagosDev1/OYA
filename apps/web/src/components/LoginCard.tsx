"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import type { Role } from "@oya/shared";
import { api } from "@/lib/api";
import { useSession, type Session } from "@/lib/session";

const COPY: Record<Role, { title: string; sub: string }> = {
  customer: { title: "Log in to order", sub: "We'll text you a 6-digit code. No password needed." },
  vendor: { title: "Kitchen login", sub: "Use the phone number registered with Oya." },
  rider: { title: "Rider login", sub: "Use the phone number registered with Oya." },
  admin: { title: "Admin login", sub: "Oya team only." },
};

export function LoginCard({ role, demo, onDone }: { role: Role; demo?: { label: string; phone: string }[]; onDone?: () => void }) {
  const login = useSession((s) => s.login);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const requestCode = async (p = phone) => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ devCode?: string }>("/auth/request-otp", { body: { phone: p, role } });
      setPhone(p);
      setHint(r.devCode ? `Dev mode: your code is ${r.devCode}` : null);
      if (r.devCode) setCode(r.devCode);
      setStep("code");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setBusy(true);
    setError(null);
    try {
      const s = await api<Session>("/auth/verify-otp", { body: { phone, code, role, name: name || undefined } });
      login(role, s);
      onDone?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative w-full max-w-md rounded-[2rem] bg-white p-7 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.35)] sm:p-8">
      <h2 className="text-[28px] font-bold tracking-tight text-ink">{COPY[role].title}</h2>
      <p className="mt-1 text-stone-600">{COPY[role].sub}</p>
      <AnimatePresence mode="wait">
        {step === "phone" ? (
          <motion.form
            key="p"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            className="mt-6 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void requestCode();
            }}
          >
            <label className="block text-sm font-medium text-stone-700">Phone number</label>
            <input className="input !bg-sand !ring-0 focus:!ring-2 focus:!ring-ink" inputMode="tel" placeholder="0803 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} autoFocus />
            {role === "customer" && (
              <input className="input !bg-sand !ring-0 focus:!ring-2 focus:!ring-ink" placeholder="Your first name (new customers)" value={name} onChange={(e) => setName(e.target.value)} />
            )}
            <button className="btn-primary h-13 w-full !py-4 text-[15px]" disabled={busy || phone.length < 10}>
              {busy ? "Sending…" : "Send code"}
            </button>
          </motion.form>
        ) : (
          <motion.form
            key="c"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            className="mt-6 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void verify();
            }}
          >
            <label className="block text-sm font-medium text-stone-700">Code sent to {phone}</label>
            <input
              className="input !bg-sand !ring-0 text-center text-2xl font-semibold tracking-[0.5em] focus:!ring-2 focus:!ring-ink"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              autoFocus
            />
            {hint && <p className="rounded-xl bg-sand px-3 py-2 text-sm text-stone-600">{hint}</p>}
            <button className="btn-primary h-13 w-full !py-4 text-[15px]" disabled={busy || code.length !== 6}>
              {busy ? "Checking…" : "Log in"}
            </button>
            <button type="button" className="w-full text-sm text-stone-500 underline" onClick={() => setStep("phone")}>
              Use a different number
            </button>
          </motion.form>
        )}
      </AnimatePresence>
      {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {demo && step === "phone" && (
        <div className="mt-6 border-t border-black/5 pt-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Demo accounts</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {demo.map((d) => (
              <button key={d.phone} className="rounded-full bg-sand px-3.5 py-2 text-sm font-medium text-ink transition hover:bg-ink hover:text-white" onClick={() => requestCode(d.phone)}>
                {d.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
