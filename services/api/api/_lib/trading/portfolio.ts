import { getStockSnapshots } from '../market/snapshot';
import { getAssetNames } from '../market/assets';
import { getOrCreateAccount } from './account';
import { getPositionsByUser, type PositionDoc } from './position';
import { getReservedCash } from './reservations';

export type PortfolioPosition = {
  symbol: string;
  name: string | null; // company name, null if it couldn't be loaded
  quantity: number;
  averageCost: number;
  currentPrice: number | null;
  marketValue: number | null;
  costBasis: number;
  unrealizedProfitLoss: number | null;
  unrealizedProfitLossPercent: number | null;
};

export type PortfolioSummary = {
  cash: number;
  buyingPower: number;
  marketValue: number | null;
  equity: number | null;
  costBasis: number;
  unrealizedProfitLoss: number | null;
  unrealizedProfitLossPercent: number | null;
};

export type Portfolio = {
  summary: PortfolioSummary;
  positions: PortfolioPosition[];
};

export function buildPortfolioPosition(position: PositionDoc, currentPrice: number | null, name: string | null): PortfolioPosition {
  const costBasis = position.qty * position.averageCost;
  const marketValue = currentPrice === null ? null : position.qty * currentPrice;
  const unrealizedProfitLoss = marketValue === null ? null : marketValue - costBasis;
  let unrealizedProfitLossPercent: number | null;
  if (unrealizedProfitLoss === null) {
    unrealizedProfitLossPercent = null;
  } else if (costBasis === 0) {
    unrealizedProfitLossPercent = 0;
  } else {
    unrealizedProfitLossPercent = (unrealizedProfitLoss / costBasis) * 100;
  }

  return {
    symbol: position.symbol,
    name,
    quantity: position.qty,
    averageCost: position.averageCost,
    currentPrice,
    marketValue,
    costBasis,
    unrealizedProfitLoss,
    unrealizedProfitLossPercent,
  };
}

// reservedCash: cash held by pending buy orders, so it can't be spent twice
export function buildPortfolioSummary(cash: number, positions: PortfolioPosition[], reservedCash: number): PortfolioSummary {
  const hasUnavailablePrices = positions.some((position) => position.marketValue === null);
  const marketValue = hasUnavailablePrices ? null : positions.reduce((total, position) => total + (position.marketValue ?? 0), 0);
  const costBasis = positions.reduce((total, position) => total + position.costBasis, 0);
  const equity = marketValue === null ? null : cash + marketValue;
  const unrealizedProfitLoss = marketValue === null ? null : marketValue - costBasis;
  const unrealizedProfitLossPercent = unrealizedProfitLoss === null ? null : costBasis === 0 ? 0 : (unrealizedProfitLoss / costBasis) * 100;
  return {
    cash,
    buyingPower: Math.max(0, cash - reservedCash),
    marketValue,
    equity,
    costBasis,
    unrealizedProfitLoss,
    unrealizedProfitLossPercent,
  };
}

export async function getPortfolio(uid: string): Promise<Portfolio> {
  const [account, storedPositions, reservedCash] = await Promise.all([
    getOrCreateAccount(uid),
    getPositionsByUser(uid),
    getReservedCash(uid),
  ]);
  const symbols = storedPositions.map((position) => position.symbol);
  const [snapshots, names] = await Promise.all([getStockSnapshots(symbols), getAssetNames(symbols)]);
  const positions = storedPositions.map((position) => {
    const currentPrice = snapshots[position.symbol]?.lastSale ?? null;
    return buildPortfolioPosition(position, currentPrice, names[position.symbol] ?? null);
  });
  const summary = buildPortfolioSummary(account.cash, positions, reservedCash);
  return { summary, positions }; 
}
