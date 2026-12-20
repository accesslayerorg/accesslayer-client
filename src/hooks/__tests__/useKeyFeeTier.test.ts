import { beforeEach, describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/react';
import { renderHookWithProviders } from '@/test';
import {
	invalidateKeyFeeTier,
	useKeyFeeTier,
} from '@/hooks/useKeyFeeTier';
import { fetchKeyFeeTier } from '@/services/keyFeeTier.service';
import { ApiError } from '@/services/api.service';

vi.mock('@/services/keyFeeTier.service', () => ({
	fetchKeyFeeTier: vi.fn(),
}));

const mockFetchKeyFeeTier = vi.mocked(fetchKeyFeeTier);

describe('useKeyFeeTier', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('fetches fee tier data for the given key and wallet', async () => {
		mockFetchKeyFeeTier.mockResolvedValueOnce({
			feeBps: 250,
			currentTierThreshold: 1000,
			nextTierThreshold: 5000,
			volume24h: 2500,
			userVolume24h: 400,
			volumeGapToNextTier: 2500,
			isMaxTier: false,
		});

		const { result } = renderHookWithProviders(() =>
			useKeyFeeTier('creator-1', 'GWALLET1')
		);

		await waitFor(() => expect(result.current.isSuccess).toBe(true));

		expect(mockFetchKeyFeeTier).toHaveBeenCalledWith('creator-1', 'GWALLET1');
		expect(result.current.data?.feeBps).toBe(250);
	});

	it('does not query when keyId is empty', () => {
		const { result } = renderHookWithProviders(() => useKeyFeeTier(''));
		expect(result.current.fetchStatus).toBe('idle');
		expect(mockFetchKeyFeeTier).not.toHaveBeenCalled();
	});

	it('refetches fee tier when invalidated after a trade', async () => {
		mockFetchKeyFeeTier
			.mockResolvedValueOnce({
				feeBps: 250,
				currentTierThreshold: 0,
				nextTierThreshold: 1000,
				volume24h: 500,
				userVolume24h: 100,
				volumeGapToNextTier: 500,
				isMaxTier: false,
			})
			.mockResolvedValueOnce({
				feeBps: 150,
				currentTierThreshold: 1000,
				nextTierThreshold: 5000,
				volume24h: 1200,
				userVolume24h: 800,
				volumeGapToNextTier: 3800,
				isMaxTier: false,
			});

		const { result, queryClient } = renderHookWithProviders(() =>
			useKeyFeeTier('creator-1', 'GWALLET1')
		);

		await waitFor(() => expect(result.current.data?.feeBps).toBe(250));

		invalidateKeyFeeTier(queryClient, 'creator-1');

		await waitFor(() => expect(result.current.data?.feeBps).toBe(150));
		expect(result.current.data?.userVolume24h).toBe(800);
	});

	it('surfaces ApiError when the request fails', async () => {
		mockFetchKeyFeeTier.mockRejectedValueOnce(new ApiError('Server down', 500));

		const { result } = renderHookWithProviders(() =>
			useKeyFeeTier('creator-1')
		);

		await waitFor(() => expect(result.current.isError).toBe(true));
		expect((result.current.error as ApiError).status).toBe(500);
	});
});
