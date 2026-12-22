import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import PostCard from '../PostCard';
import type { FeedPost } from '@/services/keySocialFeed.service';

const post: FeedPost = {
	id: 'post-1',
	keyId: 'key-1',
	authorAddress: 'GABCDEFGHIJKLMNOP',
	authorName: 'Ada',
	content: 'Studio update',
	isGated: false,
	minHoldingThreshold: 0,
	createdAt: '2026-12-01T10:00:00.000Z',
};

describe('PostCard (#1628)', () => {
	afterEach(cleanup);

	it('renders a plain post without optional parts', () => {
		render(<PostCard post={post} />);
		expect(screen.getByRole('article')).toHaveTextContent('Studio update');
		expect(screen.getByText('Ada')).toBeInTheDocument();
		expect(screen.queryByRole('img')).not.toBeInTheDocument();
		expect(screen.queryByRole('link')).not.toBeInTheDocument();
		expect(screen.queryByText('Gated')).not.toBeInTheDocument();
	});

	it('renders the attachment, link and gated badge', () => {
		render(
			<PostCard
				post={{
					...post,
					isGated: true,
					imageUrl: 'https://cdn.test/a.png',
					linkUrl: 'https://example.test/drop',
				}}
			/>
		);
		expect(
			screen.getByRole('img', { name: 'Post attachment' })
		).toHaveAttribute('src', 'https://cdn.test/a.png');
		const link = screen.getByRole('link', {
			name: 'https://example.test/drop',
		});
		expect(link).toHaveAttribute('href', 'https://example.test/drop');
		expect(link).toHaveAttribute('rel', 'noreferrer');
		expect(screen.getByText('Gated')).toBeInTheDocument();
	});

	it('falls back to a short address when the author has no name', () => {
		render(<PostCard post={{ ...post, authorName: '  ' }} />);
		expect(screen.getByText('GABCDEFG...')).toBeInTheDocument();
	});
});
