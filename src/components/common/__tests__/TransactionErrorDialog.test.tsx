import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TransactionErrorDialog from '../TransactionErrorDialog';

const runAsyncTask = vi.hoisted(() => vi.fn((fn: () => Promise<void>) => void fn()));
vi.mock('@/utils/async.utils', () => ({ runAsyncTask }));

describe('TransactionErrorDialog', () => {
	const decoded = {
		rawCode: 'op_underfunded',
		rawMessage: 'Not enough XLM to cover reserve',
		entry: {
			title: 'Insufficient balance',
			message: 'You do not have enough XLM.',
			recoveryAction: 'add-funds' as const,
			recoveryLabel: 'Add funds',
		},
	};

	beforeEach(() => {
		vi.clearAllMocks();
		Object.assign(navigator, {
			clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
		});
	});

	it('renders nothing meaningful closed when no decoded error', () => {
		const { container } = render(
			<TransactionErrorDialog open={false} onClose={vi.fn()} decoded={null} />
		);
		expect(container).toBeEmptyDOMElement();
	});

	it('shows error details and runs recovery action', () => {
		const onClose = vi.fn();
		const onRecovery = vi.fn();
		render(
			<TransactionErrorDialog
				open
				onClose={onClose}
				onRecovery={onRecovery}
				decoded={decoded}
			/>
		);

		expect(screen.getByTestId('transaction-error-dialog')).toBeInTheDocument();
		expect(screen.getByText('Insufficient balance')).toBeInTheDocument();
		expect(screen.getByText('You do not have enough XLM.')).toBeInTheDocument();

		fireEvent.click(screen.getByTestId('tx-error-details-toggle'));
		expect(screen.getByTestId('tx-error-details-block')).toHaveTextContent('op_underfunded');
		expect(screen.getByTestId('tx-error-details-block')).toHaveTextContent('Not enough XLM');

		fireEvent.click(screen.getByTestId('tx-error-recovery-button'));
		expect(onRecovery).toHaveBeenCalledWith('add-funds');
		expect(onClose).toHaveBeenCalled();
	});

	it('copies details and supports dismiss-only path', async () => {
		const onClose = vi.fn();
		render(
			<TransactionErrorDialog
				open
				onClose={onClose}
				decoded={{
					rawMessage: 'Unknown failure',
					entry: {
						title: 'Something went wrong',
						message: 'Try again later.',
						recoveryAction: 'none' as const,
						recoveryLabel: '',
					},
				}}
			/>
		);

		expect(screen.queryByTestId('tx-error-recovery-button')).not.toBeInTheDocument();
		fireEvent.click(screen.getByTestId('tx-error-details-toggle'));
		fireEvent.click(screen.getByTestId('tx-error-copy-details'));

		await waitFor(() => {
			expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
				expect.stringContaining('Unknown failure')
			);
		});
		expect(screen.getByText('Copied')).toBeInTheDocument();

		fireEvent.click(screen.getByTestId('tx-error-close-button'));
		expect(onClose).toHaveBeenCalled();
	});
});
