// src/components/common/__tests__/SendTipDialog.test.tsx
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SendTipDialog from '@/components/common/SendTipDialog';

describe('SendTipDialog', () => {
	function renderDialog(
		overrides: Partial<React.ComponentProps<typeof SendTipDialog>> = {}
	) {
		const onSend = vi.fn().mockResolvedValue(undefined);
		return {
			...render(
				<SendTipDialog
					open={true}
					creatorName="Alex Rivers"
					onOpenChange={vi.fn()}
					onSend={onSend}
					{...overrides}
				/>
			),
			onSend,
		};
	}

	it('renders the amount input, message textarea, and character counter', () => {
		const { onSend } = renderDialog();
		void onSend;

		expect(screen.getByTestId('send-tip-dialog-amount')).toBeInTheDocument();
		expect(screen.getByTestId('send-tip-dialog-message')).toBeInTheDocument();
		expect(screen.getByText(/0\/140/)).toBeInTheDocument();
		expect(screen.getByTestId('send-tip-dialog-send')).toBeInTheDocument();
	});

	it('enforces the 140-character limit with a live counter', () => {
		renderDialog();

		const message = screen.getByTestId('send-tip-dialog-message');
		const longMessage = 'a'.repeat(141);

		fireEvent.change(message, { target: { value: longMessage } });

		expect(screen.getByText(/141\/140/)).toBeInTheDocument();
		expect(
			screen.getByTestId('send-tip-message-limit-error')
		).toBeInTheDocument();
		expect(screen.getByTestId('send-tip-dialog-send')).toBeDisabled();
	});

	it('allows exactly 140 characters', () => {
		renderDialog();

		const message = screen.getByTestId('send-tip-dialog-message');
		const maxMessage = 'a'.repeat(140);

		fireEvent.change(message, { target: { value: maxMessage } });

		expect(screen.getByText(/140\/140/)).toBeInTheDocument();
		expect(
			screen.queryByTestId('send-tip-message-limit-error')
		).not.toBeInTheDocument();
		expect(screen.getByTestId('send-tip-dialog-send')).not.toBeDisabled();
	});

	it('shows remaining characters as the user types', () => {
		renderDialog();

		const message = screen.getByTestId('send-tip-dialog-message');
		fireEvent.change(message, { target: { value: 'Hello' } });

		expect(screen.getByText(/5\/140/)).toBeInTheDocument();
		expect(screen.getByText('135 characters remaining')).toBeInTheDocument();
	});

	it('calls onSend with the parsed amount and message on submit', async () => {
		const { onSend } = renderDialog();

		fireEvent.change(screen.getByTestId('send-tip-dialog-amount'), {
			target: { value: '25' },
		});
		fireEvent.change(screen.getByTestId('send-tip-dialog-message'), {
			target: { value: 'Great key!' },
		});

		fireEvent.click(screen.getByTestId('send-tip-dialog-send'));

		await waitFor(() => {
			expect(onSend).toHaveBeenCalledWith(25, 'Great key!');
		});
	});

	it('sends null message when no message is provided', async () => {
		const { onSend } = renderDialog();

		fireEvent.change(screen.getByTestId('send-tip-dialog-amount'), {
			target: { value: '10' },
		});

		fireEvent.click(screen.getByTestId('send-tip-dialog-send'));

		await waitFor(() => {
			expect(onSend).toHaveBeenCalledWith(10, null);
		});
	});

	it('disables send while submitting', () => {
		renderDialog({ isSubmitting: true });

		expect(screen.getByTestId('send-tip-dialog-send')).toBeDisabled();
		expect(screen.getByTestId('send-tip-dialog-send')).toHaveAttribute(
			'aria-busy',
			'true'
		);
	});

	it('does not submit when the amount is invalid', async () => {
		const { onSend } = renderDialog();

		fireEvent.change(screen.getByTestId('send-tip-dialog-amount'), {
			target: { value: '' },
		});

		fireEvent.click(screen.getByTestId('send-tip-dialog-send'));

		expect(onSend).not.toHaveBeenCalled();
	});
});
