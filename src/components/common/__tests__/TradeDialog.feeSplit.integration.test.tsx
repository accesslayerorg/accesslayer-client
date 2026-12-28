/**
 * Integration test for #1671: the trade dialog passes the creator/key id
 * through to the confirmation modal, which fetches the fee split from
 * `GET /keys/:id/fee-split` when it opens.
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TradeDialog from '@/components/common/TradeDialog';
import { courseService } from '@/services/course.service';
import { fetchKeyFeeSplit } from '@/services/keyFeeSplit.service';

vi.mock('@/services/course.service', () => ({
	courseService: {
		getDynamicFeeRate: vi.fn(),
	},
}));

vi.mock('@/services/keyFeeSplit.service', () => ({
	fetchKeyFeeSplit: vi.fn(),
	keyFeeSplitService: { getKeyFeeSplit: vi.fn() },
}));

const mockGetDynamicFeeRate = vi.mocked(courseService.getDynamicFeeRate);
const mockFetchKeyFeeSplit = vi.mocked(fetchKeyFeeSplit);

function renderDialog() {
	return render(
		<MemoryRouter>
			<TradeDialog
				open={true}
				side="buy"
				creatorId="key-42"
				creatorName="Alice"
				availableHoldings={100}
				keyPriceStroops={1_000_000}
				protocolFeeBps={250}
				creatorFeeBps={250}
				requireConfirmation={true}
				xlmUsdRate={0.5}
				onOpenChange={vi.fn()}
				onConfirm={vi.fn()}
			/>
		</MemoryRouter>
	);
}

describe('TradeDialog fee split integration (#1671)', () => {
	beforeEach(() => {
		mockGetDynamicFeeRate.mockResolvedValue({
			baseFeeBps: 500,
			volumeTierDiscountBps: 0,
			protocolFeeBps: 250,
			creatorRoyaltyBps: 250,
		} as typeof courseService.getDynamicFeeRate extends (
			...args: never[]
		) => Promise<infer T>
			? T
			: never);
		mockFetchKeyFeeSplit.mockResolvedValue({
			treasuryBps: 4000,
			creatorBps: 3000,
			lpPoolBps: 3000,
		});
	});

	afterEach(() => {
		mockFetchKeyFeeSplit.mockReset();
	});

	it('fetches the fee split for the key when the confirmation modal opens', async () => {
		renderDialog();

		expect(mockFetchKeyFeeSplit).not.toHaveBeenCalled();

		fireEvent.change(screen.getByTestId('trade-dialog-amount'), {
			target: { value: '2' },
		});
		fireEvent.click(screen.getByTestId('trade-dialog-confirm'));

		await waitFor(() => {
			expect(
				screen.queryByTestId('trade-confirmation-modal')
			).not.toBeNull();
		});

		expect(mockFetchKeyFeeSplit).toHaveBeenCalledWith('key-42', {
			signal: expect.any(Object),
		});

		const toggle = await screen.findByTestId('fee-split-toggle');
		expect(toggle).toHaveAttribute('aria-expanded', 'false');
		fireEvent.click(toggle);

		// 2 keys × 0.1 XLM = 0.2 XLM notional; 10% base fee = 0.02 XLM total.
		// Split 40% / 30% / 30% → 0.008 XLM / 0.006 XLM / 0.006 XLM.
		expect(screen.getByTestId('fee-split-row-treasury')).toHaveTextContent(
			'4000 bps (40%)'
		);
		expect(screen.getByTestId('fee-split-row-treasury')).toHaveTextContent(
			'0.008 XLM'
		);
		expect(screen.getByTestId('fee-split-row-creator')).toHaveTextContent(
			'3000 bps (30%)'
		);
		expect(screen.getByTestId('fee-split-row-creator')).toHaveTextContent(
			'0.006 XLM'
		);
		expect(screen.getByTestId('fee-split-row-lpPool')).toHaveTextContent(
			'3000 bps (30%)'
		);
		expect(screen.getByTestId('fee-split-row-lpPool')).toHaveTextContent(
			'0.006 XLM'
		);
	});
});
