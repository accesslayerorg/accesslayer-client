import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PriceAlertButton from '../PriceAlertButton';
import { useCreatePriceAlert } from '@/hooks/usePriceAlerts';

vi.mock('@/hooks/usePriceAlerts', () => ({ useCreatePriceAlert: vi.fn() }));

const createAsync = vi.fn();

function renderButton() {
	render(
		<PriceAlertButton
			userId="GUSER"
			keyId="key-1"
			keyName="Ada Keys"
			currentPrice={10}
		/>
	);
}

async function submitTarget(value: string) {
	const user = userEvent.setup();
	await user.click(screen.getByRole('button', { name: 'Set price alert' }));
	await user.type(screen.getByLabelText(/target price/i), value);
	await user.click(screen.getByRole('button', { name: 'Create alert' }));
	return user;
}

describe('PriceAlertButton (#1622)', () => {
	beforeEach(() => {
		createAsync.mockReset().mockResolvedValue(undefined);
		vi.mocked(useCreatePriceAlert).mockReturnValue({
			mutateAsync: createAsync,
			isPending: false,
		} as unknown as ReturnType<typeof useCreatePriceAlert>);
	});
	afterEach(cleanup);

	it('is disabled without a connected user', () => {
		render(
			<PriceAlertButton
				userId={undefined}
				keyId="key-1"
				keyName="Ada Keys"
				currentPrice={10}
			/>
		);
		expect(
			screen.getByRole('button', { name: 'Set price alert' })
		).toBeDisabled();
	});

	it('creates the alert for this key and closes the dialog', async () => {
		renderButton();
		await submitTarget('12');

		expect(createAsync).toHaveBeenCalledExactlyOnceWith({
			keyId: 'key-1',
			keyName: 'Ada Keys',
			targetPrice: 12,
			direction: 'above',
		});
		await waitFor(() =>
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		);
	});

	it('keeps the dialog open on failure and clears the error on reopen', async () => {
		createAsync.mockRejectedValue(new Error('Could not reach alerts'));
		renderButton();
		const user = await submitTarget('12');

		expect(await screen.findByRole('status')).toHaveTextContent(
			'Could not reach alerts'
		);

		await user.click(screen.getByRole('button', { name: 'Cancel' }));
		await user.click(screen.getByRole('button', { name: 'Set price alert' }));
		expect(screen.queryByRole('status')).not.toBeInTheDocument();
	});
});
