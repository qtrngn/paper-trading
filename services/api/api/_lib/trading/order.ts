import { getDb } from "../db/mongo";

export type OrderSide = "buy" | "sell";
export type OrderType = "market" | "limit";
export type OrderStatus = "pending" | "filled" | "cancelled" | "rejected" | "expired";

// How long a waiting order stays alive
// day = until the close of the session it can first trade in
// gtc = "good 'til cancelled", capped at GTC_EXPIRY_DAYS
export type TimeInForce = "day" | "gtc";
export const GTC_EXPIRY_DAYS = 90;

export type OrderDoc = {
  id: string;
  uid: string;
  symbol: string;
  side: OrderSide;
  qty: number;
  type: OrderType;
  limitPrice: number | null;
  status: OrderStatus;
  timeInForce: TimeInForce;
  expiresAt: Date | null; // null only for orders that filled immediately
  // Cash held back while a BUY order is pending (0 for sells and filled orders).
  // Buying power = cash - sum of reservedCash of pending buys.
  reservedCash: number;
  submittedAt: Date;
  filledAt: Date | null;
  fillPrice: number | null;
  createdAt: Date;
  updatedAt: Date;
};

export type BuildOrderInput = {
  id: string;
  uid: string;
  symbol: string;
  side: OrderSide;
  qty: number;
  type: OrderType;
  limitPrice: number | null;
  status: "filled" | "pending";
  executionPrice: number;
  timeInForce: TimeInForce;
  expiresAt: Date | null;
  reservedCash: number;
  now: Date;
};

export function buildOrderDoc(input: BuildOrderInput): OrderDoc {
  const { id, uid, symbol, side, qty, type, limitPrice, status, executionPrice, timeInForce, expiresAt, reservedCash, now } = input;
  return {
    id,
    uid,
    symbol,
    side,
    qty,
    type,
    limitPrice,
    status,
    timeInForce,
    expiresAt: status === "pending" ? expiresAt : null,
    reservedCash: status === "pending" && side === "buy" ? reservedCash : 0,
    submittedAt: now,
    filledAt: status === "filled" ? now : null,
    fillPrice: status === "filled" ? executionPrice : null,
    createdAt: now,
    updatedAt: now,
  };
}

// GTC orders expire GTC_EXPIRY_DAYS after they were placed
export function getGtcExpiry(placedAt: Date): Date {
  return new Date(placedAt.getTime() + GTC_EXPIRY_DAYS * 24 * 60 * 60 * 1000);
}

// ORDERS FOR ONE USER, NEWEST FIRST
export async function getOrdersByUser(uid: string) {
  const db = await getDb();
  const orders = db.collection<OrderDoc>("orders");
  return orders.find({ uid }).sort({ createdAt: -1 }).toArray();
}
