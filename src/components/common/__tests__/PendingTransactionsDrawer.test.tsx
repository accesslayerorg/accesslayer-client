import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PendingTransactionsDrawer from '../PendingTransactionsDrawer';
import { usePendingTxStore } from '@/hooks/usePendingTxStore';

const poll = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/usePollTransactionStatus', () => ({
	usePollTransactionStatus: (hash: string) => poll(hash),
}));

const baseTx = {
	type: 'buy' as const,
	keyId: 'k1',
	submittedAt: Date.UTC(2026, 0, 1, 0, 0, 0),
	completedAt: null,
};

describe('PendingTransactionsDrawer', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-01-01T00:00:30Z'));
		usePendingTxStore.setState({ transactions: [] });
		poll.mockReset();
	});

	afterEach(() => {
		vi.useRealTimers();
		usePendingTxStore.setState({ transactions: [] });
	});

	it('renders trigger badge and polls pending txs while closed', () => {
		usePendingTxStore.setState({
			transactions: [
				{ ...baseTx, hash: 'h1', status: 'pending' },
				{ ...baseTx, hash: 'h2', status: 'success', completedAt: Date.now() },
			],
		});

		render(<PendingTransactionsDrawer />);

		const trigger = screen.getByTestId('pending-tx-trigger');
		expect(trigger).toHaveAttribute('aria-label', 'Pending transactions — 1 pending');
		expect(screen.getByTestId('pending-tx-badge')).toHaveTextContent('1');
		expect(poll).toHaveBeenCalledWith('h1');
		expect(poll).not.toHaveBeenCalledWith('h2');
	});

	it('shows empty state and lists tracked transactions when opened', () => {
		const { rerender } = render(<PendingTransactionsDrawer />);
		fireEvent.click(screen.getByTestId('pending-tx-trigger'));
		expect(screen.getByTestId('pending-tx-empty-state')).toHaveTextContent(
			'No pending transactions.'
		);

		usePendingTxStore.setState({
			transactions: [
				{ ...baseTx, hash: 'abc1234567890xyz', status: 'pending' },
				{ ...baseTx, hash: 'def9999999999uvw', status: 'failed', type: 'sell', completedAt: Date.now() },
			],
		});
		rerender(<PendingTransactionsDrawer />);

		expect(screen.getByTestId('pending-transactions-drawer')).toBeInTheDocument();
		expect(screen.getByTestId('pending-tx-row-abc1234567890xyz')).toHaveTextContent('Buy');
		expect(screen.getByTestId('pending-tx-status-abc1234567890xyz')).toHaveTextContent('Pending');
		expect(screen.getByTestId('pending-tx-row-def9999999999uvw')).toHaveTextContent('Sell');
		expect(screen.getByTestId('pending-tx-status-def9999999999uvw')).toHaveTextContent('Failed');

		const link = screen.getByTestId('pending-tx-hash-abc1234567890xyz');
		expect(link).toHaveAttribute('href', expect.stringContaining('abc1234567890xyz'));
		expect(link).toHaveAttribute('target', '_blank');
	});

	it('prunes completed transactions on interval', () => {
		usePendingTxStore.setState({
			transactions: [
				{
					...baseTx,
					hash: 'old',
					status: 'success',
					completedAt: Date.now() - 120_000,
				},
			],
		});

		render(<PendingTransactionsDrawer />);
		expect(usePendingTxStore.getState().transactions).toHaveLength(0);

		act(() => {
			usePendingTxStore.getState().addPendingTransaction({ hash: 'new1', type: 'buy' });
		});
		act(() => {
			usePendingTxStore.getState().updateTransactionStatus('new1', 'success');
			// force old completedAt
			usePendingTxStore.setState({
				transactions: usePendingTxStore
					.getState()
					.transactions.map(t => ({ ...t, completedAt: Date.now() - 61_000 })),
			});
		});
		act(() => {
			vi.advanceTimersByTime(5_000);
		});
		expect(usePendingTxStore.getState().transactions).toHaveLength(0);
	});
});
