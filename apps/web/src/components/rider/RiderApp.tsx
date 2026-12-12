"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { naira, type OrderDTO } from "@oya/shared";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { useSocketEvent } from "@/lib/socket";
import { DishImage } from "@/components/DishImage";
import { Shell, Switch, chime } from "../Shell";
import { toast } from "../Toast";

const DEMO = [
  { label: "Kunle", phone: "09020000001" },
  { label: "Emeka", phone: "09020000002" },
  { label: "Sani", phone: "09020000003" },
];
const RIDER_SHARE = 0.8;

export function RiderApp() {
  return (
    <Shell role="rider" label="rider" demo={DEMO}>
      <RiderHome />
    </Shell>
  );
}

function RiderHome() {
  const me = useApi<{ id: string; name: string; isOnline: boolean; vehicle: string }>("/riders/me", "rider");
  const jobs = useApi<OrderDTO[]>("/riders/me/jobs", "rider");
  const active = useApi<OrderDTO[]>("/riders/me/deliveries", "rider");
  const earnings = useApi<{ today: number; todayTrips: number; total: number; trips: number; cashToRemit: number }>("/riders/me/earnings", "rider");
  const online = me.data?.isOnline ?? false;

  useSocketEvent("rider", "job:available", (o) => {
    if (!me.data?.isOnline) return;
    chime();
    if ("vibrate" in navigator) navigator.vibrate?.([200, 100, 200]);
    jobs.setData((l) => [o, ...(l ?? []).filter((x) => x.id !== o.id)]);
  });
  useSocketEvent("rider", "job:taken", ({ orderId }) => jobs.setData((l) => l?.filter((x) => x.id !== orderId) ?? null));
  useSocketEvent("rider", "order:updated", (o) => {
    active.setData((l) => {
      const rest = (l ?? []).filter((x) => x.id !== o.id);
      return o.status === "rider_assigned" || o.status === "picked_up" ? [o, ...rest] : rest;
    });
  });

  const toggle = async (isOnline: boolean) => {
    try {
      await api("/riders/me/availability", { role: "rider", method: "PATCH", body: { isOnline } });
      me.setData((d) => (d ? { ...d, isOnline } : d));
      if (isOnline) jobs.reload();
      toast.ok(isOnline ? "You're online. Jobs will pop up here." : "You're offline.");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const accept = async (o: OrderDTO) => {
    try {
      const got = await api<OrderDTO>(`/jobs/${o.id}/accept`, { role: "rider", method: "POST", body: {} });
      jobs.setData((l) => l?.filter((x) => x.id !== o.id) ?? null);
      active.setData((l) => [got, ...(l ?? []).filter((x) => x.id !== got.id)]);
      toast.ok("Job is yours. Head to the kitchen.");
    } catch (e) {
      toast.error((e as Error).message);
      jobs.reload();
    }
  };

  const step = async (o: OrderDTO, status: "picked_up" | "delivered", cashCollected?: number) => {
    try {
      await api<OrderDTO>(`/orders/${o.id}/status`, { role: "rider", method: "PATCH", body: { status, cashCollected } });
      if (status === "delivered") {
        active.setData((l) => l?.filter((x) => x.id !== o.id) ?? null);
        earnings.reload();
        toast.ok(`Delivered! +${naira(o.deliveryFee * RIDER_SHARE)}`);
      } else active.reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <main className="mx-auto max-w-xl space-y-5 px-4 py-6">
      <motion.section
        animate={{ backgroundColor: online ? "#141414" : "#F5F5F3", color: online ? "#ffffff" : "#141414" }}
        className="relative overflow-hidden rounded-[2rem] p-6 shadow-[0_30px_60px_-35px_rgba(0,0,0,0.5)]"
      >
        {online && <span className="absolute right-6 top-6 size-3 rounded-full bg-[#34C759] animate-ping-soft" />}
        <div className="pointer-events-none absolute -right-6 top-2 h-36 w-48 sm:right-6"><DishImage kind="skewer" color="#92400E" className="h-full w-full" /></div>
        <p className="text-sm opacity-70">Hi {me.data?.name ?? ""} · {me.data?.vehicle}</p>
        <p className="mt-1 text-3xl font-bold tracking-tight">{online ? "You're online" : "You're offline"}</p>
        <p className="text-sm opacity-70">{online ? "Waiting for jobs near you…" : "Go online to start receiving delivery jobs."}</p>
        <div className="mt-4">
          <Switch on={online} onChange={toggle} labels={["Go online", "Online"]} />
        </div>
        <div className="mt-6 grid grid-cols-3 gap-3 text-center">
          {[
            [naira(earnings.data?.today ?? 0), "today"],
            [String(earnings.data?.todayTrips ?? 0), "trips"],
            [naira(earnings.data?.cashToRemit ?? 0), "cash to remit"],
          ].map(([v, l]) => (
            <div key={l} className={`relative rounded-2xl p-3 backdrop-blur ${online ? "bg-white/10" : "bg-white"}`}>
              <p className="text-xl font-bold tracking-tight">{v}</p>
              <p className="text-xs opacity-70">{l}</p>
            </div>
          ))}
        </div>
      </motion.section>

      <AnimatePresence>
        {(active.data ?? []).map((o) => (
          <ActiveDelivery key={o.id} o={o} onStep={step} />
        ))}
      </AnimatePresence>

      {online && (
        <section>
          <h2 className="mb-3 text-2xl font-bold tracking-tight text-ink">Available jobs</h2>
          <div className="space-y-3">
            <AnimatePresence initial={false}>
              {(jobs.data ?? []).map((o) => (
                <motion.article
                  key={o.id}
                  layout
                  initial={{ opacity: 0, x: 60 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -60 }}
                  className="card p-5"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Pickup</p>
                      <p className="font-semibold">{o.vendorName}</p>
                      <p className="text-sm text-stone-600">{o.vendorAddress}</p>
                    </div>
                    <p className="rounded-full bg-ink px-3.5 py-1.5 text-lg font-bold text-white">
                      +{naira(o.deliveryFee * RIDER_SHARE)}
                    </p>
                  </div>
                  <div className="mt-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Drop-off</p>
                    <p className="text-sm text-stone-700">{o.deliveryAddress}</p>
                  </div>
                  <p className="mt-2 text-xs text-stone-500">
                    {o.items.reduce((s, l) => s + l.quantity, 0)} items · {o.paymentMethod === "cash" ? `Collect ${naira(o.total)} cash` : "Already paid"}
                  </p>
                  <button className="btn-accent mt-4 w-full !py-3.5 text-base" onClick={() => accept(o)}>
                    Accept job
                  </button>
                </motion.article>
              ))}
            </AnimatePresence>
            {!jobs.data?.length && (
              <div className="rounded-3xl border-2 border-dashed border-black/10 p-10 text-center text-stone-500">
                <motion.p animate={{ x: [-8, 8, -8] }} transition={{ repeat: Infinity, duration: 2 }} className="text-4xl">
                  🛵
                </motion.p>
                <p className="mt-2">No jobs right now. We&apos;ll chime when one comes in.</p>
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}

function ActiveDelivery({ o, onStep }: { o: OrderDTO; onStep: (o: OrderDTO, s: "picked_up" | "delivered", cash?: number) => void }) {
  const [cash, setCash] = useState(String(o.total));
  const picked = o.status === "picked_up";
  return (
    <motion.section layout initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className="card overflow-hidden">
      <div className="bg-ink px-5 py-3 font-semibold text-white">
        {picked ? "Deliver to customer" : "Go to the kitchen"} · {o.code}
      </div>
      <div className="space-y-3 p-5">
        <div className={picked ? "opacity-50" : ""}>
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Pickup</p>
          <p className="font-semibold">{o.vendorName}</p>
          <p className="text-sm text-stone-600">{o.vendorAddress}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Drop-off</p>
          <p className="font-semibold">{o.customerName ?? "Customer"}</p>
          <p className="text-sm text-stone-600">{o.deliveryAddress}</p>
          <a href={`tel:${o.customerPhone}`} className="mt-2 inline-flex items-center gap-1 rounded-full bg-sand px-3 py-1.5 text-sm font-semibold text-ink">
            📞 {o.customerPhone}
          </a>
        </div>
        <p className="text-sm text-stone-600">{o.items.map((l) => `${l.quantity}× ${l.name}`).join(", ")}</p>
        {!picked ? (
          <button className="btn-primary w-full !py-3.5 text-base" onClick={() => onStep(o, "picked_up")}>
            I&apos;ve picked up the food
          </button>
        ) : (
          <div className="space-y-2">
            {o.paymentMethod === "cash" && (
              <label className="block text-sm">
                Cash collected (₦)
                <input className="input mt-1" inputMode="numeric" value={cash} onChange={(e) => setCash(e.target.value.replace(/\D/g, ""))} />
              </label>
            )}
            <button className="btn-primary w-full !py-3.5 text-base" onClick={() => onStep(o, "delivered", o.paymentMethod === "cash" ? Number(cash) : undefined)}>
              Mark delivered
            </button>
          </div>
        )}
      </div>
    </motion.section>
  );
}
