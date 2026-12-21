// src/hooks/__tests__/usePosts.test.ts
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { usePosts } from '../usePosts';
import { postsService } from '@/services/posts.service';

vi.mock('@/services/posts.service', () => ({
	postsService: {
		getPosts: vi.fn(),
	},
}));

const mockedPostsService = vi.mocked(postsService);

function createWrapper() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return {
		wrapper: function Wrapper({ children }: { children: React.ReactNode }) {
			return React.createElement(
				QueryClientProvider,
				{ client: queryClient },
				children
			);
		},
		queryClient,
	};
}

const creatorId = 'creator-1';

const page1 = {
	posts: [
		{ id: 'post-1', creatorId, timestamp: '2026-01-03T00:00:00Z', text: 'Third', reactions: [] },
		{ id: 'post-2', creatorId, timestamp: '2026-01-02T00:00:00Z', text: 'Second', reactions: [] },
	],
	nextCursor: 'cursor-2',
	hasMore: true,
};
const page2 = {
	posts: [
		{ id: 'post-3', creatorId, timestamp: '2026-01-01T00:00:00Z', text: 'First', reactions: [] },
	],
	nextCursor: null,
	hasMore: false,
};

describe('usePosts', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('fetches the first page without a cursor', async () => {
		mockedPostsService.getPosts.mockResolvedValue(page1);

		const { wrapper } = createWrapper();

		const { result } = renderHook(() => usePosts(creatorId), { wrapper });

		await waitFor(() => {
			expect(result.current.isSuccess).toBe(true);
		});

		expect(mockedPostsService.getPosts).toHaveBeenCalledWith(creatorId, {
			wallet: undefined,
			cursor: undefined,
			limit: 10,
		});

		const pages = result.current.data?.pages ?? [];
		expect(pages[0].posts.map(p => p.id)).toEqual(['post-1', 'post-2']);
		expect(result.current.fetchNextPage).toBeDefined();
	});

	it('uses nextCursor as the cursor for the next page', async () => {
		mockedPostsService.getPosts
			.mockResolvedValueOnce(page1)
			.mockResolvedValueOnce(page2);

		const { wrapper } = createWrapper();

		const { result } = renderHook(() => usePosts(creatorId), { wrapper });

		await waitFor(() => {
			expect(result.current.isSuccess).toBe(true);
		});

		await result.current.fetchNextPage();

		expect(mockedPostsService.getPosts).toHaveBeenLastCalledWith(creatorId, {
			wallet: undefined,
			cursor: 'cursor-2',
			limit: 10,
		});
	});

	it('returns hasMore false and no nextCursor on the last page', async () => {
		mockedPostsService.getPosts.mockResolvedValueOnce({
			posts: [],
			nextCursor: null,
			hasMore: false,
		});

		const { wrapper } = createWrapper();

		const { result } = renderHook(() => usePosts(creatorId), { wrapper });

		await waitFor(() => {
			expect(result.current.isSuccess).toBe(true);
		});

		expect(result.current.data?.pages[0].hasMore).toBe(false);
		expect(result.current.data?.pages[0].nextCursor).toBeNull();
		expect(result.current.hasNextPage).toBe(false);
	});
});
