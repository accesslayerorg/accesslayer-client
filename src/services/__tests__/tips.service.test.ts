// src/services/__tests__/tips.service.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ApiError } from '../api.service';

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

import { tipsService } from '../tips.service';
import type { TipLeaderboardEntry, RecentTip } from '../tips.service';

function fakeApiResponse<T>(data: T) {
	return { data: { success: true, data, message: 'ok' } };
}

function fakeApiError(status: number, message: string) {
	return {
		isAxiosError: true as const,
		response: { status, data: { success: false, message } },
		config: {},
		message,
	};
}

describe('tipsService', () => {
	beforeEach(() => {
		mockGet.mockReset();
		mockPost.mockReset();
	});

	describe('getTipsLeaderboard', () => {
		it('requests the leaderboard with the leaderboard param', async () => {
			const entries: TipLeaderboardEntry[] = [
				{ rank: 1, wallet: 'wallet-a', totalTipped: 100, lastTipAt: '2026-01-01T00:00:00Z' },
				{ rank: 2, wallet: 'wallet-b', totalTipped: 50, lastTipAt: '2026-01-02T00:00:00Z' },
			];
			mockGet.mockResolvedValueOnce(fakeApiResponse({ leaderboard: entries }));

			const result = await tipsService.getTipsLeaderboard('creator-1');

			expect(mockGet).toHaveBeenCalledWith('/keys/creator-1/tips', {
				params: { leaderboard: 'true' },
			});
			expect(result).toEqual(entries);
		});

		it('returns an empty array when the leaderboard is absent', async () => {
			mockGet.mockResolvedValueOnce(fakeApiResponse({}));

			const result = await tipsService.getTipsLeaderboard('creator-1');

			expect(result).toEqual([]);
		});

		it('throws ApiError on failure', async () => {
			mockGet.mockRejectedValueOnce(fakeApiError(500, 'server error'));

			const err = await tipsService
				.getTipsLeaderboard('creator-1')
				.catch((e: unknown) => e);

			expect(err).toBeInstanceOf(ApiError);
			expect((err as ApiError).status).toBe(500);
			expect((err as ApiError).message).toBe('server error');
		});
	});

	describe('getRecentTips', () => {
		it('requests recent tips with the recent param', async () => {
			const tips: RecentTip[] = [
				{
					id: 'tip-1',
					wallet: 'wallet-a',
					amount: 10,
					message: 'Great key!',
					createdAt: '2026-01-02T00:00:00Z',
				},
			];
			mockGet.mockResolvedValueOnce(fakeApiResponse({ tips }));

			const result = await tipsService.getRecentTips('creator-1');

			expect(mockGet).toHaveBeenCalledWith('/keys/creator-1/tips', {
				params: { recent: 'true' },
			});
			expect(result).toEqual(tips);
		});

		it('returns an empty array when tips are absent', async () => {
			mockGet.mockResolvedValueOnce(fakeApiResponse({}));

			const result = await tipsService.getRecentTips('creator-1');

			expect(result).toEqual([]);
		});
	});

	describe('sendTip', () => {
		it('posts amount and optional message and returns the result', async () => {
			const result = { txHash: 'tx-123', amount: 10, message: 'Great key!' };
			mockPost.mockResolvedValueOnce(fakeApiResponse(result));

			const out = await tipsService.sendTip('creator-1', {
				amount: 10,
				message: 'Great key!',
			});

			expect(mockPost).toHaveBeenCalledWith('/keys/creator-1/tips', {
				amount: 10,
				message: 'Great key!',
			});
			expect(out).toEqual(result);
		});

		it('sends null message when none provided', async () => {
			mockPost.mockResolvedValueOnce(
				fakeApiResponse({ txHash: null, amount: 5, message: null })
			);

			const out = await tipsService.sendTip('creator-1', { amount: 5 });

			expect(mockPost).toHaveBeenCalledWith('/keys/creator-1/tips', {
				amount: 5,
				message: undefined,
			});
			expect(out.message).toBeNull();
		});

		it('throws ApiError on failure', async () => {
			mockPost.mockRejectedValueOnce(fakeApiError(400, 'invalid amount'));

			const err = await tipsService
				.sendTip('creator-1', { amount: -1 })
				.catch((e: unknown) => e);

			expect(err).toBeInstanceOf(ApiError);
			expect((err as ApiError).status).toBe(400);
			expect((err as ApiError).message).toBe('invalid amount');
		});
	});
});
