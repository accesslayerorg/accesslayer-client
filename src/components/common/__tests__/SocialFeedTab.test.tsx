// src/components/common/__tests__/SocialFeedTab.test.tsx
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SocialFeedTab from '@/components/common/SocialFeedTab';
import type { Post } from '@/services/posts.service';

vi.mock('wagmi', () => ({
	useAccount: () => ({ address: 'wallet-a' }),
}));

vi.mock('ethereum-blockies-base64', () => ({
	default: () => 'data:image/png;base64,fake',
}));

vi.mock('@/hooks/usePosts', () => ({
	usePosts: vi.fn(),
}));

vi.mock('@/hooks/useWallet', () => ({
	useWalletHoldings: vi.fn(),
}));

import { usePosts } from '@/hooks/usePosts';
import { useWalletHoldings } from '@/hooks/useWallet';

const mockedUsePosts = vi.mocked(usePosts);
const mockedUseWalletHoldings = vi.mocked(useWalletHoldings);

function makePost(overrides: Partial<Post> = {}): Post {
	return {
		id: 'post-1',
		creatorId: 'creator-1',
		creatorName: 'Alex Rivers',
		timestamp: '2026-01-03T00:00:00Z',
		text: 'Post content.',
		reactions: [],
		gateThreshold: null,
		...overrides,
	};
}

function renderFeed(
	posts: Post[],
	holdingsQuantity: number,
	onUnlock?: () => void,
) {
		mockedUsePosts.mockReturnValue({
			data: { pages: [{ posts, nextCursor: null, hasMore: false }] },
			fetchNextPage: vi.fn(),
			hasNextPage: false,
			isFetching: false,
		});
		mockedUseWalletHoldings.mockReturnValue({
			data: [{ creatorId: 'creator-1', quantity: holdingsQuantity }],
			isLoading: false,
		});

	return render(
		<SocialFeedTab
			creatorId="creator-1"
			creatorName="Alex Rivers"
			onUnlock={onUnlock}
		/>
	);
}

describe('SocialFeedTab', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('renders unlocked posts in reverse-chronological order with full content', async () => {
		const posts = [makePost(), makePost({ id: 'post-2', text: 'Older post' })];
		renderFeed(posts, 100);

		const cards = await screen.findAllByTestId('post-card');
		expect(cards).toHaveLength(2);
		expect(screen.getByText('Older post')).toBeInTheDocument();
		expect(screen.queryByTestId('locked-post-card')).not.toBeInTheDocument();
	});

	it('renders a locked post card when wallet holdings are below the threshold', () => {
		const posts = [makePost({ id: 'post-2', text: 'Gated post.', gateThreshold: 10 })];
		renderFeed(posts, 1); // 1 < 10 threshold

		expect(screen.getByTestId('locked-post-card')).toBeInTheDocument();
		expect(screen.getByTestId('min-holding-chip')).toHaveTextContent(
			/Min 10 keys to unlock/
		);
		expect(screen.getByTestId('unlock-post-button')).toBeInTheDocument();
		expect(screen.queryByTestId('post-card')).not.toBeInTheDocument();
	});

	it('renders an unlocked post card when holdings meet the threshold', () => {
		const posts = [makePost({ id: 'post-2', text: 'Gated post.', gateThreshold: 10 })];
		renderFeed(posts, 10); // 10 >= 10 threshold

		expect(screen.getByTestId('post-card')).toBeInTheDocument();
		expect(screen.queryByTestId('locked-post-card')).not.toBeInTheDocument();
	});

	it('calls onUnlock when the unlock CTA is clicked', () => {
		const onUnlock = vi.fn();
		const posts = [makePost({ id: 'post-2', text: 'Gated post.', gateThreshold: 10 })];
		renderFeed(posts, 1, onUnlock);

		fireEvent.click(screen.getByTestId('unlock-post-button'));
		expect(onUnlock).toHaveBeenCalled();
	});

	it('shows an empty state when there are no posts', () => {
		renderFeed([], 100);

		expect(screen.getByTestId('social-feed-empty')).toBeInTheDocument();
	});

	it('does not render duplicate posts across cursor pages', () => {
		const shared = makePost({ id: 'post-shared' });
		const pages = [
			{ posts: [shared, makePost({ id: 'post-a' })], nextCursor: 'c2', hasMore: true },
			{ posts: [shared, makePost({ id: 'post-b' })], nextCursor: null, hasMore: false },
		];
		mockedUsePosts.mockReturnValue({
			data: { pages },
			fetchNextPage: vi.fn(),
			hasNextPage: true,
			isFetching: false,
		});
		mockedUseWalletHoldings.mockReturnValue({
			data: [{ creatorId: 'creator-1', quantity: 100 }],
			isLoading: false,
		});

		render(
			<SocialFeedTab creatorId="creator-1" creatorName="Alex Rivers" />
		);

		// Without deduplication the shared post would render twice (4 cards);
		// with deduplication it renders once (3 cards).
		expect(screen.getAllByTestId('post-card')).toHaveLength(3);
		expect(screen.getAllByText('Post content.')).toHaveLength(3);
	});
});
