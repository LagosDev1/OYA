"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { naira } from "@oya/shared";
import { cartTotals, useCart } from "@/lib/cart";
import { Modal } from "./Modal";

export function CartDrawer() {
  const { open, setOpen, lines, vendor, setQty, clear } = useCart();
  const { subtotal, total } = cartTotals(lines, vendor?.deliveryFee);
  return (
    <Modal open={open} onClose={() => setOpen(false)} side="right">
      <div className="flex items-center justify-between border-b border-black/5 px-6 py-5">
        <div>
          <h2 className="font-display text-2xl font-semibold text-forest">Your cart</h2>
          {vendor && <p className="text-sm text-stone-500">from {vendor.name}</p>}
        </div>
        <button onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded-full hover:bg-black/5" aria-label="Close">
          ✕
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {lines.length === 0 ? (
          <div className="grid h-full place-items-center text-center">
            <div>
              <div className="mx-auto mb-4 grid size-20 place-items-center rounded-full bg-marigold-100 text-4xl">🍲</div>
              <p className="font-display text-xl text-forest">Your cart is empty</p>
              <p className="mt-1 text-sm text-stone-500">Pick a kitchen and add something tasty.</p>
            </div>
          </div>
        ) : (
          <ul className="space-y-3">
            <AnimatePresence initial={false}>
              {lines.map((l) => (
                <motion.li
                  key={l.item.id}
                  layout
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -30, height: 0 }}
                  className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-black/5"
                >
                  <div className="size-12 shrink-0 rounded-xl" style={{ background: `radial-gradient(circle at 35% 30%, #fff8, ${l.item.color})` }} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{l.item.name}</p>
                    <p className="text-sm text-stone-500">{naira(l.item.price)}</p>
                    {l.quantity >= l.item.quantity && <p className="text-xs text-amber-700">Max available ({l.item.quantity})</p>}
                  </div>
                  <div className="flex items-center gap-1 rounded-full bg-sand p-1">
                    <button className="grid size-8 place-items-center rounded-full bg-white font-bold" onClick={() => setQty(l.item.id, l.quantity - 1)}>
                      −
                    </button>
                    <span className="w-6 text-center font-semibold">{l.quantity}</span>
                    <button
                      className="grid size-8 place-items-center rounded-full bg-white font-bold disabled:opacity-40"
                      disabled={l.quantity >= l.item.quantity}
                      onClick={() => setQty(l.item.id, l.quantity + 1)}
                    >
                      +
                    </button>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>
      {lines.length > 0 && (
        <div className="space-y-2 border-t border-black/5 bg-white px-6 py-5">
          <Row label="Subtotal" value={naira(subtotal)} />
          <Row label="Delivery" value={naira(vendor?.deliveryFee ?? 0)} />
          <Row label="Total" value={naira(total)} bold />
          <Link href="/checkout" onClick={() => setOpen(false)} className="btn-accent mt-3 w-full !py-4 text-base">
            Checkout · {naira(total)}
          </Link>
          <button className="w-full text-center text-sm text-stone-500 underline" onClick={clear}>
            Clear cart
          </button>
        </div>
      )}
    </Modal>
  );
}

const Row = ({ label, value, bold }: { label: string; value: string; bold?: boolean }) => (
  <div className={`flex justify-between ${bold ? "text-lg font-bold text-forest" : "text-sm text-stone-600"}`}>
    <span>{label}</span>
    <span>{value}</span>
  </div>
);
