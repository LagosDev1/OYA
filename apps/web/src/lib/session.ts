"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Role } from "@oya/shared";

export interface Session {
  token: string;
  user: { id: string; name: string | null; phone: string; role: Role };
}

interface SessionState {
  sessions: Partial<Record<Role, Session>>;
  login: (role: Role, s: Session) => void;
  logout: (role: Role) => void;
}

/** One session per role, so a single browser can run the customer, vendor and rider apps side by side. */
export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      sessions: {},
      login: (role, s) => set((st) => ({ sessions: { ...st.sessions, [role]: s } })),
      logout: (role) =>
        set((st) => {
          const next = { ...st.sessions };
          delete next[role];
          return { sessions: next };
        }),
    }),
    { name: "oya.sessions" },
  ),
);
