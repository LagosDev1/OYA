"use client";
import type { PayChannel, PaymentStartDTO } from "@oya/shared";
import { api } from "./api";

/** Where Paystack sends the customer back to. Must be one of the API's allowed origins. */
const returnUrl = () => `${window.location.origin}/pay/return`;

function go(p: PaymentStartDTO) {
  if (p.authorizationUrl) window.location.assign(p.authorizationUrl);
  else window.location.assign(`/pay/return?ref=${encodeURIComponent(p.reference)}&sim=1`);
}

/** Card or bank transfer for an order: opens Paystack's secure checkout. */
export async function payForOrder(orderId: string, channel: PayChannel) {
  go(await api<PaymentStartDTO>("/payments/start", { role: "customer", body: { orderId, channel, callbackUrl: returnUrl() } }));
}

/** Fund the wallet with card or bank transfer. `next` is where to go after a successful top-up. */
export async function fundWallet(amount: number, channel: PayChannel, next?: string) {
  if (next) sessionStorage.setItem("oya.afterTopup", next);
  else sessionStorage.removeItem("oya.afterTopup");
  go(await api<PaymentStartDTO>("/wallet/topup", { role: "customer", body: { amount, channel, callbackUrl: returnUrl() } }));
}
