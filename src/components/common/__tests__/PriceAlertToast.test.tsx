import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import toast from 'react-hot-toast';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PriceAlertToast from '../PriceAlertToast';
import { renderWithProviders } from '@/test';
import type { PriceAlert } from '@/types/priceAlert.types';

const alert: PriceAlert = {
	id: 'alert-1',
	creatorId: 'key-1',
	creatorTitle: 'Ada Keys',
	thresholdStroops: 25_000_000,
	direction: 'above',
	active: true,
	createdAt: '2026-12-20T00:00:00.000Z',
	lastTriggeredAt: null,
};

function renderToast(overrides: Partial<PriceAlert> = {}, price = 26_500_000) {
	renderWithProviders(
		<PriceAlertToast
			t={{ id: 'toast-1', visible: true }}
			alert={{ ...alert, ...overrides }}
			triggeredPriceStroops={price}
		/>
	);
}

describe('PriceAlertToast (#1622)', () => {
	const dismiss = vi.spyOn(toast, 'dismiss');

	beforeEach(() => {
		dismiss.mockReset();
	});
	afterEach(cleanup);

	it('announces an upward crossing with both prices in XLM', () => {
		renderToast();
		expect(screen.getByRole('alert')).toHaveTextContent(
			'Price is now 2.6500 XLM — above your threshold of 2.5000 XLM'
		);
	});

	it('announces a downward crossing', () => {
		renderToast({ direction: 'below' }, 20_000_000);
		expect(screen.getByRole('alert')).toHaveTextContent(
			'Price is now 2.0000 XLM — below your threshold of 2.5000 XLM'
		);
	});

	it('links to the key and dismisses itself when followed', async () => {
		const user = userEvent.setup();
		renderToast();
		const link = screen.getByRole('link', { name: 'Ada Keys' });
		expect(link).toHaveAttribute('href', '/creator/key-1');
		await user.click(link);
		expect(dismiss).toHaveBeenCalledExactlyOnceWith('toast-1');
	});

	it('can be dismissed', async () => {
		const user = userEvent.setup();
		renderToast();
		await user.click(
			screen.getByRole('button', { name: 'Dismiss notification' })
		);
		expect(dismiss).toHaveBeenCalledExactlyOnceWith('toast-1');
	});
});
