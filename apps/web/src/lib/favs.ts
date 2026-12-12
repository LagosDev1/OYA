"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useFavs = create<{ ids: string[]; toggle: (id: string) => void }>()(
  persist(
    (set) => ({
      ids: [],
      toggle: (id) => set((s) => ({ ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : [...s.ids, id] })),
    }),
    { name: "oya.favs" },
  ),
);
