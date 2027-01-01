import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import PendingTxModal from '../PendingTxModal';

vi.mock('@/components/common/CircularSpinnerProps', () => ({
	default: () => <div data-testid="spinner" />,
}));

vi.mock('@/components/common/TransactionHashRow', () => ({
	default: ({ hash, explorerUrl }: { hash: string; explorerUrl?: string }) => (
		<div data-testid="tx-hash-row">
			{hash}|{explorerUrl ?? ''}
		</div>
	),
}));

describe('PendingTxModal', () => {
	it('renders loading state, hash, confirmation badge and action', () => {
		const onAction = vi.fn();
		const onOpenChange = vi.fn();

		render(
			<PendingTxModal
				open
				isLoading
				txHash="HASH123"
				explorerUrl="https://stellar.expert/explorer/testnet/tx/HASH123"
				confirmations={2}
				action={{ label: 'View on explorer', onClick: onAction }}
				onOpenChange={onOpenChange}
			/>
		);

		expect(screen.getByRole('dialog')).toBeInTheDocument();
		expect(screen.getByText('Transaction pending')).toBeInTheDocument();
		expect(screen.getAllByTestId('spinner').length).toBeGreaterThan(0);
		expect(screen.getByTestId('tx-hash-row')).toHaveTextContent('HASH123');
		expect(screen.getByText('Confirming')).toBeInTheDocument();
		expect(screen.getByText('2 confirmations')).toBeInTheDocument();

		fireEvent.click(screen.getByRole('button', { name: 'View on explorer' }));
		expect(onAction).toHaveBeenCalledTimes(1);
	});

	it('blocks dismissal while loading when blockDismissal is true', () => {
		const onOpenChange = vi.fn();
		render(
			<PendingTxModal
				open
				isLoading
				blockDismissal
				onOpenChange={onOpenChange}
			/>
		);

		expect(screen.queryByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument();
		fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
		expect(onOpenChange).not.toHaveBeenCalled();
	});

	it('allows dismiss when not blocked', () => {
		const onOpenChange = vi.fn();
		render(<PendingTxModal open onOpenChange={onOpenChange} />);
		fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});
});
