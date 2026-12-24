import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError } from 'axios';
import { apiClient, ApiError } from '@/services/api.service';
import {
	fetchKeyFeeSplit,
	keyFeeSplitService,
} from '@/services/keyFeeSplit.service';

describe('keyFeeSplitService (#1671)', () => {
	let getSpy: ReturnType<typeof vi.spyOn>;

	beforeEach(() => {
		getSpy = vi.spyOn(apiClient, 'get');
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('fetches GET /keys/:id/fee-split and normalizes the response', async () => {
		getSpy.mockResolvedValueOnce({
			data: {
				success: true,
				data: {
					treasury_bps: 4000,
					creator_bps: 3000,
					lp_pool_bps: 3000,
				},
			},
		});

		const result = await fetchKeyFeeSplit('key-1');

		expect(getSpy).toHaveBeenCalledWith('/keys/key-1/fee-split', undefined);
		expect(result).toEqual({
			treasuryBps: 4000,
			creatorBps: 3000,
			lpPoolBps: 3000,
		});
	});

	it('encodes the key id and forwards the abort signal', async () => {
		getSpy.mockResolvedValueOnce({
			data: { treasuryBps: 5000, creatorBps: 2500, lpPoolBps: 2500 },
		});
		const controller = new AbortController();

		const result = await keyFeeSplitService.getKeyFeeSplit('key/special', {
			signal: controller.signal,
		});

		expect(getSpy).toHaveBeenCalledWith('/keys/key%2Fspecial/fee-split', {
			signal: controller.signal,
		});
		expect(result?.treasuryBps).toBe(5000);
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
				config: {} as never,
				data: {},
			}
		);
		getSpy.mockRejectedValueOnce(error);

		await expect(fetchKeyFeeSplit('missing-key')).resolves.toBeNull();
	});

	it('throws an ApiError when the request fails', async () => {
		getSpy.mockRejectedValueOnce(new Error('network down'));

		await expect(fetchKeyFeeSplit('key-1')).rejects.toBeInstanceOf(ApiError);
	});
});
