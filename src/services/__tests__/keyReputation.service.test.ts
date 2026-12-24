import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }));

vi.mock('axios', () => ({
	default: {
		create: vi.fn(() => ({
			get: mockGet,
			interceptors: {
				request: { use: vi.fn() },
				response: { use: vi.fn() },
			},
		})),
		isAxiosError: (err: unknown): boolean =>
			err !== null &&
			typeof err === 'object' &&
			(err as Record<string, unknown>).isAxiosError === true,
	},
}));

import { ApiError } from '../api.service';
import {
	keyReputationService,
	type KeyReputation,
} from '../keyReputation.service';

function ok<T>(data: T) {
	return { data: { success: true, data, message: 'ok' } };
}

function axiosError(status: number, message: string) {
	return {
		isAxiosError: true,
		response: { status, data: { success: false, message } },
		config: {},
		message,
	};
}

const REPUTATION: KeyReputation = {
	score: 842,
	tradeVolumeScore: 910,
	holderRetentionScore: 780,
	priceStabilityScore: 850,
	ratingScore: 828,
	updatedAt: '2026-12-22T00:00:00.000Z',
};

beforeEach(() => {
	mockGet.mockReset();
});

describe('keyReputationService.getKeyReputation', () => {
	it('fetches the composite score and metric breakdown', async () => {
		mockGet.mockResolvedValueOnce(ok(REPUTATION));

		await expect(
			keyReputationService.getKeyReputation('key-1')
		).resolves.toEqual(REPUTATION);
		expect(mockGet).toHaveBeenCalledWith('/keys/key-1/reputation');
	});

	it('returns null data when no score has been computed yet', async () => {
		mockGet.mockResolvedValueOnce(ok(null));

		await expect(
			keyReputationService.getKeyReputation('key-1')
		).resolves.toBeNull();
	});

	it('throws ApiError when the reputation endpoint fails', async () => {
		mockGet.mockRejectedValueOnce(axiosError(503, 'Reputation service down'));

		await expect(
			keyReputationService.getKeyReputation('key-1')
		).rejects.toMatchObject({
			name: 'ApiError',
			status: 503,
			message: 'Reputation service down',
		});
	});

	it('maps network failures to status 0', async () => {
		mockGet.mockRejectedValueOnce({
			isAxiosError: true,
			request: {},
			response: undefined,
			config: {},
			message: 'Network Error',
		});

		const error = await keyReputationService
			.getKeyReputation('key-1')
			.catch((err: unknown) => err);

		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({
			status: 0,
			message: 'Network error - check your connection',
		});
	});
});
