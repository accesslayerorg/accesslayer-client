import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BatchBuyBasket from '../BatchBuyBasket';
import { BATCH_BUY, BUY_QUANTITY_BOUNDS } from '@/constants/fees';
import {
	useBatchBuyStore,
	type BatchBasketItem,
} from '@/hooks/useBatchBuyStore';

const ada: BatchBasketItem = {
	creatorId: 'ada',
	creatorName: 'Ada',
	priceStroops: 10_000_000,
	quantity: 1,
};
const grace: BatchBasketItem = {
	creatorId: 'grace',
	creatorName: 'Grace',
	priceStroops: 25_000_000,
	quantity: 2,
};

function renderBasket(items: BatchBasketItem[], open = true) {
	useBatchBuyStore.setState({ items });
	const props = { onClose: vi.fn(), onCheckout: vi.fn() };
	render(<BatchBuyBasket open={open} {...props} />);
	return { user: userEvent.setup(), ...props };
}

const total = () => screen.getByText('Estimated total').nextElementSibling;

describe('BatchBuyBasket (#1623)', () => {
	beforeEach(() => {
		useBatchBuyStore.setState({ items: [] });
	});
	afterEach(cleanup);

	it('renders nothing while closed', () => {
		renderBasket([ada], false);
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});

	it('explains an empty basket and blocks checkout', () => {
		renderBasket([]);
		expect(screen.getByText('Your basket is empty.')).toBeInTheDocument();
		expect(
			screen.getByRole('button', {
				name: 'Add items to your basket to continue',
			})
		).toBeDisabled();
		expect(
			screen.queryByRole('button', { name: 'Clear all' })
		).not.toBeInTheDocument();
	});

	it('shows line totals and the basket total', () => {
		renderBasket([ada, grace]);
		const rows = within(
			screen.getByRole('list', { name: 'Basket items' })
		).getAllByRole('listitem');
		expect(rows[0]).toHaveTextContent('1 XLM × 1 = 1 XLM');
		expect(rows[1]).toHaveTextContent('2.5 XLM × 2 = 5 XLM');
		expect(total()).toHaveTextContent('6 XLM');
	});

	it('updates the total as quantity changes, within bounds', async () => {
		const { user } = renderBasket([ada]);
		const decrease = () =>
			screen.getByRole('button', { name: 'Decrease quantity for Ada' });
		expect(decrease()).toBeDisabled();
		await user.click(
			screen.getByRole('button', { name: 'Increase quantity for Ada' })
		);
		expect(total()).toHaveTextContent('2 XLM');
		await user.click(decrease());
		expect(total()).toHaveTextContent('1 XLM');
	});

	it('stops increasing at the maximum quantity', () => {
		renderBasket([{ ...ada, quantity: BUY_QUANTITY_BOUNDS.MAX_QTY }]);
		expect(
			screen.getByRole('button', { name: 'Increase quantity for Ada' })
		).toBeDisabled();
	});

	it('removes one item, then clears the rest', async () => {
		const { user } = renderBasket([ada, grace]);
		await user.click(
			screen.getByRole('button', { name: 'Remove Ada from basket' })
		);
		expect(total()).toHaveTextContent('5 XLM');
		await user.click(screen.getByRole('button', { name: 'Clear all' }));
		expect(screen.getByText('Your basket is empty.')).toBeInTheDocument();
	});

	it('warns when the basket reaches its cap', () => {
		renderBasket(
			Array.from({ length: BATCH_BUY.MAX_BASKET_ITEMS }, (_, i) => ({
				...ada,
				creatorId: `c-${i}`,
				creatorName: `Creator ${i}`,
			}))
		);
		expect(screen.getByText(/batch cap reached/i)).toBeInTheDocument();
	});

	it('checks out and closes', async () => {
		const { user, onCheckout, onClose } = renderBasket([ada, grace]);
		await user.click(
			screen.getByRole('button', {
				name: 'Review and confirm batch purchase of 2 creator keys',
			})
		);
		expect(onCheckout).toHaveBeenCalledOnce();
		await user.click(screen.getByRole('button', { name: 'Close basket' }));
		expect(onClose).toHaveBeenCalledOnce();
	});
});
