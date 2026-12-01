import { getDb } from "../db/mongo";
import type { OrderDoc } from "./order";

// RESERVATIONS
// Pending orders hold cash (buys) or shares (sells) so the same money or shares
// can't be used twice. Nothing is stored separately: the totals are always
// calculated from the pending orders themselves, so they can never drift.

// Cash held by all of a user's pending BUY orders
export async function getReservedCash(uid: string): Promise<number> {
  const db = await getDb();
  const [result] = await db
    .collection<OrderDoc>("orders")
    .aggregate<{ total: number }>([
      { $match: { uid, status: "pending", side: "buy" } },
      {
        $group: {
          _id: null,
          total: {
            $sum: {
              // Orders placed before reservations existed have no reservedCash:
              // fall back to qty x limitPrice
              $ifNull: ["$reservedCash", { $multiply: ["$qty", { $ifNull: ["$limitPrice", 0] }] }],
            },
          },
        },
      },
    ])
    .toArray();

  return result?.total ?? 0;
}

// Shares of one symbol held by a user's pending SELL orders
export async function getReservedShares(uid: string, symbol: string): Promise<number> {
  const db = await getDb();
  const [result] = await db
    .collection<OrderDoc>("orders")
    .aggregate<{ total: number }>([
      { $match: { uid, symbol, status: "pending", side: "sell" } },
      { $group: { _id: null, total: { $sum: "$qty" } } },
    ])
    .toArray();

  return result?.total ?? 0;
}
