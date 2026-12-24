/**
 * Integration tests for fetching and showing the fee split on the trade
 * confirmation modal (#1671): request on open, collapsed default, expand
 * toggle, rows with percentages and amounts, and retry on failure.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import TradeConfirmationModal from '../TradeConfirmationModal';
import { fetchKeyFeeSplit } from '@/services/keyFeeSplit.service';
import { STROOPS_PER_XLM } from '@/constants/stellar';
import type { FeeSplitConfig } from '@/utils/feeSplit.utils';

vi.mock('@/services/keyFeeSplit.service', () => ({
	fetchKeyFeeSplit: vi.fn(),
	keyFeeSplitService: { getKeyFeeSplit: vi.fn() },
}));

const mockedFetch = vi.mocked(fetchKeyFeeSplit);

const SPLIT: FeeSplitConfig = {
	treasuryBps: 4000,
	creatorBps: 3000,
	lpPoolBps: 3000,
};

const TOTAL_FEE = 10 * STROOPS_PER_XLM;

function renderModal(overrides: Record<string, unknown> = {}) {
	return render(
		<MemoryRouter>
			<TradeConfirmationModal
				open={true}
				onOpenChange={vi.fn()}
				side="buy"
				creatorName="Alex Rivers"
				amount={5}
				unitPriceStroops={1_000_000}
				totalStroops={5_000_000}
				feeStroops={TOTAL_FEE}
				slippageTolerancePercent={1}
				maxPriceStroops={5_050_000}
				priceImpactPercent={2.5}
				keyId="key-7"
				onConfirm={vi.fn()}
				onCancel={vi.fn()}
				{...overrides}
			/>
		</MemoryRouter>
	);
}

describe('TradeConfirmationModal fee split (#1671)', () => {
	beforeEach(() => {
		mockedFetch.mockReset();
		mockedFetch.mockResolvedValue(SPLIT);
	});

	it('fetches GET /keys/:id/fee-split when the modal opens and shows the breakdown collapsed', async () => {
		renderModal();

		expect(mockedFetch).toHaveBeenCalledWith('key-7', {
			signal: expect.any(Object),
		});

		const toggle = await screen.findByTestId('fee-split-toggle');
		expect(toggle).toHaveAttribute('aria-expanded', 'false');
		expect(screen.queryByTestId('fee-split-content')).not.toBeInTheDocument();

		fireEvent.click(toggle);

		const treasury = screen.getByTestId('fee-split-row-treasury');
		const creator = screen.getByTestId('fee-split-row-creator');
		const lpPool = screen.getByTestId('fee-split-row-lpPool');
		expect(treasury).toHaveTextContent('Treasury');
		expect(treasury).toHaveTextContent('4000 bps (40%)');
		expect(treasury).toHaveTextContent('4 XLM');
		expect(creator).toHaveTextContent('3000 bps (30%)');
		expect(creator).toHaveTextContent('3 XLM');
		expect(lpPool).toHaveTextContent('3000 bps (30%)');
		expect(lpPool).toHaveTextContent('3 XLM');
		expect(screen.getAllByRole('tooltip')).toHaveLength(3);
	});

	it('does not fetch when the modal is closed', () => {
		renderModal({ open: false });

		expect(mockedFetch).not.toHaveBeenCalled();
	});

	it('does not fetch or render without a key id unless a prefetched split is given', () => {
		mockedFetch.mockResolvedValue(SPLIT);
		const { rerender } = renderModal({ keyId: null });

		expect(mockedFetch).not.toHaveBeenCalled();
		expect(screen.queryByTestId('fee-split-section')).not.toBeInTheDocument();

		rerender(
			<MemoryRouter>
				<TradeConfirmationModal
					open={true}
					onOpenChange={vi.fn()}
					side="buy"
					creatorName="Alex Rivers"
					amount={5}
					unitPriceStroops={1_000_000}
					totalStroops={5_000_000}
					feeStroops={TOTAL_FEE}
					slippageTolerancePercent={1}
					maxPriceStroops={5_050_000}
					priceImpactPercent={2.5}
					feeSplit={SPLIT}
					onConfirm={vi.fn()}
					onCancel={vi.fn()}
				/>
			</MemoryRouter>
		);

		expect(mockedFetch).not.toHaveBeenCalled();
		expect(screen.getByTestId('fee-split-section')).toBeInTheDocument();
	});

	it('shows an error with retry when the fee split request fails', async () => {
		mockedFetch
			.mockRejectedValueOnce(new Error('fee split unavailable'))
			.mockResolvedValueOnce(SPLIT);

		renderModal();

		const retry = await screen.findByTestId('fee-split-retry');
		expect(screen.getByTestId('fee-split-error')).toBeInTheDocument();

		fireEvent.click(retry);

		await waitFor(() => {
			expect(mockedFetch).toHaveBeenCalledTimes(2);
		});
		expect(
			await screen.findByTestId('fee-split-section')
		).toBeInTheDocument();
	});

	it('hides the section when the key has no fee split configured', async () => {
		mockedFetch.mockResolvedValueOnce(null);

		renderModal();

		await waitFor(() => {
			expect(mockedFetch).toHaveBeenCalledTimes(1);
		});
		expect(screen.queryByTestId('fee-split-loading')).not.toBeInTheDocument();
		expect(screen.queryByTestId('fee-split-section')).not.toBeInTheDocument();
	});

	it('uses the total fee from the dynamic fee breakdown when feeStroops is absent', async () => {
		mockedFetch.mockResolvedValueOnce(SPLIT);

		renderModal({
			feeStroops: undefined,
			feeBreakdown: {
				totalFeeStroops: 20 * STROOPS_PER_XLM,
				protocolFeeStroops: 0,
				creatorRoyaltyStroops: 0,
				effectiveFeeBps: 500,
			},
		});

		fireEvent.click(await screen.findByTestId('fee-split-toggle'));

		expect(screen.getByTestId('fee-split-row-treasury')).toHaveTextContent(
			'8 XLM'
		);
		expect(screen.getByTestId('fee-split-row-creator')).toHaveTextContent(
			'6 XLM'
		);
		expect(screen.getByTestId('fee-split-row-lpPool')).toHaveTextContent(
			'6 XLM'
		);
	});
});
