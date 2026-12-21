import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { courseService } from '@/services/course.service';
import { leaderboardService } from '@/services/leaderboard.service';
import { queryKeys } from '@/lib/queryKeys';
import { useConnectedWallet, useWatchlist } from '@/hooks/useWatchlist';
import { useTickerSettings } from '@/hooks/useTickerSettings';
import {
	mergeTickerItems,
	type TickerItem,
	type TickerKeyInput,
	type TickerSource,
} from '@/utils/ticker.utils';

/** The ticker refreshes every 15 seconds (#1483). */
export const TICKER_REFRESH_INTERVAL_MS = 15_000;
/** Number of trending keys merged into the ticker. */
export const TICKER_TRENDING_LIMIT = 10;

export interface UseTickerDataResult {
	items: TickerItem[];
	source: TickerSource;
	isLoading: boolean;
	/** True when the latest refresh failed and the items are last-known values. */
	isStale: boolean;
	/** Timestamp of the last successful refresh, or null. */
	lastUpdatedAt: number | null;
}

/**
 * Combines the user's watchlist with the top trending keys and keeps their
 * prices fresh (#1483). On a failed refresh React Query keeps the previous
 * data, so the ticker keeps showing the last values and marks them stale.
 */
export function useTickerData(): UseTickerDataResult {
	const source = useTickerSettings(state => state.source);
	const hidden = useTickerSettings(state => state.hidden);
	const walletKey = useConnectedWallet(state => state.walletKey);
	const watchlist = useWatchlist(state => state.getWatchlist(walletKey));

	const wantsTrending = source === 'trending' || source === 'both';
	const wantsWatchlist =
		(source === 'watchlist' || source === 'both') && watchlist.length > 0;

	const pricesQuery = useQuery({
		queryKey: [...queryKeys.creators.prices(), 'ticker'] as const,
		queryFn: () => courseService.getCourses(),
		enabled: !hidden && wantsWatchlist,
		refetchInterval: TICKER_REFRESH_INTERVAL_MS,
		refetchIntervalInBackground: false,
		staleTime: TICKER_REFRESH_INTERVAL_MS - 1_000,
		retry: 1,
	});

	const trendingQuery = useQuery({
		queryKey: [...queryKeys.leaderboard.volume('24h'), 'ticker'] as const,
		queryFn: () => leaderboardService.getVolumeLeaderboard('24h'),
		enabled: !hidden && wantsTrending,
		refetchInterval: TICKER_REFRESH_INTERVAL_MS,
		refetchIntervalInBackground: false,
		staleTime: TICKER_REFRESH_INTERVAL_MS - 1_000,
		retry: 1,
	});

	const items = useMemo(() => {
		const latestPrices = new Map<string, TickerKeyInput>();
		for (const course of pricesQuery.data ?? []) {
			latestPrices.set(course.id, course);
		}
		for (const entry of trendingQuery.data ?? []) {
			if (!latestPrices.has(entry.id)) latestPrices.set(entry.id, entry);
		}
		return mergeTickerItems({
			watchlist,
			trending: trendingQuery.data ?? [],
			latestPrices,
			source,
			trendingLimit: TICKER_TRENDING_LIMIT,
		});
	}, [pricesQuery.data, trendingQuery.data, watchlist, source]);

	const activeQueries = [
		wantsWatchlist ? pricesQuery : null,
		wantsTrending ? trendingQuery : null,
	].filter(query => query !== null);

	const isStale = activeQueries.some(
		query => query.isError || query.isRefetchError
	);
	const updatedAts = activeQueries
		.map(query => query.dataUpdatedAt)
		.filter(updatedAt => updatedAt > 0);

	return {
		items,
		source,
		isLoading: activeQueries.some(query => query.isLoading),
		isStale,
		lastUpdatedAt: updatedAts.length > 0 ? Math.max(...updatedAts) : null,
	};
}
