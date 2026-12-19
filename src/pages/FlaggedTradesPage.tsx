import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useTradeFlags } from '../hooks/useTradeFlags';
import TradeFlagDrawer from '../components/admin/TradeFlagDrawer';
import { walletPath } from '../utils/walletPath';
import type { TradeFlag, TradeFlagFilters } from '../types/tradeFlags';

const short = (a: string) => (a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a);

function parseFilters(sp: URLSearchParams): TradeFlagFilters {
  const num = (k: string) => {
    const v = sp.get(k);
    return v !== null && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : undefined;
  };
  return {
    rule: sp.get('rule') || undefined,
    minScore: num('minScore'),
    maxScore: num('maxScore'),
    from: sp.get('from') || undefined,
    to: sp.get('to') || undefined,
  };
}

export default function FlaggedTradesPage() {
  const [sp, setSp] = useSearchParams();
  const filters = useMemo(() => parseFilters(sp), [sp]);
  const [selected, setSelected] = useState<TradeFlag | null>(null);

  const q = useTradeFlags(filters);
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(sp);
    if (value) next.set(key, value);
    else next.delete(key);
    setSp(next, { replace: true });
  };

  const field = (key: string, label: string, type = 'text') => (
    <label className="flex flex-col text-xs">
      {label}
      <input
        aria-label={label}
        type={type}
        value={sp.get(key) ?? ''}
        onChange={(e) => setFilter(key, e.target.value)}
        className="mt-1 rounded border px-2 py-1 text-sm"
      />
    </label>
  );

  return (
    <main className="p-6">
      <h1 className="text-2xl font-semibold">Flagged trades</h1>

      <div className="mt-4 flex flex-wrap gap-3">
        {field('rule', 'Rule')}
        {field('minScore', 'Min score', 'number')}
        {field('maxScore', 'Max score', 'number')}
        {field('from', 'From', 'date')}
        {field('to', 'To', 'date')}
      </div>

      {q.isLoading && <p className="mt-6">Loading…</p>}
      {q.isError && <p className="mt-6 text-red-600">Failed to load flags.</p>}

      {!q.isLoading && !q.isError && (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b">
                <th className="py-2">Buyer / Seller</th>
                <th>Key</th>
                <th>Amount</th>
                <th>Rule</th>
                <th>Score</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((f) => (
                <tr
                  key={f.id}
                  onClick={() => setSelected(f)}
                  className="cursor-pointer border-b hover:bg-gray-50"
                >
                  <td className="py-2">
                    <Link
                      to={walletPath(f.buyerWallet)}
                      onClick={(e) => e.stopPropagation()}
                      className="underline"
                    >
                      {short(f.buyerWallet)}
                    </Link>
                    {' ↔ '}
                    <Link
                      to={walletPath(f.sellerWallet)}
                      onClick={(e) => e.stopPropagation()}
                      className="underline"
                    >
                      {short(f.sellerWallet)}
                    </Link>
                  </td>
                  <td>{f.keyName ?? f.keyId}</td>
                  <td>{f.amount}</td>
                  <td>{f.rule}</td>
                  <td className="w-40">
                    <div className="h-2 w-full rounded bg-gray-200">
                      <div
                        role="meter"
                        aria-valuenow={f.score}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="h-2 rounded bg-red-500"
                        style={{ width: `${Math.min(100, Math.max(0, f.score))}%` }}
                      />
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-gray-500">
                    No flagged trades
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {q.hasNextPage && (
        <button
          type="button"
          onClick={() => {
            void q.fetchNextPage();
          }}
          disabled={q.isFetchingNextPage}
          className="mt-4 rounded border px-4 py-2 text-sm"
        >
          {q.isFetchingNextPage ? 'Loading…' : 'Load more'}
        </button>
      )}

      <TradeFlagDrawer flag={selected} onClose={() => setSelected(null)} />
    </main>
  );
}
