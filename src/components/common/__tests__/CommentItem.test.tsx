import type { ComponentProps } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CommentItem from '../CommentItem';
import type { KeyComment } from '@/services/keyComments.service';
import { shortenAddress } from '@/lib/web3/format';
import { TEST_WALLET_ADDRESS } from '@/test';

const comment: KeyComment = {
	id: 'c-1',
	keyId: 'key-1',
	authorAddress: TEST_WALLET_ADDRESS,
	authorName: 'Ada',
	content: 'First!',
	createdAt: '2026-12-01T10:00:00.000Z',
	authorKeyBalance: 2,
};
const reply: KeyComment = {
	...comment,
	id: 'c-2',
	parentId: 'c-1',
	authorName: 'Grace',
	content: 'Welcome',
	authorKeyBalance: 0,
};

function renderItem(
	overrides: Partial<ComponentProps<typeof CommentItem>> = {}
) {
	const props = {
		comment,
		replies: [],
		canReply: false,
		isCreator: false,
		isPosting: false,
		isHiding: false,
		onReply: vi.fn().mockResolvedValue(undefined),
		onHide: vi.fn().mockResolvedValue(undefined),
		...overrides,
	};
	render(
		<ol>
			<CommentItem {...props} />
		</ol>
	);
	return props;
}

describe('CommentItem (#1628)', () => {
	afterEach(cleanup);

	it('shows the author, content and holder badge without extra actions', () => {
		renderItem();
		expect(screen.getByText('Ada')).toBeInTheDocument();
		expect(screen.getByText('First!')).toBeInTheDocument();
		expect(screen.getByText('Holder')).toBeInTheDocument();
		expect(screen.queryByRole('button')).not.toBeInTheDocument();
	});

	it('falls back to a short address and hides the badge for non-holders', () => {
		renderItem({
			comment: { ...comment, authorName: ' ', authorKeyBalance: 0 },
		});
		expect(
			screen.getByText(shortenAddress(TEST_WALLET_ADDRESS))
		).toBeInTheDocument();
		expect(screen.queryByText('Holder')).not.toBeInTheDocument();
	});

	it('collapses and expands replies', async () => {
		const user = userEvent.setup();
		renderItem({ replies: [reply] });
		const toggle = screen.getByRole('button', { name: 'Hide 1 reply' });
		expect(toggle).toHaveAttribute('aria-expanded', 'true');
		expect(screen.getByText('Welcome')).toBeInTheDocument();

		await user.click(toggle);

		expect(screen.queryByText('Welcome')).not.toBeInTheDocument();
		expect(
			screen.getByRole('button', { name: 'Show 1 reply' })
		).toHaveAttribute('aria-expanded', 'false');
	});

	it('pluralises the reply count', () => {
		renderItem({ replies: [reply, { ...reply, id: 'c-3' }] });
		expect(
			screen.getByRole('button', { name: 'Hide 2 replies' })
		).toBeInTheDocument();
	});

	it('replies to this comment', async () => {
		const user = userEvent.setup();
		const { onReply } = renderItem({ canReply: true });
		await user.click(screen.getByRole('button', { name: 'Reply' }));
		await user.type(
			screen.getByRole('textbox', { name: 'Comment' }),
			'Hi Ada'
		);
		await user.click(screen.getByRole('button', { name: 'Post reply' }));
		expect(onReply).toHaveBeenCalledExactlyOnceWith('c-1', 'Hi Ada');
	});

	it('closes the reply composer on Cancel', async () => {
		const user = userEvent.setup();
		renderItem({ canReply: true });
		await user.click(screen.getByRole('button', { name: 'Reply' }));
		await user.click(screen.getByRole('button', { name: 'Cancel' }));
		expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
	});

	it('lets the creator hide a comment and one of its replies', async () => {
		const user = userEvent.setup();
		const { onHide } = renderItem({ isCreator: true, replies: [reply] });
		const replyRow = screen.getByText('Welcome').closest('li') as HTMLElement;

		await user.click(
			within(replyRow).getByRole('button', { name: 'Hide comment' })
		);
		expect(onHide).toHaveBeenLastCalledWith('c-2');

		await user.click(
			screen.getAllByRole('button', { name: 'Hide comment' })[0]
		);
		expect(onHide).toHaveBeenLastCalledWith('c-1');
	});

	it('explains why hiding failed', async () => {
		const user = userEvent.setup();
		renderItem({
			isCreator: true,
			onHide: vi.fn().mockRejectedValue(new Error('Not allowed')),
		});
		await user.click(screen.getByRole('button', { name: 'Hide comment' }));
		expect(await screen.findByRole('alert')).toHaveTextContent('Not allowed');
		expect(screen.getByText('First!')).toBeInTheDocument();
	});

	it('disables hiding while a hide is in flight', () => {
		renderItem({ isCreator: true, isHiding: true });
		expect(screen.getByRole('button', { name: 'Hiding...' })).toBeDisabled();
	});
});
