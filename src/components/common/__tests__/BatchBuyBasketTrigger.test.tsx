import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BatchBuyBasketTrigger from '../BatchBuyBasketTrigger';
import { useBatchBuyStore } from '@/hooks/useBatchBuyStore';

const setCount = (count: number) =>
	useBatchBuyStore.setState({
		items: Array.from({ length: count }, (_, i) => ({
			creatorId: `c-${i}`,
			creatorName: `Creator ${i}`,
			priceStroops: 1,
			quantity: 1,
		})),
	});

describe('BatchBuyBasketTrigger (#1623)', () => {
	afterEach(() => {
		cleanup();
		setCount(0);
	});

	it('is hidden while the basket is empty', () => {
		setCount(0);
		render(<BatchBuyBasketTrigger onClick={vi.fn()} />);
		expect(screen.queryByRole('button')).not.toBeInTheDocument();
	});

	it.each([
		[1, '1 item', '1'],
		[2, '2 items', '2'],
		[100, '100 items', '99+'],
	])('announces %i queued and badges it', (count, label, badge) => {
		setCount(count);
		render(<BatchBuyBasketTrigger onClick={vi.fn()} />);
		expect(
			screen.getByRole('button', { name: `Open batch basket — ${label}` })
		).toHaveTextContent(badge);
	});

	it('opens the basket from the keyboard', async () => {
		setCount(1);
		const user = userEvent.setup();
		const onClick = vi.fn();
		render(<BatchBuyBasketTrigger onClick={onClick} />);
		await user.tab();
		await user.keyboard('{Enter}');
		expect(onClick).toHaveBeenCalledOnce();
	});
});
