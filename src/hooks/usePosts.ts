// src/hooks/usePosts.ts
import { useInfiniteQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { postsService, type GetPostsParams } from '@/services/posts.service';

export function usePosts(creatorId: string, wallet?: string | null) {
	return useInfiniteQuery({
		queryKey: queryKeys.posts.feed(creatorId),
		queryFn: ({ pageParam }) =>
			postsService.getPosts(creatorId, {
				wallet,
				cursor: pageParam ?? undefined,
				limit: 10,
			} as GetPostsParams),
		initialPageParam: null as string | null,
		getNextPageParam: lastPage => lastPage.nextCursor ?? undefined,
		enabled: !!creatorId,
	});
}
