import { getMongoClient } from "../db/mongo";

// FILL ORDER
// Turns ONE pending order into a filled one, safely.
// - All writes (order, cash, position, activity) happen in one transaction: all or nothing.
// - Only database work happens inside. The caller decides the fill price and time
//   BEFORE calling this (e.g. from Alpaca bars), so a retried transaction gives the same result.

export type FillOrderInput = {
  uid: string; // safety guard: an order is only matched if it belongs to this user
  orderId: string;
  fillPrice: number; // decided by the caller
  filledAt: Date; // when it really filled (e.g. the bar time), not "now"
};

export type FillRejectReason = "insufficient_cash" | "insufficient_shares";

// What happened. Expected outcomes are RETURNED, not thrown:
// throwing would abort the transaction and roll back the "rejected" status too.
// Only real failures (DB down, network) throw → nothing is saved, order stays pending.
export type FillOrderResult =
  | { status: "filled"; fillPrice: number }
  | { status: "rejected"; reason: FillRejectReason }
  | { status: "not_pending" }; // already filled / cancelled / expired by someone else

export async function fillOrder(input: FillOrderInput): Promise<FillOrderResult> {
  const client = await getMongoClient();
  const session = client.startSession();

  try {
    // withTransaction commits if the callback finishes, aborts if it throws,
    // and may run the callback MORE THAN ONCE on temporary conflicts.
    // It returns whatever the callback returns.
    return await session.withTransaction(async () => {
      // TODO (next sub-steps), every call must pass { session }:
      // 1. claim the order (only if still pending)
      // 2. update cash
      // 3. update the position
      // 4. write the activity
      return { status: "not_pending" } as FillOrderResult;
    });
  } finally {
    // Always close the session, even when something throws. 
    await session.endSession();
  }
}
