import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useAmbassadorStats } from '@/hooks/useAmbassadorStats';
import { useKeyDiscoveryLeaderboard } from '@/hooks/useKeyDiscoveryLeaderboard';
import { useLeaderboardVolume } from '@/hooks/useLeaderboardVolume';
import { useLeaderboardRatings } from '@/hooks/useLeaderboardRatings';
import { useKeyRatings } from '@/hooks/useKeyRatings';
import { usePushSubscription } from '@/hooks/usePushSubscription';

vi.mock('@/services/analytics.service', () => ({
	analyticsService: { getKeyDiscoveryLeaderboard: vi.fn() },
}));
vi.mock('@/services/leaderboard.service', () => ({
	leaderboardService: {
		getVolumeLeaderboard: vi.fn(),
		getRatingsLeaderboard: vi.fn(),
	},
}));
vi.mock('@/services/keyRating.service', () => ({
	keyRatingService: {
		getRatingsPage: vi.fn(),
		submitRating: vi.fn(),
	},
}));

import { analyticsService } from '@/services/analytics.service';
import { leaderboardService } from '@/services/leaderboard.service';
import { keyRatingService } from '@/services/keyRating.service';

describe('issue 1598 community hooks', () => {
	let queryClient: QueryClient;

	beforeEach(() => {
		queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});
		vi.mocked(analyticsService.getKeyDiscoveryLeaderboard).mockReset();
		vi.mocked(leaderboardService.getVolumeLeaderboard).mockReset();
		vi.mocked(leaderboardService.getRatingsLeaderboard).mockReset();
		vi.mocked(keyRatingService.getRatingsPage).mockReset();
	});

	afterEach(() => {
		queryClient.clear();
	});

	const wrapper = ({ children }: { children: ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);

	it('returns ambassador stats and an empty simulated funnel', async () => {
		const { result } = renderHook(() => useAmbassadorStats('7d', 'GW', true), { wrapper });
		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(result.current.data?.summary.referredUsers).toBe(0);
	});

	it('loads discovery, volume, and ratings leaderboards and surfaces failures', async () => {
		vi.mocked(analyticsService.getKeyDiscoveryLeaderboard).mockResolvedValueOnce([
			{ keyId: 'k1' } as never,
		]);
		const discovery = renderHook(() => useKeyDiscoveryLeaderboard('volume'), { wrapper });
		await waitFor(() => expect(discovery.result.current.isSuccess).toBe(true));
		expect(discovery.result.current.data).toHaveLength(1);

		vi.mocked(leaderboardService.getVolumeLeaderboard).mockRejectedValueOnce(new Error('down'));
		const volume = renderHook(() => useLeaderboardVolume('24h'), { wrapper });
		await waitFor(() => expect(volume.result.current.isError).toBe(true));

		vi.mocked(leaderboardService.getRatingsLeaderboard).mockResolvedValueOnce([]);
		const ratings = renderHook(() => useLeaderboardRatings(), { wrapper });
		await waitFor(() => expect(ratings.result.current.isSuccess).toBe(true));
		expect(ratings.result.current.data).toEqual([]);
	});

	it('deduplicates key ratings across pages and stays idle without a key', async () => {
		vi.mocked(keyRatingService.getRatingsPage).mockResolvedValue({
			ratings: [
				{
					id: '1',
					keyId: 'k1',
					walletAddress: 'GW',
					rating: 5,
					review: null,
					createdAt: '2024-01-01',
					updatedAt: '2024-01-01',
				},
				{
					id: '2',
					keyId: 'k1',
					walletAddress: 'gw',
					rating: 4,
					review: null,
					createdAt: '2024-01-02',
					updatedAt: '2024-01-02',
				},
			],
			nextCursor: null,
			summary: {
				averageRating: 5,
				totalRatings: 1,
				distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 1 },
			},
		});

		const idle = renderHook(() => useKeyRatings(''), { wrapper });
		expect(idle.result.current.ratings ?? []).toEqual([]);

		const loaded = renderHook(() => useKeyRatings('k1'), { wrapper });
		await waitFor(() => expect(loaded.result.current.ratings.length).toBe(1));
	});

	it('reports unsupported push notifications when the APIs are missing', async () => {
		const originalNotification = globalThis.Notification;
		Object.defineProperty(globalThis, 'Notification', {
			value: undefined,
			configurable: true,
		});
		const { result } = renderHook(() => usePushSubscription());
		await waitFor(() => expect(result.current.supported).toBe(false));
		Object.defineProperty(globalThis, 'Notification', {
			value: originalNotification,
			configurable: true,
		});
	});
});
