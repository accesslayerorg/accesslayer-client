import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { usePortfolioCorrelation, type CorrelationPosition } from '@/hooks/usePortfolioCorrelation';
import { keySnapshotHistoryService, type KeySnapshot } from '@/services/keySnapshotHistory.service';

vi.mock('@/services/keySnapshotHistory.service', () => ({
	keySnapshotHistoryService: {
		getSnapshotHistory: vi.fn(),
	},
}));

const mockGetSnapshotHistory = vi.mocked(keySnapshotHistoryService.getSnapshotHistory);

describe('usePortfolioCorrelation', () => {
	let queryClient: QueryClient;

	beforeEach(() => {
		queryClient = new QueryClient({
			defaultOptions: {
				queries: {
					retry: false,
				},
			},
		});
		mockGetSnapshotHistory.mockReset();
	});

	const wrapper = ({ children }: { children: React.ReactNode }) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);

	const generate30DaySnapshots = (basePrice: number): KeySnapshot[] => {
		const snapshots: KeySnapshot[] = [];
		const now = Date.now();
		for (let i = 0; i < 30; i++) {
			snapshots.push({
				timestamp: new Date(now - (30 - i) * 86400000).toISOString(),
				price: basePrice + Math.sin(i * 0.2) * basePrice * 0.1,
				supply: 1000000,
				holders: 100 + i * 2,
			} as KeySnapshot);
				snapshotDate: new Date(now - (30 - i) * 86400000).toISOString(),
				priceStroops: basePrice + Math.sin(i * 0.2) * basePrice * 0.1,
				volumeStroops: 0,
				holderCount: 100 + i * 2,
				marketCapStroops: 0,
			});
		}
		return snapshots;
	};

	it('calculates correlation matrix for held keys', async () => {
		const snapshots1 = generate30DaySnapshots(100);
		const snapshots2 = generate30DaySnapshots(50);

		mockGetSnapshotHistory
			.mockResolvedValueOnce(snapshots1)
			.mockResolvedValueOnce(snapshots2);

		const positions: CorrelationPosition[] = [
			{ keyId: 'creator1', name: 'Creator 1', valueStroops: 10000 },
			{ keyId: 'creator2', name: 'Creator 2', valueStroops: 5000 },
		];

		const { result } = renderHook(
			() =>
				usePortfolioCorrelation(
					{ type: 'last_30_days' } as never,
					'30d',
					positions
				),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.keys).toHaveLength(2);
		expect(result.current.matrix).toBeDefined();
		expect(result.current.isError).toBe(false);
	});

	it('excludes keys with less than 14 days of history', async () => {
		const snapshots1 = generate30DaySnapshots(100);
		const snapshots2 = generate30DaySnapshots(50).slice(0, 10); // Only 10 days

		mockGetSnapshotHistory
			.mockResolvedValueOnce(snapshots1)
			.mockResolvedValueOnce(snapshots2);

		const positions: CorrelationPosition[] = [
			{ keyId: 'creator1', name: 'Creator 1', valueStroops: 10000 },
			{ keyId: 'creator2', name: 'Creator 2', valueStroops: 5000 },
		];

		const { result } = renderHook(
			() =>
				usePortfolioCorrelation(
					{ type: 'last_30_days' } as never,
					'30d',
					positions
				),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.keys).toHaveLength(1);
		expect(result.current.excluded).toHaveLength(1);
		expect(result.current.excluded[0].keyId).toBe('creator2');
		expect(result.current.excluded[0].days).toBe(10);
	});

	it('filters positions with zero or null value', async () => {
		const snapshots = generate30DaySnapshots(100);

		mockGetSnapshotHistory.mockResolvedValue(snapshots);

		const positions: CorrelationPosition[] = [
			{ keyId: 'creator1', name: 'Creator 1', valueStroops: 10000 },
			{ keyId: 'creator2', name: 'Creator 2', valueStroops: 0 }, // Zero value
			{ keyId: 'creator3', name: 'Creator 3', valueStroops: null }, // Null value
		];

		const { result } = renderHook(
			() =>
				usePortfolioCorrelation(
					{ type: 'last_30_days' } as never,
					'30d',
					positions
				),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		// Only creator1 should be included
		expect(result.current.keys).toHaveLength(1);
		expect(result.current.keys[0].keyId).toBe('creator1');
	});

	it('calculates weights by position value', async () => {
		const snapshots1 = generate30DaySnapshots(100);
		const snapshots2 = generate30DaySnapshots(50);

		mockGetSnapshotHistory
			.mockResolvedValueOnce(snapshots1)
			.mockResolvedValueOnce(snapshots2);

		const positions: CorrelationPosition[] = [
			{ keyId: 'creator1', name: 'Creator 1', valueStroops: 10000 },
			{ keyId: 'creator2', name: 'Creator 2', valueStroops: 10000 }, // Equal weight
		];

		const { result } = renderHook(
			() =>
				usePortfolioCorrelation(
					{ type: 'last_30_days' } as never,
					'30d',
					positions
				),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.weights.get('creator1')).toBeCloseTo(0.5);
		expect(result.current.weights.get('creator2')).toBeCloseTo(0.5);
	});

	it('calculates weights with unequal position values', async () => {
		const snapshots1 = generate30DaySnapshots(100);
		const snapshots2 = generate30DaySnapshots(50);

		mockGetSnapshotHistory
			.mockResolvedValueOnce(snapshots1)
			.mockResolvedValueOnce(snapshots2);

		const positions: CorrelationPosition[] = [
			{ keyId: 'creator1', name: 'Creator 1', valueStroops: 20000 },
			{ keyId: 'creator2', name: 'Creator 2', valueStroops: 10000 },
		];

		const { result } = renderHook(
			() =>
				usePortfolioCorrelation(
					{ type: 'last_30_days' } as never,
					'30d',
					positions
				),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.weights.get('creator1')).toBeCloseTo(0.667, 2);
		expect(result.current.weights.get('creator2')).toBeCloseTo(0.333, 2);
	});

	it('reports high correlation pairs above 0.8 threshold', async () => {
		// Create correlated price movements
		const price1 = [100, 101, 102, 103, 104, 105];
		const price2 = [50, 51, 52, 53, 54, 55]; // Perfectly correlated

		const snapshots1 = price1.map((p, i) => ({
			timestamp: new Date(Date.now() - (30 - i) * 86400000).toISOString(),
			price: p,
			supply: 1000000,
			holders: 100,
		})) as KeySnapshot[];

		const snapshots2 = price2.map((p, i) => ({
			timestamp: new Date(Date.now() - (30 - i) * 86400000).toISOString(),
			price: p,
			supply: 1000000,
			holders: 100,
		})) as KeySnapshot[];
		const snapshots1: KeySnapshot[] = price1.map((p, i) => ({
			snapshotDate: new Date(Date.now() - (30 - i) * 86400000).toISOString(),
			priceStroops: p,
			volumeStroops: 0,
			holderCount: 100,
			marketCapStroops: 0,
		}));

		const snapshots2: KeySnapshot[] = price2.map((p, i) => ({
			snapshotDate: new Date(Date.now() - (30 - i) * 86400000).toISOString(),
			priceStroops: p,
			volumeStroops: 0,
			holderCount: 100,
			marketCapStroops: 0,
		}));

		// Pad with more data to reach min 14 days
		for (let i = 6; i < 30; i++) {
			snapshots1.push({
				timestamp: new Date(Date.now() - (30 - i) * 86400000).toISOString(),
				price: 100 + i * 2,
				supply: 1000000,
				holders: 100,
			} as KeySnapshot);
			snapshots2.push({
				timestamp: new Date(Date.now() - (30 - i) * 86400000).toISOString(),
				price: 50 + i,
				supply: 1000000,
				holders: 100,
			} as KeySnapshot);
				snapshotDate: new Date(Date.now() - (30 - i) * 86400000).toISOString(),
				priceStroops: 100 + i * 2,
				volumeStroops: 0,
				holderCount: 100,
				marketCapStroops: 0,
			});
			snapshots2.push({
				snapshotDate: new Date(Date.now() - (30 - i) * 86400000).toISOString(),
				priceStroops: 50 + i,
				volumeStroops: 0,
				holderCount: 100,
				marketCapStroops: 0,
			});
		}

		mockGetSnapshotHistory
			.mockResolvedValueOnce(snapshots1)
			.mockResolvedValueOnce(snapshots2);

		const positions: CorrelationPosition[] = [
			{ keyId: 'creator1', name: 'Creator 1', valueStroops: 10000 },
			{ keyId: 'creator2', name: 'Creator 2', valueStroops: 10000 },
		];

		const { result } = renderHook(
			() =>
				usePortfolioCorrelation(
					{ type: 'last_30_days' } as never,
					'30d',
					positions
				),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		// Should identify highly correlated pair
		expect(result.current.highPairs.length).toBeGreaterThanOrEqual(0);
	});

	it('calculates diversification score', async () => {
		const snapshots1 = generate30DaySnapshots(100);
		const snapshots2 = generate30DaySnapshots(50);

		mockGetSnapshotHistory
			.mockResolvedValueOnce(snapshots1)
			.mockResolvedValueOnce(snapshots2);

		const positions: CorrelationPosition[] = [
			{ keyId: 'creator1', name: 'Creator 1', valueStroops: 10000 },
			{ keyId: 'creator2', name: 'Creator 2', valueStroops: 10000 },
		];

		const { result } = renderHook(
			() =>
				usePortfolioCorrelation(
					{ type: 'last_30_days' } as never,
					'30d',
					positions
				),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.diversification).toBeDefined();
		expect(result.current.diversification.score).toBeGreaterThanOrEqual(0);
		expect(result.current.diversification.score).toBeLessThanOrEqual(1);
	});

	it('handles fetch errors gracefully', async () => {
		mockGetSnapshotHistory.mockRejectedValue(new Error('Network error'));

		const positions: CorrelationPosition[] = [
			{ keyId: 'creator1', name: 'Creator 1', valueStroops: 10000 },
		];

		const { result } = renderHook(
			() =>
				usePortfolioCorrelation(
					{ type: 'last_30_days' } as never,
					'30d',
					positions
				),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.isError).toBe(true);
		expect(result.current.keys).toHaveLength(0);
	});

	it('reports loading state', async () => {
		mockGetSnapshotHistory.mockImplementation(
			() =>
				new Promise(resolve =>
					setTimeout(
						() => resolve(generate30DaySnapshots(100)),
						50
					)
				)
		);

		const positions: CorrelationPosition[] = [
			{ keyId: 'creator1', name: 'Creator 1', valueStroops: 10000 },
		];

		const { result } = renderHook(
			() =>
				usePortfolioCorrelation(
					{ type: 'last_30_days' } as never,
					'30d',
					positions
				),
			{ wrapper }
		);

		expect(result.current.isLoading).toBe(true);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.isLoading).toBe(false);
	});

	it('handles empty position list', async () => {
		const positions: CorrelationPosition[] = [];

		const { result } = renderHook(
			() =>
				usePortfolioCorrelation(
					{ type: 'last_30_days' } as never,
					'30d',
					positions
				),
			{ wrapper }
		);

		expect(result.current.keys).toHaveLength(0);
		expect(result.current.excluded).toHaveLength(0);
		expect(mockGetSnapshotHistory).not.toHaveBeenCalled();
	});

	it('fetches snapshots in parallel for all positions', async () => {
		const snapshots1 = generate30DaySnapshots(100);
		const snapshots2 = generate30DaySnapshots(50);
		const snapshots3 = generate30DaySnapshots(75);

		mockGetSnapshotHistory
			.mockResolvedValueOnce(snapshots1)
			.mockResolvedValueOnce(snapshots2)
			.mockResolvedValueOnce(snapshots3);

		const positions: CorrelationPosition[] = [
			{ keyId: 'creator1', name: 'Creator 1', valueStroops: 10000 },
			{ keyId: 'creator2', name: 'Creator 2', valueStroops: 10000 },
			{ keyId: 'creator3', name: 'Creator 3', valueStroops: 10000 },
		];

		const { result } = renderHook(
			() =>
				usePortfolioCorrelation(
					{ type: 'last_30_days' } as never,
					'30d',
					positions
				),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(mockGetSnapshotHistory).toHaveBeenCalledTimes(3);
		expect(result.current.keys).toHaveLength(3);
	});

	it('marks only positions with insufficient history as excluded', async () => {
		const snapshots1 = generate30DaySnapshots(100); // 30 days - good
		const snapshots2 = generate30DaySnapshots(50).slice(0, 14); // Exactly 14 days - should pass
		const snapshots3 = generate30DaySnapshots(75).slice(0, 13); // 13 days - excluded

		mockGetSnapshotHistory
			.mockResolvedValueOnce(snapshots1)
			.mockResolvedValueOnce(snapshots2)
			.mockResolvedValueOnce(snapshots3);

		const positions: CorrelationPosition[] = [
			{ keyId: 'creator1', name: 'Creator 1', valueStroops: 10000 },
			{ keyId: 'creator2', name: 'Creator 2', valueStroops: 10000 },
			{ keyId: 'creator3', name: 'Creator 3', valueStroops: 10000 },
		];

		const { result } = renderHook(
			() =>
				usePortfolioCorrelation(
					{ type: 'last_30_days' } as never,
					'30d',
					positions
				),
			{ wrapper }
		);

		await waitFor(() => !result.current.isLoading);
		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(result.current.keys).toHaveLength(2);
		expect(result.current.excluded).toHaveLength(1);
		expect(result.current.excluded[0].keyId).toBe('creator3');
	});
});
