"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

/** The customer's delivery address, shared by the home screen and checkout. */
export const useAddress = create<{ address: string; set: (a: string) => void }>()(
  persist(
    (set) => ({
      address: "",
      set: (address) => set({ address: address.trim() }),
    }),
    {
      name: "oya.addr",
      // carry over the address saved by the older checkout
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as { address?: string };
        const legacy = typeof localStorage !== "undefined" ? localStorage.getItem("oya.address") ?? "" : "";
        return { ...current, address: p.address || legacy };
      },
    },
  ),
);

/** "14 Church Street, Ilesa" → "14 Church Street" */
export const shortAddress = (a: string) => a.split(/[,\n]/)[0]!.trim().slice(0, 28);
