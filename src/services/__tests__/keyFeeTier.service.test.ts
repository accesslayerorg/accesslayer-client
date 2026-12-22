import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import { apiClient, ApiError } from '@/services/api.service';
import { fetchKeyFeeTier, keyFeeTierService } from '@/services/keyFeeTier.service';

describe('keyFeeTierService', () => {
	let getSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		getSpy = vi.spyOn(apiClient, 'get');
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('fetches GET /keys/:id/fee-tier and normalizes the response', async () => {
		getSpy.mockResolvedValueOnce({
			data: {
				success: true,
				data: {
					fee_bps: 250,
					tier_name: 'Bronze',
					current_tier_threshold: 0,
					next_tier_threshold: 1000,
					volume_24h: 400,
					user_volume_24h: 150,
				},
			},
		});

		const result = await fetchKeyFeeTier('key-1', 'GWALLET123');

		expect(getSpy).toHaveBeenCalledWith('/keys/key-1/fee-tier', {
			params: { wallet: 'GWALLET123' },
		});
		expect(result).toEqual({
			feeBps: 250,
			tierName: 'Bronze',
			currentTierThreshold: 0,
			nextTierThreshold: 1000,
			volume24h: 400,
			userVolume24h: 150,
			volumeGapToNextTier: 600,
			isMaxTier: false,
		});
	});

	it('omits wallet query param when wallet address is not provided', async () => {
		getSpy.mockResolvedValueOnce({
			data: {
				success: true,
				data: {
					fee_bps: 100,
					current_tier_threshold: 5000,
					next_tier_threshold: null,
					volume_24h: 7200,
				},
			},
		});

		const result = await keyFeeTierService.getKeyFeeTier('key/special');

		expect(getSpy).toHaveBeenCalledWith(
			'/keys/key%2Fspecial/fee-tier',
			undefined
		);
		expect(result?.isMaxTier).toBe(true);
	});

	it('returns null on 404 responses', async () => {
		const error = new AxiosError(
			'Not Found',
			'ERR_BAD_REQUEST',
			undefined,
			undefined,
			{
				status: 404,
				statusText: 'Not Found',
				headers: {},
				config: { headers: new AxiosHeaders() },
				data: { success: false, message: 'Fee tier not found' },
			}
		);
		getSpy.mockRejectedValueOnce(error);

		const result = await fetchKeyFeeTier('key-missing');
		expect(result).toBeNull();
	});

	it('throws ApiError on server failures', async () => {
		const error = new AxiosError(
			'Server Error',
			'ERR_BAD_RESPONSE',
			undefined,
			undefined,
			{
				status: 500,
				statusText: 'Internal Server Error',
				headers: {},
				config: { headers: new AxiosHeaders() },
				data: { success: false, message: 'Internal error' },
			}
		);
		getSpy.mockRejectedValueOnce(error);

		await expect(fetchKeyFeeTier('key-1')).rejects.toBeInstanceOf(ApiError);
	});
});
