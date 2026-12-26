import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TransactionFailureDrawer from '../TransactionFailureDrawer';

const toast = vi.hoisted(() => ({
	success: vi.fn(),
	error: vi.fn(),
}));

vi.mock('@/utils/toast.util', () => ({ default: toast }));

const copyTextToClipboard = vi.hoisted(() => vi.fn());
vi.mock('@/utils/clipboard.utils', () => ({ copyTextToClipboard }));

describe('TransactionFailureDrawer', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		copyTextToClipboard.mockResolvedValue(undefined);
	});

	it('renders failure details and retry action', () => {
		const onRetry = vi.fn();
		const onOpenChange = vi.fn();

		render(
			<TransactionFailureDrawer
				open
				onOpenChange={onOpenChange}
				onRetry={onRetry}
				failureDetails={{
					errorMessage: 'Swap slippage exceeded',
					errorCode: 'ERR_SLIPPAGE',
					txHash: 'abc123def456ghi789jkl',
					timestamp: Date.UTC(2026, 0, 2, 3, 4, 5),
					developerDetails: { code: 42 },
				}}
			/>
		);

		expect(screen.getByRole('dialog')).toBeInTheDocument();
		expect(screen.getByText('Transaction Failed')).toBeInTheDocument();
		expect(screen.getByText('Swap slippage exceeded')).toBeInTheDocument();
		expect(screen.getByText('ERR_SLIPPAGE')).toBeInTheDocument();
		expect(screen.getByText('abc123def456ghi789jkl')).toBeInTheDocument();
		expect(screen.getByText('Time')).toBeInTheDocument();

		fireEvent.click(screen.getByText('Developer Details'));
		expect(screen.getByText(/"code": 42/)).toBeInTheDocument();

		fireEvent.click(screen.getByRole('button', { name: 'Retry Transaction' }));
		expect(onRetry).toHaveBeenCalledTimes(1);
	});

	it('copies error code and tx hash with feedback', async () => {
		render(
			<TransactionFailureDrawer
				open
				failureDetails={{
					errorMessage: 'Failed',
					errorCode: 'E100',
					txHash: 'hash_123',
				}}
			/>
		);

		fireEvent.click(screen.getByRole('button', { name: 'Copy error code' }));
		await waitFor(() => {
			expect(copyTextToClipboard).toHaveBeenCalledWith('E100');
		});
		expect(toast.success).toHaveBeenCalled();

		fireEvent.click(screen.getByRole('button', { name: 'Copy transaction hash' }));
		await waitFor(() => {
			expect(copyTextToClipboard).toHaveBeenCalledWith('hash_123');
		});
	});

	it('reports copy failure and handles dismiss', async () => {
		copyTextToClipboard.mockRejectedValueOnce(new Error('nope'));
		const onDismiss = vi.fn();
		const onOpenChange = vi.fn();

		render(
			<TransactionFailureDrawer
				open
				onDismiss={onDismiss}
				onOpenChange={onOpenChange}
				failureDetails={{ errorMessage: 'Boom', errorCode: 'E1' }}
			/>
		);

		fireEvent.click(screen.getByRole('button', { name: 'Copy error code' }));
		await waitFor(() => {
			expect(toast.error).toHaveBeenCalledWith(
				'Could not copy the error code. Please copy it manually.'
			);
		});

		fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
		expect(onDismiss).toHaveBeenCalledTimes(1);
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});
});
