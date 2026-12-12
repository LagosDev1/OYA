"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { MenuItemDTO, VendorDTO } from "@oya/shared";

export interface CartLine {
  item: MenuItemDTO;
  quantity: number;
}

export type CartVendor = Pick<VendorDTO, "id" | "slug" | "name" | "deliveryFee">;

interface CartState {
  vendor: Pick<VendorDTO, "id" | "slug" | "name" | "deliveryFee"> | null;
  lines: CartLine[];
  open: boolean;
  setOpen: (o: boolean) => void;
  add: (vendor: CartVendor, item: MenuItemDTO, qty?: number) => "ok" | "other-vendor";
  setQty: (itemId: string, qty: number) => void;
  syncStock: (item: MenuItemDTO) => void;
  clear: () => void;
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      vendor: null,
      lines: [],
      open: false,
      setOpen: (open) => set({ open }),
      add: (vendor, item, qty = 1) => {
        const st = get();
        if (st.vendor && st.vendor.id !== vendor.id && st.lines.length) return "other-vendor";
        const existing = st.lines.find((l) => l.item.id === item.id);
        const nextQty = Math.min((existing?.quantity ?? 0) + qty, item.quantity);
        set({
          vendor: { id: vendor.id, slug: vendor.slug, name: vendor.name, deliveryFee: vendor.deliveryFee },
          lines: existing
            ? st.lines.map((l) => (l.item.id === item.id ? { ...l, quantity: nextQty } : l))
            : [...st.lines, { item, quantity: nextQty }],
        });
        return "ok";
      },
      setQty: (id, qty) =>
        set((st) => {
          const lines = st.lines
            .map((l) => (l.item.id === id ? { ...l, quantity: Math.min(qty, l.item.quantity) } : l))
            .filter((l) => l.quantity > 0);
          return { lines, vendor: lines.length ? st.vendor : null };
        }),
      // Live stock updates from the kitchen keep the cart honest.
      syncStock: (item) =>
        set((st) => ({
          lines: st.lines.map((l) =>
            l.item.id === item.id ? { item, quantity: Math.min(l.quantity, Math.max(item.isAvailable ? item.quantity : 0, 0)) } : l,
          ),
        })),
      clear: () => set({ lines: [], vendor: null }),
    }),
    { name: "oya.cart", partialize: (s) => ({ vendor: s.vendor, lines: s.lines }) },
  ),
);

export const cartTotals = (lines: CartLine[], fee = 0) => {
  const subtotal = lines.reduce((s, l) => s + l.item.price * l.quantity, 0);
  const count = lines.reduce((s, l) => s + l.quantity, 0);
  return { subtotal, count, total: subtotal + (lines.length ? fee : 0) };
};
