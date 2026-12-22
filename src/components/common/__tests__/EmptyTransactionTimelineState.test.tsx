import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EmptyTransactionTimelineState from '../EmptyTransactionTimelineState';

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock('@/utils/toast.util', () => ({ default: toast }));

const copyTextToClipboard = vi.hoisted(() => vi.fn());
vi.mock('@/utils/clipboard.utils', () => ({ copyTextToClipboard }));

describe('EmptyTransactionTimelineState', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		copyTextToClipboard.mockResolvedValue(undefined);
	});

	it('renders nothing when data is empty', () => {
		const { container } = render(<EmptyTransactionTimelineState data={[]} />);
		expect(container).toBeEmptyDOMElement();
	});

	it('renders grouped timeline entries and copies tx hash', async () => {
		render(
			<EmptyTransactionTimelineState
				data={[
					{
						id: 'e1',
						action: 'Buy',
						amount: '+2 keys',
						txHash: '0xabc1234567890def',
						status: 'confirmed',
						timestamp: Date.now(),
						compactTimestamp: 'just now',
					},
					{
						id: 'e2',
						action: 'Sell',
						amount: '-1 key',
						txHash: '0xdef9876543210abc',
						status: 'failed',
						timestamp: Date.now() - 2 * 24 * 60 * 60 * 1000,
						compactTimestamp: '2d ago',
					},
				]}
			/>
		);

		expect(screen.getByText('Transaction timeline')).toBeInTheDocument();
		expect(screen.getByText('Buy')).toBeInTheDocument();
		expect(screen.getByText('+2 keys')).toBeInTheDocument();
		expect(screen.getByText('confirmed')).toBeInTheDocument();
		expect(screen.getByText('Sell')).toBeInTheDocument();
		expect(screen.getByText('failed')).toBeInTheDocument();

		const copyButtons = screen.getAllByRole('button', { name: 'Copy transaction hash' });
		fireEvent.click(copyButtons[0]);
		await waitFor(() => {
			expect(copyTextToClipboard).toHaveBeenCalledWith('0xabc1234567890def');
		});
	});

	it('shows copy failure feedback', async () => {
		copyTextToClipboard.mockRejectedValueOnce(new Error('denied'));
		render(
			<EmptyTransactionTimelineState
				data={[
					{
						id: 'e1',
						action: 'Buy',
						amount: '+1 key',
						txHash: '0xabc1234567890def',
						status: 'pending',
						timestamp: Date.now(),
					},
				]}
			/>
		);

		fireEvent.click(screen.getByRole('button', { name: 'Copy transaction hash' }));
		await waitFor(() => {
			expect(toast.error).toHaveBeenCalledWith(
				'Could not copy the transaction hash. Please copy it manually.'
			);
		});
		expect(screen.getByRole('button', { name: 'Transaction hash copy failed' })).toBeInTheDocument();
	});
});
