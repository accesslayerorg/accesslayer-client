// src/components/common/__tests__/LockedPostCard.test.tsx
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import LockedPostCard from '@/components/common/LockedPostCard';
import type { Post } from '@/services/posts.service';

vi.mock('ethereum-blockies-base64', () => ({
	default: () => 'data:image/png;base64,fake',
}));

const post: Post = {
	id: 'post-1',
	creatorId: 'creator-1',
	creatorName: 'Alex Rivers',
	timestamp: '2026-01-03T00:00:00Z',
	text: 'Gated content for holders only.',
	reactions: [],
	gateThreshold: 5,
};

describe('LockedPostCard', () => {
	it('renders the lock icon, blurred preview, min holding chip, and unlock CTA', () => {
		const onUnlock = vi.fn();
		render(<LockedPostCard post={post} onUnlock={onUnlock} />);

		expect(screen.getByTestId('locked-post-card')).toBeInTheDocument();
		expect(screen.getByText('Gated content for holders only.')).toBeInTheDocument();
		expect(
			screen.getByTestId('locked-post-preview')
		).toHaveClass('blur-[6px]');
		expect(screen.getByTestId('min-holding-chip')).toHaveTextContent(
			/Min 5 keys to unlock/
		);
		expect(screen.getByTestId('unlock-post-button')).toHaveTextContent(
			/Unlock post/
		);
	});

	it('calls onUnlock when the unlock CTA is clicked', () => {
		const onUnlock = vi.fn();
		render(<LockedPostCard post={post} onUnlock={onUnlock} />);

		fireEvent.click(screen.getByTestId('unlock-post-button'));

		expect(onUnlock).toHaveBeenCalledTimes(1);
	});

	it('treats a missing gateThreshold as unlocked', () => {
		const onUnlock = vi.fn();
		render(
			<LockedPostCard post={{ ...post, gateThreshold: null }} onUnlock={onUnlock} />
		);

		expect(screen.getByTestId('min-holding-chip')).toHaveTextContent(
			/Min 0 keys to unlock/
		);
	});
});
