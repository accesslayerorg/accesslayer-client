import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockGet, mockPost } = vi.hoisted(() => ({
	mockGet: vi.fn(),
	mockPost: vi.fn(),
}));

vi.mock('axios', () => ({
	default: {
		create: vi.fn(() => ({
			get: mockGet,
			post: mockPost,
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

import { holderReputationService } from '../holderReputation.service';
import { ApiError } from '../api.service';

function ok<T>(data: T) {
	return { data: { success: true, data, message: 'ok' } };
}

describe('holderReputationService', () => {
	beforeEach(() => {
		mockGet.mockReset();
		mockPost.mockReset();
	});

	it('fetches and normalizes holder reputation score, history, and recent ratings', async () => {
		mockGet.mockResolvedValueOnce(
			ok({
				keyId: 'key-42',
				weightedScore: 84.5,
				totalRatings: 2,
				history: [
					{ score: 70, timestamp: '2026-12-01T10:00:00Z' },
					{ score: 84.5, timestamp: '2026-12-02T10:00:00Z' },
				],
				recentRatings: [
					{
						id: 'r-1',
						walletAddress: 'GOLDERWALLET1111111111',
						score: 70,
						weight: 10,
						createdAt: '2026-12-01T10:00:00Z',
					},
					{
						id: 'r-2',
						walletAddress: 'GNEWERWALLET2222222222',
						score: 92,
						weight: 20,
						comment: 'Delivers consistently',
						createdAt: '2026-12-02T10:00:00Z',
					},
				],
			})
		);

		const result = await holderReputationService.getHolderReputation('key-42');

		expect(mockGet).toHaveBeenCalledWith('/keys/key-42/holder-reputation');
		expect(result.weightedScore).toBe(84.5);
		expect(result.totalRatings).toBe(2);
		expect(result.history).toHaveLength(2);
		// Recent ratings sorted newest first
		expect(result.recentRatings[0]?.id).toBe('r-2');
		expect(result.recentRatings[0]?.weight).toBe(20);
		expect(result.recentRatings[1]?.id).toBe('r-1');
	});

	it('computes weighted score and history when API returns only ratings array', async () => {
		mockGet.mockResolvedValueOnce(
			ok({
				ratings: [
					{
						id: 'r-1',
						wallet: 'GWALLET1',
						score: 60,
						weight: 1,
						created_at: '2026-12-01T00:00:00Z',
					},
					{
						id: 'r-2',
						wallet: 'GWALLET2',
						score: 100,
						weight: 3,
						created_at: '2026-12-02T00:00:00Z',
					},
				],
			})
		);

		const result = await holderReputationService.getHolderReputation('key-7');

		expect(result.weightedScore).toBe(90);
		expect(result.history).toEqual([
			{ score: 60, timestamp: '2026-12-01T00:00:00Z', ratingId: 'r-1' },
			{ score: 90, timestamp: '2026-12-02T00:00:00Z', ratingId: 'r-2' },
		]);
	});

	it('submits score, walletAddress, and optional comment to the API', async () => {
		mockPost.mockResolvedValueOnce(
			ok({
				id: 'r-99',
				walletAddress: 'GHOLDERWALLET999999999',
				score: 88,
				weight: 15,
				comment: 'Great engagement',
				createdAt: '2026-12-20T12:00:00Z',
			})
		);

		const saved = await holderReputationService.submitHolderRating({
			keyId: 'key-42',
			walletAddress: 'GHOLDERWALLET999999999',
			score: 88,
			comment: '  Great engagement  ',
		});

		expect(mockPost).toHaveBeenCalledWith(
			'/keys/key-42/holder-reputation/ratings',
			{
				score: 88,
				walletAddress: 'GHOLDERWALLET999999999',
				comment: 'Great engagement',
			}
		);
		expect(saved.score).toBe(88);
		expect(saved.weight).toBe(15);
	});

	it('omits blank comment on submission and wraps API errors in ApiError', async () => {
		mockPost.mockResolvedValueOnce(
			ok({
				id: 'r-100',
				walletAddress: 'GHOLDERWALLET999999999',
				score: 72,
				weight: 5,
				createdAt: '2026-12-20T12:00:00Z',
			})
		);

		await holderReputationService.submitHolderRating({
			keyId: 'key-42',
			walletAddress: 'GHOLDERWALLET999999999',
			score: 72,
			comment: '   ',
		});

		expect(mockPost).toHaveBeenCalledWith(
			'/keys/key-42/holder-reputation/ratings',
			{
				score: 72,
				walletAddress: 'GHOLDERWALLET999999999',
			}
		);

		mockPost.mockRejectedValueOnce({
			isAxiosError: true,
			response: { status: 403, data: { message: 'Must hold key balance > 0' } },
			message: 'Forbidden',
		});

		await expect(
			holderReputationService.submitHolderRating({
				keyId: 'key-42',
				walletAddress: 'GHOLDERWALLET999999999',
				score: 72,
			})
		).rejects.toBeInstanceOf(ApiError);
	});
});
