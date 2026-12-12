"use client";
import type { ReactNode } from "react";
import type { Role } from "@oya/shared";
import { useSession } from "@/lib/session";
import { useMounted } from "@/lib/hooks";
import Link from "next/link";
import { motion } from "motion/react";
import { LoginCard } from "./LoginCard";
import { DishImage } from "./DishImage";

const ROLE_DISH = { vendor: ["rice", "#D9480F"], rider: ["skewer", "#92400E"], admin: ["drink", "#B91C1C"], customer: ["rice", "#D9480F"] } as const;

/** Shared frame for the vendor, rider and admin apps: login gate + top bar. */
export function Shell({
  role,
  label,
  demo,
  right,
  children,
}: {
  role: Role;
  label: string;
  demo: { label: string; phone: string }[];
  right?: ReactNode;
  children: ReactNode;
}) {
  const mounted = useMounted();
  const session = useSession((s) => s.sessions[role]);
  const logout = useSession((s) => s.logout);
  if (!mounted) return <div className="min-h-dvh bg-cream" />;
  if (!session) {
    const [kind, color] = ROLE_DISH[role];
    return (
      <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-cream p-5">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_20%,#ffffff_0%,transparent_60%)]" />
        <div className="relative w-full max-w-md">
          <div className="mb-2 flex justify-center">
            <Brand label={label} href={`/${role}`} />
          </div>
          <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: [0, -8, 0], opacity: 1 }} transition={{ y: { repeat: Infinity, duration: 4, ease: "easeInOut" }, opacity: { duration: 0.6 } }}>
            <DishImage kind={kind} color={color} className="mx-auto -mb-6 h-48 w-64" />
          </motion.div>
          <LoginCard role={role} demo={demo} />
        </div>
      </div>
    );
  }
  const initial = (session.user.name ?? session.user.phone).replace("+234", "")[0]?.toUpperCase();
  return (
    <div className="min-h-dvh bg-cream">
      <header className="sticky top-0 z-40 border-b border-black/[0.04] bg-cream/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-3">
          <Brand label={label} href={`/${role}`} />
          <div className="flex items-center gap-2 sm:gap-3">
            {right}
            <button
              onClick={() => logout(role)}
              title="Log out"
              className="group flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 text-sm font-medium text-stone-600 shadow-sm transition hover:text-ink"
            >
              <span className="grid size-8 place-items-center rounded-full bg-gradient-to-br from-[#5b8def] to-[#1f4d3a] text-xs font-bold text-white">{initial}</span>
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}

export function Brand({ label, href }: { label: string; href: string }) {
  return (
    <Link href={href} className="flex items-center gap-2">
      <span className="grid size-9 place-items-center rounded-xl bg-ink text-white">
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
          <circle cx="12" cy="12" r="6.5" />
          <path d="M18.5 12h3" />
        </svg>
      </span>
      <span className="text-xl font-bold tracking-tight text-ink">oya</span>
      <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500 shadow-sm">{label}</span>
    </Link>
  );
}

export function Switch({ on, onChange, labels = ["Off", "On"] }: { on: boolean; onChange: (v: boolean) => void; labels?: [string, string] }) {
  return (
    <button
      onClick={() => onChange(!on)}
      className={`relative flex h-10 items-center gap-2 rounded-full pl-1 pr-4 text-sm font-semibold shadow-sm transition-colors duration-300 ${on ? "bg-ink text-white" : "bg-white text-stone-500"}`}
    >
      <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 30 }} className={`grid size-8 place-items-center rounded-full ${on ? "bg-[#34C759]" : "bg-stone-200"}`}>
        <span className="size-2 rounded-full bg-white" />
      </motion.span>
      {on ? labels[1] : labels[0]}
    </button>
  );
}

/** Short two-tone chime made with Web Audio (no sound file to download). */
export function chime() {
  try {
    const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    [880, 1320, 880, 1320].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      o.type = "triangle";
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + i * 0.18 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.16);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.18);
      o.stop(ctx.currentTime + i * 0.18 + 0.17);
    });
  } catch {
    /* audio blocked until user interacts */
  }
}
