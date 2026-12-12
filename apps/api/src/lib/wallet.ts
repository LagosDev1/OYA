import { and, eq, gte, sql } from "drizzle-orm";
import { schema, type DB } from "../db/client.js";
import { HttpError } from "./auth.js";

const { users, walletTransactions } = schema;

/** A database handle or an open transaction: both expose the same query API. */
export type Tx = Pick<DB, "select" | "insert" | "update">;

type Kind = "topup" | "order" | "refund";

/**
 * Add money to a wallet. `reference` is unique in the ledger, so calling this twice
 * for the same payment or refund (webhook retry, double click, two API instances)
 * credits only once. Returns the new balance, or null if it was already applied.
 * Call inside a transaction so the ledger row and the balance change together.
 */
export async function credit(
  tx: Tx,
  input: { userId: string; amount: number; kind: Kind; description: string; reference: string; orderId?: string | null },
): Promise<number | null> {
  if (input.amount <= 0) throw new Error("credit amount must be positive");
  const [row] = await tx
    .insert(walletTransactions)
    .values({ ...input, orderId: input.orderId ?? null, balanceAfter: 0 })
    .onConflictDoNothing({ target: walletTransactions.reference })
    .returning({ id: walletTransactions.id });
  if (!row) return null;
  const [u] = await tx
    .update(users)
    .set({ walletBalance: sql`${users.walletBalance} + ${input.amount}` })
    .where(eq(users.id, input.userId))
    .returning({ balance: users.walletBalance });
  await tx.update(walletTransactions).set({ balanceAfter: u!.balance }).where(eq(walletTransactions.id, row.id));
  return u!.balance;
}

/**
 * Take money from a wallet. The balance check and the deduction are one conditional
 * UPDATE (`balance >= amount`), so two orders placed at the same moment can never
 * spend the same naira twice. Throws 402 when there isn't enough.
 */
export async function debit(
  tx: Tx,
  input: { userId: string; amount: number; description: string; reference: string; orderId?: string | null },
): Promise<number> {
  const [u] = await tx
    .update(users)
    .set({ walletBalance: sql`${users.walletBalance} - ${input.amount}` })
    .where(and(eq(users.id, input.userId), gte(users.walletBalance, input.amount)))
    .returning({ balance: users.walletBalance });
  if (!u) {
    const [cur] = await tx.select({ b: users.walletBalance }).from(users).where(eq(users.id, input.userId));
    throw new HttpError(
      402,
      `Your wallet has ₦${(cur?.b ?? 0).toLocaleString("en-NG")}. Top up or pay with card or transfer.`,
    );
  }
  await tx.insert(walletTransactions).values({
    userId: input.userId,
    kind: "order",
    amount: -input.amount,
    balanceAfter: u.balance,
    description: input.description,
    orderId: input.orderId ?? null,
    reference: input.reference,
  });
  return u.balance;
}
