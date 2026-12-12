"use client";
import { useEffect, useRef } from "react";
import { io, type Socket } from "socket.io-client";
import type { ClientToServerEvents, Role, ServerToClientEvents } from "@oya/shared";
import { API_URL } from "./api";
import { useSession } from "./session";

type S = Socket<ServerToClientEvents, ClientToServerEvents>;
const sockets = new Map<string, S>();

/** One socket per role/token. Reconnects automatically on flaky networks. */
export function getSocket(role?: Role): S {
  const token = role ? useSession.getState().sessions[role]?.token : undefined;
  const key = token ?? "anon";
  let s = sockets.get(key);
  if (!s) {
    s = io(API_URL, { auth: token ? { token } : {}, transports: ["websocket", "polling"] });
    sockets.set(key, s);
  }
  return s;
}

export function useSocketEvent<E extends keyof ServerToClientEvents>(
  role: Role | undefined,
  event: E,
  handler: ServerToClientEvents[E],
  onConnect?: (s: S) => void,
) {
  const token = useSession((st) => (role ? st.sessions[role]?.token : undefined));
  const ref = useRef(handler);
  ref.current = handler;
  const connectRef = useRef(onConnect);
  connectRef.current = onConnect;
  useEffect(() => {
    if (role && !token) return;
    const s = getSocket(role);
    const fn = ((...args: unknown[]) => (ref.current as (...a: unknown[]) => void)(...args)) as never;
    s.on(event, fn);
    const join = () => connectRef.current?.(s);
    if (s.connected) join();
    s.on("connect", join);
    return () => {
      s.off(event, fn);
      s.off("connect", join);
    };
  }, [role, token, event]);
}
