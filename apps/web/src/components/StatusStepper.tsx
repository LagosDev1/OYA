"use client";
import { motion } from "motion/react";
import { CUSTOMER_STEPS, STATUS_LABEL, type OrderDTO } from "@oya/shared";

export function StatusStepper({ order }: { order: OrderDTO }) {
  if (order.status === "cancelled") {
    return (
      <div className="rounded-2xl bg-red-50 p-4 text-red-800">
        <p className="font-semibold">Order cancelled</p>
        <p className="text-sm">{order.cancelReason}</p>
      </div>
    );
  }
  const current = CUSTOMER_STEPS.indexOf(order.status);
  return (
    <ol className="relative space-y-0">
      {CUSTOMER_STEPS.map((s, i) => {
        const done = i < current;
        const active = i === current;
        const at = order.timeline[s];
        return (
          <li key={s} className="relative flex gap-4 pb-6 last:pb-0">
            {i < CUSTOMER_STEPS.length - 1 && (
              <div className="absolute left-[15px] top-8 h-[calc(100%-24px)] w-0.5 overflow-hidden rounded bg-stone-200">
                <motion.div
                  className="w-full bg-forest"
                  initial={{ height: 0 }}
                  animate={{ height: done ? "100%" : "0%" }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                />
              </div>
            )}
            <div className="relative">
              {active && <span className="absolute inset-0 rounded-full bg-marigold animate-ping-soft" />}
              <motion.div
                className={`relative grid size-8 place-items-center rounded-full text-sm font-bold ${
                  done ? "bg-forest text-cream" : active ? "bg-marigold text-forest-900" : "bg-stone-200 text-stone-500"
                }`}
                animate={{ scale: active ? [1, 1.12, 1] : 1 }}
                transition={{ repeat: active ? Infinity : 0, duration: 1.8 }}
              >
                {done ? "✓" : i + 1}
              </motion.div>
            </div>
            <div className="pt-1">
              <p className={`font-semibold ${active ? "text-forest" : done ? "text-stone-800" : "text-stone-400"}`}>{STATUS_LABEL[s]}</p>
              {at && <p className="text-xs text-stone-500">{new Date(at).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" })}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
