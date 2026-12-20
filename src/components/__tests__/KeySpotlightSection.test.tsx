import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import KeySpotlightSection from '@/components/common/KeySpotlightSection';
import {
	useSpotlightAuction,
	useSpotlightBidHistory,
	useSpotlightBids,
} from '@/hooks/useSpotlightAuction';
import { useCancelSpotlightBidMutation } from '@/hooks/useCreatorContractActions';
import type {
	SpotlightAuctionState,
	SpotlightBid,
	SpotlightEpochBid,
} from '@/services/spotlightAuction.service';

vi.mock('@/hooks/useSpotlightAuction', () => ({
	useSpotlightAuction: vi.fn(),
	useSpotlightBids: vi.fn(),
	useSpotlightBidHistory: vi.fn(),
}));
vi.mock('@/hooks/useCreatorContractActions', () => ({
	useCancelSpotlightBidMutation: vi.fn(),
	usePlaceSpotlightBidMutation: vi.fn(() => ({
		mutate: vi.fn(),
		isPending: false,
	})),
}));
vi.mock('wagmi', () => ({
	useAccount: () => ({ address: WALLET, isConnected: true }),
}));

const WALLET = 'GWALLETAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const NOW = Date.parse('2026-12-20T12:00:00Z');
const cancelMutate = vi.fn();

function auction(
	overrides: Partial<SpotlightAuctionState> = {}
): SpotlightAuctionState {
	return {
		slots: [{ id: 'slot-1', label: 'Spotlight' }],
		currentWinnerWallet:
			'GOTHERAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
		highestBid: 25,
		minIncrement: 1,
		endsAt: new Date(NOW + 2 * 60 * 60 * 1000).toISOString(),
		epoch: 7,
		feeBps: 250,
		...overrides,
	};
}

function setup({
	auctionState = auction(),
	myBids = [] as SpotlightBid[],
	history = [] as SpotlightEpochBid[],
} = {}) {
	vi.mocked(useSpotlightAuction).mockReturnValue({
		data: auctionState,
		isError: false,
	} as unknown as ReturnType<typeof useSpotlightAuction>);
	vi.mocked(useSpotlightBids).mockReturnValue({
		data: myBids,
	} as unknown as ReturnType<typeof useSpotlightBids>);
	vi.mocked(useSpotlightBidHistory).mockReturnValue({
		data: history,
	} as unknown as ReturnType<typeof useSpotlightBidHistory>);
	vi.mocked(useCancelSpotlightBidMutation).mockReturnValue({
		mutate: cancelMutate,
		isPending: false,
	} as unknown as ReturnType<typeof useCancelSpotlightBidMutation>);
	return render(
		<KeySpotlightSection creatorId="creator-1" userAddress={WALLET} />
	);
}

describe('KeySpotlightSection (#1584)', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(NOW);
		cancelMutate.mockClear();
	});
	afterEach(() => vi.useRealTimers());

	it('shows highest bid, epoch countdown and current-epoch history', () => {
		setup({
			history: [
				{
					id: 'h1',
					wallet: WALLET,
					amount: 20,
					placedAt: new Date(NOW - 60_000).toISOString(),
				},
				{
					id: 'h2',
					wallet:
						'GOTHERAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
					amount: 25,
					placedAt: new Date(NOW - 30_000).toISOString(),
				},
			],
		});
		expect(screen.getByTestId('key-spotlight-highest-bid')).toHaveTextContent(
			'25 XLM'
		);
		expect(screen.getByTestId('key-spotlight-countdown')).toHaveTextContent(
			'2h 0m 0s'
		);
		expect(screen.getByText(/Epoch 7/)).toBeInTheDocument();
		const rows = screen.getByTestId('key-spotlight-history').children;
		expect(rows).toHaveLength(2);
		expect(rows[0]).toHaveTextContent('25 XLM');
	});

	it('shows outbid banner and My Active Bid chip with Increase/Cancel', () => {
		setup({
			myBids: [
				{
					id: 'bid-1',
					slotId: 'slot-1',
					slotLabel: 'Spotlight',
					amount: 20,
					status: 'outbid',
					refundPending: 20,
				},
			],
		});
		expect(
			screen.getByTestId('key-spotlight-outbid-banner')
		).toHaveTextContent(/outbid/i);
		expect(
			screen.getByTestId('key-spotlight-my-active-bid')
		).toHaveTextContent('My Active Bid: 20 XLM');
		fireEvent.click(screen.getByTestId('key-spotlight-cancel'));
		expect(cancelMutate).toHaveBeenCalledWith({
			bidId: 'bid-1',
			slotId: 'slot-1',
		});
	});

	it('opens the Place Bid modal with a fee breakdown', () => {
		setup();
		fireEvent.click(screen.getByTestId('key-spotlight-place-bid'));
		expect(screen.getByTestId('key-spotlight-bid-modal')).toBeInTheDocument();
		fireEvent.change(screen.getByTestId('spotlight-bid-input'), {
			target: { value: '100' },
		});
		expect(screen.getByTestId('spotlight-fee-breakdown')).toHaveTextContent(
			'Protocol fee (2.50%)'
		);
		expect(screen.getByTestId('spotlight-fee-total')).toHaveTextContent(
			'102.5 XLM'
		);
	});
});
