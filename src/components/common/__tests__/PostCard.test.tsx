// src/components/common/__tests__/PostCard.test.tsx
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import PostCard from '@/components/common/PostCard';
import type { Post } from '@/services/posts.service';

vi.mock('ethereum-blockies-base64', () => ({
	default: () => 'data:image/png;base64,fake',
}));

const post: Post = {
	id: 'post-1',
	creatorId: 'creator-1',
	creatorName: 'Alex Rivers',
	creatorAvatar: 'https://example.com/avatar.png',
	timestamp: '2026-01-03T00:00:00Z',
	text: 'Hello, key holders!',
	mediaUrl: 'https://example.com/media.png',
	mediaType: 'image',
	reactions: [{ type: 'like', count: 12 }],
	gateThreshold: null,
};

describe('PostCard', () => {
	it('renders creator, timestamp, text, media attachment, and reaction counts', () => {
		render(<PostCard post={post} />);

		expect(screen.getByTestId('post-card')).toBeInTheDocument();
		expect(screen.getByText('Alex Rivers')).toBeInTheDocument();
		expect(screen.getByTestId('post-text')).toHaveTextContent(
			'Hello, key holders!'
		);
		expect(screen.getByTestId('post-media')).toBeInTheDocument();
		expect(screen.getByTestId('post-reactions')).toBeInTheDocument();
		expect(screen.getByText('12')).toBeInTheDocument();
	});

	it('renders the media as an image for image media type', () => {
		render(<PostCard post={post} />);

		const media = screen.getByTestId('post-media');
		expect(media.querySelector('img')).toBeInTheDocument();
	});

	it('renders without media when mediaUrl is absent', () => {
		render(<PostCard post={{ ...post, mediaUrl: null }} />);

		expect(screen.queryByTestId('post-media')).not.toBeInTheDocument();
		expect(screen.getByTestId('post-text')).toBeInTheDocument();
	});
});
