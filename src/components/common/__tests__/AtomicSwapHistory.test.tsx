import { cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AtomicSwapHistory from '../AtomicSwapHistory';
import { fetchAtomicSwapHistory } from '@/services/atomicSwap.service';
import {
	createDeferred,
	renderWithProviders,
	TEST_CREATOR_ADDRESS,
	TEST_WALLET_ADDRESS,
} from '@/test';
import type { SwapHistoryEntry } from '@/types/atomicSwap';

vi.mock('@/services/atomicSwap.service', async importOriginal => ({
	...(await importOriginal<typeof import('@/services/atomicSwap.service')>()),
	fetchAtomicSwapHistory: vi.fn(),
}));

const mockHistory = vi.mocked(fetchAtomicSwapHistory);
type HistoryPage = Awaited<ReturnType<typeof fetchAtomicSwapHistory>>;

const build = (
	id: string,
	overrides: Partial<SwapHistoryEntry> = {}
): SwapHistoryEntry => ({
	id,
	type: 'atomic-swap',
	proposer: 'Me',
	proposerAddress: TEST_WALLET_ADDRESS,
	counterparty: 'Ada',
	counterpartyAddress: TEST_CREATOR_ADDRESS,
	offeredKeyId: 'ada',
	offeredKeyName: 'Ada Keys',
	offeredAmount: 1200,
	receivedKeyId: 'grace',
	receivedKeyName: 'Grace Keys',
	receivedAmount: 1,
	timestamp: Date.now() - 60_000,
	transactionHash: 'abc123',
	status: 'completed',
	...overrides,
});

const renderHistory = () =>
	renderWithProviders(
		<AtomicSwapHistory walletAddress={TEST_WALLET_ADDRESS} />
	);

describe('AtomicSwapHistory (#1623)', () => {
	beforeEach(() => {
		mockHistory.mockReset();
	});
	afterEach(cleanup);

	it('loads, then shows an empty state', async () => {
		const deferred = createDeferred<HistoryPage>();
		mockHistory.mockReturnValue(deferred.promise);
		renderHistory();
		expect(
			screen.getByRole('region', { name: 'Loading atomic swap history' })
		).toHaveAttribute('aria-busy', 'true');
		deferred.resolve({ swaps: [], nextCursor: null });
		expect(
			await screen.findByText('No atomic swaps yet')
		).toBeInTheDocument();
	});

	it('shows an error state', async () => {
		mockHistory.mockRejectedValue(new Error('500'));
		renderHistory();
		expect(
			await screen.findByText("Couldn't load swap history")
		).toBeInTheDocument();
	});

	it('shows amounts and outcome for each swap', async () => {
		mockHistory.mockResolvedValue({
			swaps: [build('s1'), build('s2', { status: 'failed' })],
			nextCursor: null,
		});
		renderHistory();
		const row = await screen.findByTestId('swap-row-s1');
		expect(row).toHaveTextContent('Ada Keys ↔ Grace Keys');
		expect(row).toHaveTextContent('1,200 Ada Keys');
		expect(row).toHaveTextContent('1 Grace Keys');
		expect(row).toHaveTextContent('completed');
		expect(screen.getByTestId('swap-row-s2')).toHaveTextContent('failed');
		expect(
			screen.queryByRole('button', { name: 'Load More' })
		).not.toBeInTheDocument();
	});

	it('loads the next cursor without repeating swaps', async () => {
		mockHistory
			.mockResolvedValueOnce({ swaps: [build('s1')], nextCursor: 'next' })
			.mockResolvedValueOnce({
				swaps: [build('s1'), build('s2')],
				nextCursor: null,
			});
		const user = userEvent.setup();
		renderHistory();
		await user.click(
			await screen.findByRole('button', { name: 'Load More' })
		);

		expect(await screen.findByTestId('swap-row-s2')).toBeInTheDocument();
		expect(screen.getAllByTestId('swap-row-s1')).toHaveLength(1);
		expect(mockHistory).toHaveBeenLastCalledWith({
			address: TEST_WALLET_ADDRESS,
			cursor: 'next',
		});
		await waitFor(() =>
			expect(
				screen.queryByRole('button', { name: 'Load More' })
			).not.toBeInTheDocument()
		);
	});
});
