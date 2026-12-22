// #1459: Paper trading practice mode with simulated balance and separate portfolio
import { getStoredValue, setStoredValue, STORAGE_KEYS } from '@/lib/storage';
import { useState, useCallback } from 'react';
import { z } from 'zod';

const STARTING_BALANCE = 10_000;
const STORAGE_KEY = STORAGE_KEYS.paperPortfolio;

export interface PaperTrade {
  keyId: string;
  action: 'buy' | 'sell';
  amount: number;
  price: number;
  timestamp: number;
}

export interface PaperPortfolio {
  balance: number;
  trades: PaperTrade[];
  holdings: Record<string, number>;
}

const paperPortfolioSchema: z.ZodType<PaperPortfolio> = z.object({
  balance: z.number(),
  trades: z.array(
    z.object({
      keyId: z.string(),
      action: z.enum(['buy', 'sell']),
      amount: z.number(),
      price: z.number(),
      timestamp: z.number(),
    })
  ),
  holdings: z.record(z.string(), z.number()),
});

function load(): PaperPortfolio {
  // Malformed or outdated data falls back to a fresh portfolio (#1528).
  return getStoredValue(STORAGE_KEY, paperPortfolioSchema, {
    balance: STARTING_BALANCE,
    trades: [],
    holdings: {},
  });
}

function save(p: PaperPortfolio) {
  setStoredValue(STORAGE_KEY, p);
}

export function usePaperPortfolio() {
  const [portfolio, setPortfolio] = useState<PaperPortfolio>(load);

  const executeTrade = useCallback((trade: Omit<PaperTrade, 'timestamp'>) => {
    setPortfolio(prev => {
      const cost = trade.amount * trade.price;
      if (trade.action === 'buy' && prev.balance < cost) return prev;
      const newBalance = trade.action === 'buy' ? prev.balance - cost : prev.balance + cost;
      const prevHolding = prev.holdings[trade.keyId] ?? 0;
      const newHolding = trade.action === 'buy' ? prevHolding + trade.amount : Math.max(0, prevHolding - trade.amount);
      const next: PaperPortfolio = {
        balance: newBalance,
        trades: [...prev.trades, { ...trade, timestamp: Date.now() }],
        holdings: { ...prev.holdings, [trade.keyId]: newHolding },
      };
      save(next);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    const fresh: PaperPortfolio = { balance: STARTING_BALANCE, trades: [], holdings: {} };
    save(fresh);
    setPortfolio(fresh);
  }, []);

  const pnl = portfolio.trades.reduce((acc, t) => {
    const sign = t.action === 'sell' ? 1 : -1;
    return acc + sign * t.amount * t.price;
  }, 0);

  return { portfolio, executeTrade, reset, pnl };
}
