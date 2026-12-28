import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PriceAlertForm from '../PriceAlertForm';
import { usePriceAlerts } from '@/hooks/usePriceAlerts';

function renderForm() {
	const onClose = vi.fn();
	render(
		<PriceAlertForm
			creatorId="key-1"
			creatorTitle="Ada Keys"
			currentPriceStroops={12_345_678}
			onClose={onClose}
		/>
	);
	return { onClose };
}

const threshold = () => screen.getByLabelText('Threshold price (XLM)');
const submit = () => screen.getByRole('button', { name: 'Create Alert' });

describe('PriceAlertForm (#1622)', () => {
	beforeEach(() => {
		localStorage.clear();
		usePriceAlerts.setState({ alerts: [] });
	});
	afterEach(cleanup);

	it('shows the key name and the current price converted to XLM', () => {
		renderForm();
		const form = screen.getByRole('form', { name: 'Create price alert' });
		expect(form).toHaveTextContent('Set Price Alert — Ada Keys');
		expect(form).toHaveTextContent('Current price: 1.2346 XLM');
	});

	it('stores the threshold in stroops and closes', async () => {
		const user = userEvent.setup();
		const { onClose } = renderForm();

		await user.selectOptions(
			screen.getByLabelText('Alert me when price goes'),
			'below'
		);
		await user.type(threshold(), '0.15');
		await user.click(submit());

		expect(usePriceAlerts.getState().alerts).toEqual([
			expect.objectContaining({
				creatorId: 'key-1',
				creatorTitle: 'Ada Keys',
				thresholdStroops: 1_500_000,
				direction: 'below',
				lastTriggeredAt: null,
			}),
		]);
		expect(onClose).toHaveBeenCalledOnce();
	});

	it('shows an error for an empty threshold and clears it on edit', async () => {
		const user = userEvent.setup();
		const { onClose } = renderForm();

		await user.click(submit());
		expect(
			screen.getByText('Enter a valid price greater than 0.')
		).toBeInTheDocument();
		expect(usePriceAlerts.getState().alerts).toHaveLength(0);
		expect(onClose).not.toHaveBeenCalled();

		await user.type(threshold(), '2');
		expect(
			screen.queryByText('Enter a valid price greater than 0.')
		).not.toBeInTheDocument();
	});

	it('closes without saving on Cancel', async () => {
		const user = userEvent.setup();
		const { onClose } = renderForm();
		await user.type(threshold(), '2');
		await user.click(screen.getByRole('button', { name: 'Cancel' }));
		expect(onClose).toHaveBeenCalledOnce();
		expect(usePriceAlerts.getState().alerts).toHaveLength(0);
	});
});
