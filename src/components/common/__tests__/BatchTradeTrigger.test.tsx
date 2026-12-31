import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BatchTradeTrigger from '../BatchTradeTrigger';
import {
	useBatchTradeStore,
	type BatchTradeState,
} from '@/hooks/useBatchTradeStore';

const item: BatchTradeState['items'][number] = {
	keyId: 'ada',
	keyName: 'Ada Keys',
	priceStroops: 10_000_000,
	amount: 1,
	direction: 'buy',
	slippageTolerance: 1,
};

describe('BatchTradeTrigger (#1623)', () => {
	beforeEach(() => {
		useBatchTradeStore.setState({ items: [], isOpen: false });
	});
	afterEach(cleanup);

	it('stays available without a badge when nothing is queued', () => {
		render(<BatchTradeTrigger />);
		expect(
			screen.getByRole('button', {
				name: 'Open batch trade drawer (0 orders)',
			})
		).toHaveTextContent('');
		expect(screen.queryByTestId('batch-trade-count')).not.toBeInTheDocument();
	});

	it('badges the queued orders and opens the drawer', async () => {
		useBatchTradeStore.setState({ items: [item] });
		const user = userEvent.setup();
		render(<BatchTradeTrigger />);
		const trigger = screen.getByRole('button', {
			name: 'Open batch trade drawer (1 order)',
		});
		expect(trigger).toHaveTextContent('1');
		await user.click(trigger);
		expect(useBatchTradeStore.getState().isOpen).toBe(true);
	});

	it('prefers a custom click handler', async () => {
		const user = userEvent.setup();
		const onClick = vi.fn();
		render(<BatchTradeTrigger onClick={onClick} />);
		await user.click(screen.getByRole('button'));
		expect(onClick).toHaveBeenCalledOnce();
		expect(useBatchTradeStore.getState().isOpen).toBe(false);
	});
});
