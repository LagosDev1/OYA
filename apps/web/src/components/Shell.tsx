"use client";
import type { ReactNode } from "react";
import type { Role } from "@oya/shared";
import { useSession } from "@/lib/session";
import { useMounted } from "@/lib/hooks";
import { Logo } from "./Logo";
import { LoginCard } from "./LoginCard";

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
  if (!mounted) return <div className="min-h-dvh bg-sand" />;
  if (!session)
    return (
      <div className="grid min-h-dvh place-items-center bg-forest p-4">
        <div className="w-full max-w-md">
          <div className="mb-6 flex justify-center">
            <Logo suffix={label} light href={`/${role}`} />
          </div>
          <LoginCard role={role} demo={demo} />
        </div>
      </div>
    );
  return (
    <div className="min-h-dvh bg-sand">
      <header className="sticky top-0 z-40 bg-forest text-cream">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Logo suffix={label} light href={`/${role}`} />
          <div className="flex items-center gap-3">
            {right}
            <button onClick={() => logout(role)} className="rounded-full px-3 py-2 text-sm text-cream/70 hover:bg-white/10 hover:text-cream">
              Log out
            </button>
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}

export function Switch({ on, onChange, labels = ["Off", "On"] }: { on: boolean; onChange: (v: boolean) => void; labels?: [string, string] }) {
  return (
    <button
      onClick={() => onChange(!on)}
      className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-sm font-semibold transition ${on ? "bg-green-500 text-white" : "bg-white/15 text-cream"}`}
    >
      <span className={`size-6 rounded-full bg-white shadow transition-transform duration-300 ${on ? "translate-x-0" : ""}`} />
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
