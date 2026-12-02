import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { fetchTradeFlags, reviewTradeFlag } from '../services/tradeFlags.service';
import type { FlagDecision, TradeFlagFilters, TradeFlagPage } from '../types/tradeFlags';

const KEY = 'tradeFlags';

export function useTradeFlags(filters: TradeFlagFilters) {
  return useInfiniteQuery({
    queryKey: [KEY, filters],
    queryFn: ({ pageParam }) => fetchTradeFlags(filters, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last: TradeFlagPage) => last.nextCursor ?? undefined,
  });
}

export function useReviewTradeFlag() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; decision: FlagDecision; note: string }) =>
      reviewTradeFlag(v.id, v.decision, v.note),
    onMutate: async ({ id }) => {
      await qc.cancelQueries({ queryKey: [KEY] });
      const snapshots = qc.getQueriesData<InfiniteData<TradeFlagPage>>({ queryKey: [KEY] });
      qc.setQueriesData<InfiniteData<TradeFlagPage>>({ queryKey: [KEY] }, (old) =>
        old
          ? {
              ...old,
              pages: old.pages.map((p) => ({
                ...p,
                items: p.items.filter((i) => i.id !== id),
              })),
            }
          : old
      );
      return { snapshots };
    },
    onError: (_e, _v, ctx) => {
      ctx?.snapshots.forEach(([key, data]) => qc.setQueryData(key, data));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: [KEY] }),
  });
}
