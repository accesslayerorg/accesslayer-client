import type { ComponentProps } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CommentList from '../CommentList';
import type { KeyComment } from '@/services/keyComments.service';

const build = (id: string, extra: Partial<KeyComment> = {}): KeyComment => ({
	id,
	keyId: 'key-1',
	authorAddress: `G${id}`,
	authorName: `Author ${id}`,
	content: `Content ${id}`,
	createdAt: '2026-12-01T10:00:00.000Z',
	...extra,
});

function renderList(
	overrides: Partial<ComponentProps<typeof CommentList>> = {}
) {
	const props = {
		comments: [],
		canReply: false,
		isCreator: false,
		isPosting: false,
		isHiding: false,
		hasNextPage: false,
		isFetchingNextPage: false,
		onReply: vi.fn(),
		onHide: vi.fn(),
		onLoadMore: vi.fn(),
		...overrides,
	};
	render(<CommentList {...props} />);
	return props;
}

const rootItems = () =>
	Array.from(screen.getByRole('list', { name: 'Comments' }).children);

describe('CommentList (#1628)', () => {
	afterEach(cleanup);

	it('invites the first comment when empty', () => {
		renderList();
		expect(
			screen.getByText('No comments yet. Start the conversation.')
		).toBeInTheDocument();
		expect(
			screen.queryByRole('button', { name: 'Load more' })
		).not.toBeInTheDocument();
	});

	it('nests flat replies under their parent', () => {
		renderList({
			comments: [build('a'), build('b'), build('a1', { parentId: 'a' })],
		});
		const [first, second] = rootItems() as HTMLElement[];
		expect(rootItems()).toHaveLength(2);
		expect(within(first).getByText('Content a1')).toBeInTheDocument();
		expect(within(second).queryByText('Content a1')).not.toBeInTheDocument();
	});

	it('merges embedded replies without duplicating flat ones', () => {
		const flat = build('a1', { parentId: 'a' });
		renderList({
			comments: [build('a', { replies: [flat, build('a2')] }), flat],
		});
		expect(screen.getAllByText('Content a1')).toHaveLength(1);
		expect(screen.getByText('Content a2')).toBeInTheDocument();
		expect(
			screen.getByRole('button', { name: 'Hide 2 replies' })
		).toBeInTheDocument();
	});

	it('loads another page and shows progress', async () => {
		const user = userEvent.setup();
		const { onLoadMore } = renderList({
			comments: [build('a')],
			hasNextPage: true,
		});
		await user.click(screen.getByRole('button', { name: 'Load more' }));
		expect(onLoadMore).toHaveBeenCalledOnce();

		cleanup();
		renderList({
			comments: [build('a')],
			hasNextPage: true,
			isFetchingNextPage: true,
		});
		expect(screen.getByRole('button', { name: 'Loading...' })).toBeDisabled();
	});
});
