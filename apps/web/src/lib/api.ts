import type { Role } from "@oya/shared";
import { useSession } from "./session";

export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Fetch from the Oya API as the given role (each dashboard keeps its own session). */
export async function api<T>(path: string, opts: { method?: string; body?: unknown; role?: Role } = {}): Promise<T> {
  const token = opts.role ? useSession.getState().sessions[opts.role]?.token : undefined;
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/v1${path}`, {
      method: opts.method ?? (opts.body ? "POST" : "GET"),
      headers: {
        ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "You seem to be offline. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && opts.role) useSession.getState().logout(opts.role);
    throw new ApiError(res.status, (data as { error?: string }).error ?? "Something went wrong. Try again.");
  }
  return data as T;
}
