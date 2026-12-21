// src/components/common/SocialFeedTab.tsx
import { useCallback, useMemo } from 'react';
import { useAccount } from 'wagmi';
import { usePosts } from '@/hooks/usePosts';
import { useWalletHoldings } from '@/hooks/useWallet';
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll';
import PostCard from '@/components/common/PostCard';
import LockedPostCard from '@/components/common/LockedPostCard';
import type { Post } from '@/services/posts.service';

export interface SocialFeedTabProps {
	creatorId: string;
	creatorName: string;
	onUnlock?: (postId: string) => void;
}

const SocialFeedTab: React.FC<SocialFeedTabProps> = ({
	creatorId,
	creatorName,
	onUnlock,
}) => {
	const { address } = useAccount();
	const { data: holdings, isLoading: holdingsLoading } =
		useWalletHoldings(address ?? '');
	const {
		data: pages,
		fetchNextPage,
		hasNextPage,
		isFetching: isFetchingMore,
	} = usePosts(creatorId, address ?? null);

	const userHoldings = useMemo(() => {
		if (!holdings) return 0;
		const position = holdings.find(h => h.creatorId === creatorId);
		const qty = position?.quantity;
		return typeof qty === 'number' && Number.isFinite(qty) ? qty : 0;
	}, [holdings, creatorId]);

	const posts = useMemo(() => {
		const seen = new Set<string>();
		const merged: Array<{ post: Post; isLocked: boolean }> = [];

		for (const page of pages?.pages ?? []) {
			for (const post of page.posts) {
				if (seen.has(post.id)) continue;
				seen.add(post.id);
				const threshold = post.gateThreshold ?? 0;
				merged.push({
					post,
					isLocked: threshold > 0 && userHoldings < threshold,
				});
			}
		}

		return merged;
	}, [pages, userHoldings]);

	const loadMore = useCallback(() => {
		if (hasNextPage) {
			void fetchNextPage();
		}
	}, [hasNextPage, fetchNextPage]);

	const sentinelRef = useInfiniteScroll<HTMLDivElement>({
		enabled: Boolean(hasNextPage && !isFetchingMore),
		hasMore: Boolean(hasNextPage),
		onLoadMore: loadMore,
	});

	const handleUnlock = useCallback(
		(postId: string) => {
			onUnlock?.(postId);
		},
		[onUnlock]
	);

	const isLoadingInitial = !pages && holdingsLoading;

	if (isLoadingInitial) {
		return (
			<div className="flex flex-col items-center justify-center py-16 text-white/50" data-testid="social-feed-loading">
				Loading posts…
			</div>
		);
	}

	return (
		<div className="space-y-6" data-testid="social-feed-tab">
			<h2 className="font-grotesque text-xl font-black tracking-tight text-white">
				{creatorName} — Social Feed
			</h2>
			<div className="space-y-4" data-testid="social-feed-list">
				{posts.map(({ post, isLocked }) => (
					<div key={post.id}>
						{isLocked ? (
							<LockedPostCard
								post={post}
								onUnlock={() => handleUnlock(post.id)}
							/>
						) : (
							<PostCard post={post} />
						)}
					</div>
				))}
				{posts.length === 0 && (
					<p className="py-8 text-center text-sm text-white/50" data-testid="social-feed-empty">
						No posts yet.
					</p>
				)}
			</div>
			{hasNextPage && (
				<div className="flex items-center justify-center py-6">
					<button
						onClick={loadMore}
						disabled={isFetchingMore}
						data-testid="load-more-posts"
						className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 disabled:opacity-50"
					>
						{isFetchingMore ? 'Loading…' : 'Load more'}
					</button>
					<div ref={sentinelRef} className="h-4" />
				</div>
			)}
		</div>
	);
};

export default SocialFeedTab;
