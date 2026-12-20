import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import {
	useConfirmDialog,
	type ConfirmDialogOptions,
} from '@/hooks/useConfirmDialog';

function ConfirmHarness({
	options,
	onResult,
}: {
	options: ConfirmDialogOptions;
	onResult: (confirmed: boolean) => void;
}) {
	const { confirm, confirmDialog } = useConfirmDialog();

	return (
		<>
			<button
				type="button"
				onClick={() => {
					void confirm(options).then(onResult);
				}}
			>
				Open confirmation
			</button>
			{confirmDialog}
		</>
	);
}

const destructiveOptions: ConfirmDialogOptions = {
	title: 'Delete this rule?',
	description: 'The rule will be permanently deleted. This cannot be undone.',
	confirmLabel: 'Delete rule',
	cancelLabel: 'Keep rule',
	destructive: true,
};

const safeOptions: ConfirmDialogOptions = {
	title: 'Publish changes?',
	description: 'Your updates will be visible to everyone.',
	confirmLabel: 'Publish',
};

describe('useConfirmDialog', () => {
	it('renders the title and consequence copy and resolves true on confirm', async () => {
		const user = userEvent.setup();
		const onResult = vi.fn();
		render(
			<ConfirmHarness options={destructiveOptions} onResult={onResult} />
		);

		await user.click(
			screen.getByRole('button', { name: 'Open confirmation' })
		);

		expect(
			screen.getByRole('dialog', { name: 'Delete this rule?' })
		).toBeInTheDocument();
		expect(
			screen.getByText(
				'The rule will be permanently deleted. This cannot be undone.'
			)
		).toBeInTheDocument();

		await user.click(screen.getByRole('button', { name: 'Delete rule' }));

		await waitFor(() => expect(onResult).toHaveBeenCalledWith(true));
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});

	it('resolves false when the user cancels', async () => {
		const user = userEvent.setup();
		const onResult = vi.fn();
		render(
			<ConfirmHarness options={destructiveOptions} onResult={onResult} />
		);

		await user.click(
			screen.getByRole('button', { name: 'Open confirmation' })
		);
		await user.click(screen.getByRole('button', { name: 'Keep rule' }));

		await waitFor(() => expect(onResult).toHaveBeenCalledWith(false));
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});

	it('resolves false when dismissed with Escape', async () => {
		const user = userEvent.setup();
		const onResult = vi.fn();
		render(
			<ConfirmHarness options={destructiveOptions} onResult={onResult} />
		);

		await user.click(
			screen.getByRole('button', { name: 'Open confirmation' })
		);
		await user.keyboard('{Escape}');

		await waitFor(() => expect(onResult).toHaveBeenCalledWith(false));
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});

	it('defaults focus to Cancel for destructive actions', async () => {
		const user = userEvent.setup();
		render(
			<ConfirmHarness options={destructiveOptions} onResult={vi.fn()} />
		);

		await user.click(
			screen.getByRole('button', { name: 'Open confirmation' })
		);

		await waitFor(() =>
			expect(screen.getByRole('button', { name: 'Keep rule' })).toHaveFocus()
		);
		expect(screen.getByTestId('confirm-dialog-confirm')).toHaveAttribute(
			'data-variant',
			'destructive'
		);
	});

	it('focuses the confirm action for non-destructive actions', async () => {
		const user = userEvent.setup();
		render(<ConfirmHarness options={safeOptions} onResult={vi.fn()} />);

		await user.click(
			screen.getByRole('button', { name: 'Open confirmation' })
		);

		await waitFor(() =>
			expect(screen.getByRole('button', { name: 'Publish' })).toHaveFocus()
		);
		expect(screen.getByTestId('confirm-dialog-confirm')).toHaveAttribute(
			'data-variant',
			'default'
		);
	});

	it('settles a pending confirmation as cancelled when another one is requested', async () => {
		const results: boolean[] = [];

		function DoubleHarness() {
			const { confirm, confirmDialog } = useConfirmDialog();
			return (
				<>
					<button
						type="button"
						onClick={() => {
							void confirm(destructiveOptions).then(value => {
								results.push(value);
							});
						}}
					>
						First
					</button>
					<button
						type="button"
						onClick={() => {
							void confirm(safeOptions).then(value => {
								results.push(value);
							});
						}}
					>
						Second
					</button>
					{confirmDialog}
				</>
			);
		}

		render(<DoubleHarness />);

		// The open dialog hides the page behind it from assistive tech, so the
		// trigger is clicked directly rather than through a role query.
		fireEvent.click(screen.getByText('First'));
		fireEvent.click(screen.getByText('Second'));

		await waitFor(() => expect(results).toEqual([false]));
		expect(
			screen.getByRole('dialog', { name: 'Publish changes?' })
		).toBeInTheDocument();
	});
});
