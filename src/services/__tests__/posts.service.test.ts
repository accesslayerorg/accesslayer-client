// src/services/__tests__/posts.service.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ApiError } from '../api.service';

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

import { postsService } from '../posts.service';
import type { Post } from '../posts.service';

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

describe('postsService', () => {
	beforeEach(() => {
		mockGet.mockReset();
	});

	describe('getPosts', () => {
		it('passes wallet, cursor, and limit params', async () => {
			const page = {
				posts: [],
				nextCursor: null,
				hasMore: false,
			};
			mockGet.mockResolvedValueOnce(fakeApiResponse(page));

			await postsService.getPosts('creator-1', {
				wallet: 'wallet-a',
				cursor: 'cursor-2',
				limit: 10,
			});

			expect(mockGet).toHaveBeenCalledWith('/keys/creator-1/posts', {
				params: { wallet: 'wallet-a', cursor: 'cursor-2', limit: 10 },
			});
		});

		it('omits undefined params', async () => {
			mockGet.mockResolvedValueOnce(fakeApiResponse({ posts: [], hasMore: false }));

			await postsService.getPosts('creator-1');

			expect(mockGet).toHaveBeenCalledTimes(1);
			expect(mockGet.mock.calls[0][0]).toBe('/keys/creator-1/posts');
			expect(mockGet.mock.calls[0][1]?.params).toBeUndefined();
		});

		it('maps the response to posts, nextCursor, and hasMore', async () => {
			const posts: Post[] = [
				{
					id: 'post-1',
					creatorId: 'creator-1',
					creatorName: 'Alex',
					timestamp: '2026-01-02T00:00:00Z',
					text: 'Hello world',
					reactions: [{ type: 'like', count: 5 }],
				},
			];
			mockGet.mockResolvedValueOnce(
				fakeApiResponse({ posts, nextCursor: 'cursor-2', hasMore: true })
			);

			const result = await postsService.getPosts('creator-1');

			expect(result.posts).toEqual(posts);
			expect(result.nextCursor).toBe('cursor-2');
			expect(result.hasMore).toBe(true);
		});

		it('throws ApiError on failure', async () => {
			mockGet.mockRejectedValueOnce(fakeApiError(500, 'server error'));

			const err = await postsService
				.getPosts('creator-1')
				.catch((e: unknown) => e);

			expect(err).toBeInstanceOf(ApiError);
			expect((err as ApiError).status).toBe(500);
		});
	});
});
