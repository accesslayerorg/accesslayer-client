import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api.service';

const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }));

vi.mock('axios', () => {
	const isAxiosError = (err: unknown): boolean =>
		err !== null &&
		typeof err === 'object' &&
		(err as Record<string, unknown>).isAxiosError === true;

	return {
		default: {
			create: vi.fn(() => ({
				get: mockGet,
				interceptors: {
					request: { use: vi.fn() },
					response: { use: vi.fn() },
				},
			})),
			isAxiosError,
		},
		isAxiosError,
	};
});

import { globalActivityService } from '../globalActivity.service';
import { keyReserveService } from '../keyReserve.service';

const ok = <T>(data: T) => ({ data: { success: true, data, message: 'ok' } });

describe('globalActivityService', () => {
	beforeEach(() => mockGet.mockReset());

	it('requests recent activity with the default limit', async () => {
		mockGet.mockResolvedValueOnce(
			ok([
				{
					id: 'trade-1',
					walletAddress: 'GAAATEST...',
					type: 'buy',
					creatorName: 'Ada Creator',
					creatorId: 'ada',
					quantity: 3,
					timestamp: 1767225600000,
				},
			])
		);

		const trades = await globalActivityService.getRecentActivity();

		expect(mockGet).toHaveBeenCalledWith('/activity/recent', {
			params: { limit: 5 },
		});
		expect(trades).toEqual([
			expect.objectContaining({
				id: 'trade-1',
				type: 'buy',
				creatorName: 'Ada Creator',
				quantity: 3,
			}),
		]);
	});

	it('passes a custom limit and accepts an empty result', async () => {
		mockGet.mockResolvedValueOnce(ok([]));

		await expect(globalActivityService.getRecentActivity(12)).resolves.toEqual([]);
		expect(mockGet).toHaveBeenCalledWith('/activity/recent', {
			params: { limit: 12 },
		});
	});

	it('wraps network and server failures as ApiError', async () => {
		mockGet.mockRejectedValueOnce({
			isAxiosError: true,
			response: {
				status: 503,
				data: { success: false, message: 'Activity unavailable' },
			},
			message: 'Request failed',
		});

		const error = await globalActivityService.getRecentActivity().catch(cause => cause);

		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({ name: 'ApiError', status: 503 });
	});
});

describe('keyReserveService', () => {
	beforeEach(() => mockGet.mockReset());

	it('returns realistic reserve data from the key reserve endpoint', async () => {
		mockGet.mockResolvedValueOnce(
			ok({ reserveStroops: 250_000_000, marketCapStroops: 5_000_000_000 })
		);

		await expect(keyReserveService.getKeyReserve('key-ada')).resolves.toEqual({
			reserveStroops: 250_000_000,
			marketCapStroops: 5_000_000_000,
		});
		expect(mockGet).toHaveBeenCalledWith('/keys/key-ada/reserve');
	});

	it('supports a key with no known market cap', async () => {
		mockGet.mockResolvedValueOnce(
			ok({ reserveStroops: 10_000_000, marketCapStroops: null })
		);

		await expect(keyReserveService.getKeyReserve('key-new')).resolves.toEqual({
			reserveStroops: 10_000_000,
			marketCapStroops: null,
		});
	});

	it('asserts key reserve failures are wrapped', async () => {
		mockGet.mockRejectedValueOnce({
			isAxiosError: true,
			response: {
				status: 500,
				data: { success: false, message: 'Reserve service failed' },
			},
			message: 'Request failed',
		});

		await expect(keyReserveService.getKeyReserve('key-ada')).rejects.toBeInstanceOf(
			ApiError
		);
	});
});
