import api from '../lib/api'; // ADJUST: your axios instance
import type { FlagDecision, TradeFlagFilters, TradeFlagPage } from '../types/tradeFlags';

export async function fetchTradeFlags(
  filters: TradeFlagFilters,
  cursor?: string
): Promise<TradeFlagPage> {
  const { data } = await api.get<TradeFlagPage>('/admin/trade-flags', {
    params: { ...filters, cursor, status: 'pending', limit: 20 },
  });
  return data;
}

export async function reviewTradeFlag(id: string, decision: FlagDecision, note: string) {
  await api.post(`/admin/trade-flags/${id}/review`, { decision, note });
}
