import { env } from "../env.js";
import { HttpError } from "./auth.js";

/**
 * Minimal Paystack client. Docs: https://paystack.com/docs/api/transaction
 * The secret key never leaves the API; the browser only ever sees the
 * checkout URL Paystack returns.
 */
const BASE = "https://api.paystack.co";

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(BASE + path, {
    ...init,
    headers: { Authorization: `Bearer ${env.paystackSecret}`, "Content-Type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(15_000),
  }).catch(() => {
    throw new HttpError(502, "Couldn't reach the payment provider. Try again in a moment.");
  });
  const json = (await res.json().catch(() => ({}))) as { status?: boolean; message?: string; data?: T };
  if (!res.ok || !json.status || !json.data) {
    throw new HttpError(502, json.message ? `Payment provider: ${json.message}` : "The payment provider didn't respond. Try again.");
  }
  return json.data;
}

export function initialize(input: {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  channels: string[];
  metadata: Record<string, unknown>;
}) {
  return call<{ authorization_url: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: input.email,
      amount: input.amountKobo,
      currency: "NGN",
      reference: input.reference,
      callback_url: input.callbackUrl,
      channels: input.channels,
      metadata: input.metadata,
    }),
  });
}

export interface Verified {
  status: "success" | "failed" | "abandoned" | "pending" | "ongoing" | "reversed" | string;
  amount: number; // kobo
  currency: string;
  channel: string | null;
}

export function verify(reference: string) {
  return call<Verified>(`/transaction/verify/${encodeURIComponent(reference)}`);
}
