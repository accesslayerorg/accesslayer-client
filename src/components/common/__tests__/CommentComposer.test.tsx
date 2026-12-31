import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CommentComposer, { COMMENT_MAX_LENGTH } from '../CommentComposer';

const textbox = () => screen.getByRole('textbox', { name: 'Comment' });

describe('CommentComposer (#1628)', () => {
	afterEach(cleanup);

	it('posts trimmed content and resets the field', async () => {
		const user = userEvent.setup();
		const onSubmit = vi.fn().mockResolvedValue(undefined);
		render(<CommentComposer onSubmit={onSubmit} isSubmitting={false} />);

		await user.type(textbox(), '  Great key  ');
		await user.click(screen.getByRole('button', { name: 'Post comment' }));

		expect(onSubmit).toHaveBeenCalledExactlyOnceWith('Great key');
		expect(textbox()).toHaveValue('');
	});

	it('does not accept whitespace only', async () => {
		const user = userEvent.setup();
		render(<CommentComposer onSubmit={vi.fn()} isSubmitting={false} />);
		await user.type(textbox(), '   ');
		expect(
			screen.getByRole('button', { name: 'Post comment' })
		).toBeDisabled();
	});

	it('counts characters and stops at the limit', async () => {
		const user = userEvent.setup();
		render(<CommentComposer onSubmit={vi.fn()} isSubmitting={false} />);
		expect(textbox()).toHaveAccessibleDescription(`0/${COMMENT_MAX_LENGTH}`);

		await user.click(textbox());
		await user.paste('x'.repeat(COMMENT_MAX_LENGTH + 20));

		expect(textbox()).toHaveAccessibleDescription(
			`${COMMENT_MAX_LENGTH}/${COMMENT_MAX_LENGTH}`
		);
	});

	it.each([
		[new Error('You must hold a key'), 'You must hold a key'],
		['boom', 'Unable to post comment.'],
	])(
		'keeps the draft and explains a failure (%s)',
		async (reason, message) => {
			const user = userEvent.setup();
			const onSubmit = vi.fn().mockRejectedValue(reason);
			render(<CommentComposer onSubmit={onSubmit} isSubmitting={false} />);

			await user.type(textbox(), 'My draft');
			await user.click(screen.getByRole('button', { name: 'Post comment' }));

			expect(await screen.findByRole('alert')).toHaveTextContent(message);
			expect(textbox()).toHaveValue('My draft');
		}
	);

	it('shows a pending state', () => {
		render(<CommentComposer onSubmit={vi.fn()} isSubmitting />);
		expect(screen.getByRole('button', { name: 'Posting...' })).toBeDisabled();
	});

	it('offers Cancel only when a handler is given', async () => {
		const user = userEvent.setup();
		const onCancel = vi.fn();
		const { rerender } = render(
			<CommentComposer onSubmit={vi.fn()} isSubmitting={false} />
		);
		expect(
			screen.queryByRole('button', { name: 'Cancel' })
		).not.toBeInTheDocument();

		rerender(
			<CommentComposer
				onSubmit={vi.fn()}
				isSubmitting={false}
				onCancel={onCancel}
			/>
		);
		await user.click(screen.getByRole('button', { name: 'Cancel' }));
		expect(onCancel).toHaveBeenCalledOnce();
	});
});
