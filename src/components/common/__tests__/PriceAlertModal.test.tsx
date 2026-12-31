import type { ComponentProps } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PriceAlertModal from '../PriceAlertModal';
import type { PriceAlert } from '@/services/alert.service';

const existingAlert: PriceAlert = {
	id: 'alert-1',
	keyId: 'key-1',
	keyName: 'Ada Keys',
	targetPrice: 8,
	direction: 'below',
};

function renderModal(
	overrides: Partial<ComponentProps<typeof PriceAlertModal>> = {}
) {
	const props = {
		open: true,
		onOpenChange: vi.fn(),
		keyId: 'key-1',
		keyName: 'Ada Keys',
		currentPrice: 10,
		onSubmit: vi.fn(),
		...overrides,
	};
	render(<PriceAlertModal {...props} />);
	return props;
}

const targetInput = () => screen.getByLabelText(/target price/i);

describe('PriceAlertModal (#1622)', () => {
	afterEach(cleanup);

	it('renders nothing while closed', () => {
		renderModal({ open: false });
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});

	it('shows the key, its current price and a disabled submit to start', () => {
		renderModal();
		const dialog = screen.getByRole('dialog', { name: 'Set price alert' });
		expect(dialog).toHaveTextContent("Ada Keys's key price");
		expect(dialog).toHaveTextContent('Current price: 10 XLM');
		expect(screen.getByRole('radio', { name: /rises above/i })).toBeChecked();
		expect(
			screen.getByRole('button', { name: 'Create alert' })
		).toBeDisabled();
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
	});

	it('submits a numeric target with the chosen direction', async () => {
		const user = userEvent.setup();
		const { onSubmit } = renderModal();

		await user.click(screen.getByRole('radio', { name: /falls below/i }));
		await user.type(targetInput(), '7');
		await user.click(screen.getByRole('button', { name: 'Create alert' }));

		expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
			targetPrice: 7,
			direction: 'below',
		});
	});

	it('rejects a zero target', async () => {
		const user = userEvent.setup();
		const { onSubmit } = renderModal();

		await user.type(targetInput(), '0{Enter}');

		expect(screen.getByRole('alert')).toHaveTextContent(
			'Target price must be a positive number.'
		);
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it('requires a target once the field has been cleared', async () => {
		const user = userEvent.setup();
		renderModal();

		await user.type(targetInput(), '12');
		await user.clear(targetInput());

		expect(screen.getByRole('alert')).toHaveTextContent(
			'Target price is required.'
		);
	});

	it('re-validates the target against the current price when direction changes', async () => {
		const user = userEvent.setup();
		renderModal();

		await user.type(targetInput(), '9');
		expect(screen.getByRole('alert')).toHaveTextContent(
			'An "above" alert needs a target greater than the current price (10).'
		);

		await user.click(screen.getByRole('radio', { name: /falls below/i }));
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
		expect(
			screen.getByRole('button', { name: 'Create alert' })
		).toBeEnabled();

		await user.clear(targetInput());
		await user.type(targetInput(), '11');
		expect(screen.getByRole('alert')).toHaveTextContent(
			'A "below" alert needs a target less than the current price (10).'
		);
	});

	it('prefills an existing alert for editing', async () => {
		const user = userEvent.setup();
		const { onSubmit } = renderModal({ existingAlert });

		expect(
			screen.getByRole('dialog', { name: 'Edit price alert' })
		).toBeInTheDocument();
		expect(targetInput()).toHaveValue('8');
		expect(screen.getByRole('radio', { name: /falls below/i })).toBeChecked();

		await user.click(screen.getByRole('button', { name: 'Save changes' }));
		expect(onSubmit).toHaveBeenCalledWith({
			targetPrice: 8,
			direction: 'below',
		});
	});

	it('locks both actions while saving', () => {
		renderModal({ existingAlert, isSubmitting: true });
		expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
		expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
	});

	it('shows the submit error passed by the caller', () => {
		renderModal({ submitError: 'Alert limit reached.' });
		expect(screen.getByRole('status')).toHaveTextContent(
			'Alert limit reached.'
		);
	});

	it('stays open when the submit handler rejects', async () => {
		const consoleError = vi.spyOn(console, 'error').mockReturnValue();
		const user = userEvent.setup();
		const onSubmit = vi.fn().mockRejectedValue(new Error('offline'));
		const { onOpenChange } = renderModal({ onSubmit });

		await user.type(targetInput(), '12{Enter}');

		await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
		expect(screen.getByRole('dialog')).toBeInTheDocument();
		expect(onOpenChange).not.toHaveBeenCalled();
		consoleError.mockRestore();
	});

	it('asks to close on Cancel', async () => {
		const user = userEvent.setup();
		const { onOpenChange } = renderModal();
		await user.click(screen.getByRole('button', { name: 'Cancel' }));
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});
});
