"use client";
import type { DishDTO } from "@oya/shared";
import { useCart } from "./cart";
import { toast } from "@/components/Toast";

/** Add a dish to the cart with stock, open-hours and one-kitchen-per-cart checks. */
export function useAddToCart() {
  const cart = useCart();
  return (dish: DishDTO, qty = 1) => {
    if (!dish.vendor.isOpen) return toast.error(`${dish.vendor.name} is closed right now.`), false;
    const inCart = cart.lines.find((l) => l.item.id === dish.id)?.quantity ?? 0;
    if (inCart + qty > dish.quantity) return toast.error(`Only ${dish.quantity} ${dish.name} left today.`), false;
    const { vendor, ...item } = dish;
    if (cart.add(vendor, item, qty) === "other-vendor") {
      if (!confirm(`Your cart has food from ${cart.vendor?.name}. Start a new cart from ${vendor.name}?`)) return false;
      cart.clear();
      cart.add(vendor, item, qty);
    }
    toast.ok(`${qty} × ${dish.name} added`);
    return true;
  };
}
