import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHookWithProviders } from '@/test';
import { useReviewTradeFlag, useTradeFlags } from '@/hooks/useTradeFlags';
import type { TradeFlag, TradeFlagPage } from '@/types/tradeFlags';

const mocks = vi.hoisted(() => ({
	fetchTradeFlags: vi.fn(),
	reviewTradeFlag: vi.fn(),
}));

vi.mock('@/services/tradeFlags.service', () => ({
	fetchTradeFlags: mocks.fetchTradeFlags,
	reviewTradeFlag: mocks.reviewTradeFlag,
}));

function makeFlag(id: string, overrides: Partial<TradeFlag> = {}): TradeFlag {
	return {
		id,
		rule: 'wash-trade',
		score: 82,
		status: 'pending',
		buyerWallet: 'GBUYER',
		sellerWallet: 'GSELLER',
		keyId: 'key-1',
		keyName: 'Studio Key',
		amount: 12,
		createdAt: '2026-12-01T00:00:00.000Z',
		relatedTrades: [],
		...overrides,
	};
}

describe('useTradeFlags (#1634)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('loads the first page of flags for the given filters', async () => {
		const page: TradeFlagPage = {
			items: [makeFlag('flag-1'), makeFlag('flag-2')],
			nextCursor: 'cursor-2',
		};
		mocks.fetchTradeFlags.mockResolvedValue(page);

		const filters = { rule: 'wash-trade', minScore: 50 };
		const { result } = renderHookWithProviders(() => useTradeFlags(filters));

		expect(result.current.isLoading).toBe(true);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(mocks.fetchTradeFlags).toHaveBeenCalledWith(filters, undefined);
		expect(result.current.data?.pages[0].items).toHaveLength(2);
		expect(result.current.hasNextPage).toBe(true);
	});

	it('returns an empty page without treating it as an error', async () => {
		mocks.fetchTradeFlags.mockResolvedValue({ items: [], nextCursor: null });

		const { result } = renderHookWithProviders(() => useTradeFlags({}));

		await waitFor(() => expect(result.current.isSuccess).toBe(true));
		expect(result.current.data?.pages[0].items).toEqual([]);
		expect(result.current.hasNextPage).toBe(false);
	});

	it('surfaces a fetch failure', async () => {
		mocks.fetchTradeFlags.mockRejectedValue(new Error('flags unavailable'));

		const { result } = renderHookWithProviders(() => useTradeFlags({}));

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect(result.current.error).toEqual(new Error('flags unavailable'));
	});

	it('includes filters in the query key', async () => {
		mocks.fetchTradeFlags.mockResolvedValue({ items: [], nextCursor: null });
		const filters = { minScore: 70, from: '2026-01-01' };

		const { queryClient } = renderHookWithProviders(() =>
			useTradeFlags(filters)
		);

		await waitFor(() =>
			expect(queryClient.getQueryData(['tradeFlags', filters])).toBeTruthy()
		);
	});

	it('fetches the next page with the returned cursor', async () => {
		mocks.fetchTradeFlags
			.mockResolvedValueOnce({
				items: [makeFlag('flag-1')],
				nextCursor: 'cursor-2',
			})
			.mockResolvedValueOnce({
				items: [makeFlag('flag-2')],
				nextCursor: null,
			});

		const { result } = renderHookWithProviders(() => useTradeFlags({}));
		await waitFor(() => expect(result.current.hasNextPage).toBe(true));

		await act(async () => {
			await result.current.fetchNextPage();
		});

		await waitFor(() => expect(result.current.data?.pages).toHaveLength(2));
		expect(mocks.fetchTradeFlags).toHaveBeenLastCalledWith({}, 'cursor-2');
		expect(result.current.hasNextPage).toBe(false);
	});

	it('refetches when the tradeFlags query is invalidated', async () => {
		mocks.fetchTradeFlags
			.mockResolvedValueOnce({
				items: [makeFlag('flag-1')],
				nextCursor: null,
			})
			.mockResolvedValueOnce({
				items: [makeFlag('flag-1'), makeFlag('flag-3')],
				nextCursor: null,
			});

		const { result, queryClient } = renderHookWithProviders(() =>
			useTradeFlags({})
		);
		await waitFor(() =>
			expect(result.current.data?.pages[0].items).toHaveLength(1)
		);

		await act(async () => {
			await queryClient.invalidateQueries({ queryKey: ['tradeFlags'] });
		});

		await waitFor(() =>
			expect(result.current.data?.pages[0].items).toHaveLength(2)
		);
	});
});

describe('useReviewTradeFlag (#1634)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('optimistically removes a reviewed flag from the cached pages', async () => {
		mocks.fetchTradeFlags
			.mockResolvedValueOnce({
				items: [makeFlag('flag-1'), makeFlag('flag-2')],
				nextCursor: null,
			})
			.mockResolvedValue({
				items: [makeFlag('flag-2')],
				nextCursor: null,
			});
		mocks.reviewTradeFlag.mockResolvedValue(undefined);

		const { result, queryClient } = renderHookWithProviders(() => ({
			flags: useTradeFlags({}),
			review: useReviewTradeFlag(),
		}));

		await waitFor(() => expect(result.current.flags.isSuccess).toBe(true));

		await act(async () => {
			await result.current.review.mutateAsync({
				id: 'flag-1',
				decision: 'confirm',
				note: 'confirmed wash trade',
			});
		});

		expect(mocks.reviewTradeFlag).toHaveBeenCalledWith(
			'flag-1',
			'confirm',
			'confirmed wash trade'
		);

		await waitFor(() => {
			const cached = queryClient.getQueryData<{
				pages: TradeFlagPage[];
			}>(['tradeFlags', {}]);
			expect(cached?.pages[0].items.map(item => item.id)).toEqual(['flag-2']);
		});
	});

	it('rolls the cache back when the review request fails', async () => {
		mocks.fetchTradeFlags.mockResolvedValue({
			items: [makeFlag('flag-1'), makeFlag('flag-2')],
			nextCursor: null,
		});
		mocks.reviewTradeFlag.mockRejectedValue(new Error('review failed'));

		const { result, queryClient } = renderHookWithProviders(() => ({
			flags: useTradeFlags({}),
			review: useReviewTradeFlag(),
		}));

		await waitFor(() => expect(result.current.flags.isSuccess).toBe(true));

		await expect(
			result.current.review.mutateAsync({
				id: 'flag-1',
				decision: 'dismiss',
				note: 'false positive',
			})
		).rejects.toThrow('review failed');

		await waitFor(() => {
			const cached = queryClient.getQueryData<{
				pages: TradeFlagPage[];
			}>(['tradeFlags', {}]);
			expect(cached?.pages[0].items.map(item => item.id)).toEqual([
				'flag-1',
				'flag-2',
			]);
		});
	});
});
