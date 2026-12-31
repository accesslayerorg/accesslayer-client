import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PostComposer, { POST_MAX_LENGTH } from '../PostComposer';

const content = () => screen.getByRole('textbox', { name: 'Post content' });
const postButton = () => screen.getByRole('button', { name: 'Post' });

function renderComposer(onSubmit = vi.fn().mockResolvedValue(undefined)) {
	render(<PostComposer onSubmit={onSubmit} isSubmitting={false} />);
	return { user: userEvent.setup(), onSubmit };
}

describe('PostComposer (#1628)', () => {
	afterEach(cleanup);

	it('posts an ungated text update and resets', async () => {
		const { user, onSubmit } = renderComposer();
		expect(postButton()).toBeDisabled();

		await user.type(content(), '  New drop  ');
		expect(screen.getByText(`12/${POST_MAX_LENGTH}`)).toBeInTheDocument();
		await user.click(postButton());

		expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
			content: 'New drop',
			imageUrl: undefined,
			linkUrl: undefined,
			isGated: false,
			minHoldingThreshold: 0,
		});
		expect(content()).toHaveValue('');
	});

	it('posts a gated update with its links and threshold', async () => {
		const { user, onSubmit } = renderComposer();
		await user.type(content(), 'Holders only');
		await user.type(
			screen.getByRole('textbox', { name: 'Image URL' }),
			'https://cdn.test/a.png'
		);
		await user.type(
			screen.getByRole('textbox', { name: 'Link URL' }),
			'https://example.test'
		);
		await user.click(screen.getByRole('checkbox', { name: 'Holder-gated' }));
		const threshold = screen.getByRole('spinbutton', {
			name: 'Minimum holding threshold',
		});
		await user.clear(threshold);
		await user.type(threshold, '5');
		await user.click(postButton());

		expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
			content: 'Holders only',
			imageUrl: 'https://cdn.test/a.png',
			linkUrl: 'https://example.test',
			isGated: true,
			minHoldingThreshold: 5,
		});
		expect(
			screen.getByRole('checkbox', { name: 'Holder-gated' })
		).not.toBeChecked();
	});

	it('uses a threshold of one when the gate is left blank', async () => {
		const { user, onSubmit } = renderComposer();
		await user.type(content(), 'Holders only');
		await user.click(screen.getByRole('checkbox', { name: 'Holder-gated' }));
		await user.clear(screen.getByRole('spinbutton'));
		await user.click(postButton());
		expect(onSubmit).toHaveBeenCalledWith(
			expect.objectContaining({ minHoldingThreshold: 1 })
		);
	});

	it.each([
		[new Error('Feed is offline'), 'Feed is offline'],
		['boom', 'Unable to create post.'],
	])('keeps the draft when posting fails (%s)', async (reason, message) => {
		const { user } = renderComposer(vi.fn().mockRejectedValue(reason));
		await user.type(content(), 'Draft');
		await user.click(postButton());
		expect(await screen.findByRole('alert')).toHaveTextContent(message);
		expect(content()).toHaveValue('Draft');
	});

	it('shows a pending state', () => {
		render(<PostComposer onSubmit={vi.fn()} isSubmitting />);
		expect(screen.getByRole('button', { name: 'Posting...' })).toBeDisabled();
	});
});
