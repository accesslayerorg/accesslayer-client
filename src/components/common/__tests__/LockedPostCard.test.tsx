import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import LockedPostCard from '../LockedPostCard';
import type { FeedPost } from '@/services/keySocialFeed.service';

const post: FeedPost = {
	id: 'post-1',
	keyId: 'key-1',
	authorAddress: 'GABCDEFGHIJKLMNOP',
	authorName: 'Ada',
	content: 'Secret holder news',
	imageUrl: 'https://cdn.test/secret.png',
	linkUrl: 'https://example.test/secret',
	isGated: true,
	minHoldingThreshold: 3,
	createdAt: '2026-12-01T10:00:00.000Z',
};

describe('LockedPostCard (#1628)', () => {
	afterEach(cleanup);

	it('never renders the gated content, image or link', () => {
		const { container } = render(<LockedPostCard post={post} />);
		expect(screen.getByText('Locked post')).toBeInTheDocument();
		expect(screen.getByText('Ada')).toBeInTheDocument();
		expect(container.innerHTML).not.toMatch(/secret/i);
	});

	it.each([
		[1, 'Hold at least 1 key to unlock'],
		[3, 'Hold at least 3 keys to unlock'],
	])('states a requirement of %i', (minHoldingThreshold, text) => {
		render(<LockedPostCard post={{ ...post, minHoldingThreshold }} />);
		expect(screen.getByText(text)).toBeInTheDocument();
	});

	it.each([
		[0, '0 holders'],
		[1, '1 holder'],
	])('shows a holder count of %i', (holderCount, text) => {
		render(<LockedPostCard post={post} holderCount={holderCount} />);
		expect(screen.getByText(text)).toBeInTheDocument();
	});

	it('leaves the holder count out when unknown', () => {
		render(<LockedPostCard post={post} />);
		expect(screen.queryByText(/\d+ holders?$/)).not.toBeInTheDocument();
	});
});
