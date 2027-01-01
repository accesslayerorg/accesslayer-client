import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHookWithProviders } from '@/test';
import { useKeyTradeLimits } from '@/hooks/useKeyTradeLimits';
import { queryKeys } from '@/lib/queryKeys';

const mocks = vi.hoisted(() => ({
	getKeyTradeLimits: vi.fn(),
}));

vi.mock('@/services/course.service', () => ({
	courseService: {
		getKeyTradeLimits: mocks.getKeyTradeLimits,
	},
}));

describe('useKeyTradeLimits (#1634)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('loads buy and sell limits for a creator key', async () => {
		mocks.getKeyTradeLimits.mockResolvedValue({ maxBuy: 25, maxSell: 10 });

		const { result } = renderHookWithProviders(() =>
			useKeyTradeLimits('creator-1')
		);

		expect(result.current.isLoading).toBe(true);
		expect(result.current.limits).toEqual({ maxBuy: null, maxSell: null });

		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(mocks.getKeyTradeLimits).toHaveBeenCalledWith('creator-1');
		expect(result.current.limits).toEqual({ maxBuy: 25, maxSell: 10 });
	});

	it('does not fetch when creatorId is missing', () => {
		const { result } = renderHookWithProviders(() =>
			useKeyTradeLimits(undefined)
		);

		expect(result.current.isLoading).toBe(false);
		expect(mocks.getKeyTradeLimits).not.toHaveBeenCalled();
		expect(result.current.limits).toEqual({ maxBuy: null, maxSell: null });
	});

	it('returns null limits when the creator has not configured them', async () => {
		mocks.getKeyTradeLimits.mockResolvedValue({ maxBuy: null, maxSell: null });

		const { result } = renderHookWithProviders(() =>
			useKeyTradeLimits('creator-2')
		);

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current.limits).toEqual({ maxBuy: null, maxSell: null });
	});

	it('keeps the swap panel usable by returning null limits on error', async () => {
		mocks.getKeyTradeLimits.mockRejectedValue(new Error('limits unavailable'));

		const { result } = renderHookWithProviders(() =>
			useKeyTradeLimits('creator-3')
		);

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(result.current.limits).toEqual({ maxBuy: null, maxSell: null });
	});

	it('uses the trade-limits query key', async () => {
		mocks.getKeyTradeLimits.mockResolvedValue({ maxBuy: 5, maxSell: 5 });

		const { queryClient } = renderHookWithProviders(() =>
			useKeyTradeLimits('creator-4')
		);

		await waitFor(() =>
			expect(
				queryClient.getQueryData(queryKeys.creators.tradeLimits('creator-4'))
			).toEqual({ maxBuy: 5, maxSell: 5 })
		);
	});

	it('refetches limits after invalidation', async () => {
		mocks.getKeyTradeLimits
			.mockResolvedValueOnce({ maxBuy: 5, maxSell: 5 })
			.mockResolvedValueOnce({ maxBuy: 8, maxSell: 3 });

		const { result, queryClient } = renderHookWithProviders(() =>
			useKeyTradeLimits('creator-5')
		);

		await waitFor(() =>
			expect(result.current.limits).toEqual({ maxBuy: 5, maxSell: 5 })
		);

		await act(async () => {
			await queryClient.invalidateQueries({
				queryKey: queryKeys.creators.tradeLimits('creator-5'),
			});
		});

		await waitFor(() =>
			expect(result.current.limits).toEqual({ maxBuy: 8, maxSell: 3 })
		);
	});
});
