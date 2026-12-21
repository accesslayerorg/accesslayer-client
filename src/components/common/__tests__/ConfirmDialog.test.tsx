import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';

describe('ConfirmDialog', () => {
	it('states the outcome and confirms the action', async () => {
		const user = userEvent.setup();
		const onConfirm = vi.fn();
		const onCancel = vi.fn();

		render(
			<ConfirmDialog
				open
				title="Cancel recurring purchase plan"
				description="Cancelling stops future scheduled purchases for this plan."
				confirmLabel="Cancel plan"
				destructive
				onConfirm={onConfirm}
				onCancel={onCancel}
			/>
		);

		expect(
			screen.getByText('Cancelling stops future scheduled purchases for this plan.')
		).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();

		await user.click(screen.getByRole('button', { name: 'Cancel plan' }));
		expect(onConfirm).toHaveBeenCalledTimes(1);
		expect(onCancel).not.toHaveBeenCalled();
	});

	it('cancels without running the destructive action', async () => {
		const user = userEvent.setup();
		const onConfirm = vi.fn();
		const onCancel = vi.fn();

		render(
			<ConfirmDialog
				open
				title="Delete auto-invest rule"
				description="Deleting this rule stops future automatic purchases."
				confirmLabel="Delete rule"
				destructive
				onConfirm={onConfirm}
				onCancel={onCancel}
			/>
		);

		await user.click(screen.getByRole('button', { name: 'Cancel' }));
		expect(onCancel).toHaveBeenCalledTimes(1);
		expect(onConfirm).not.toHaveBeenCalled();
	});
});
