import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import RecentBuyerActivityFeed from '../RecentBuyerActivityFeed';

const mockUseKeyTrades = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useKeyTrades', () => ({
	default: (...args: unknown[]) => mockUseKeyTrades(...args),
}));
vi.mock('@/hooks/usePrefersReducedMotion', () => ({
	usePrefersReducedMotion: () => false,
}));

describe('RecentBuyerActivityFeed', () => {
	beforeEach(() => {
		mockUseKeyTrades.mockReset();
	});

	it('renders loading state', () => {
		mockUseKeyTrades.mockReturnValue({
			trades: [],
			newTradeIds: new Set(),
			isLoading: true,
			isFetching: false,
			isError: false,
			refetch: vi.fn(),
		});
		render(<RecentBuyerActivityFeed keyId="k1" />);
		expect(screen.getByLabelText('Loading recent activity')).toBeInTheDocument();
	});

	it('renders error state and retries', () => {
		const refetch = vi.fn();
		mockUseKeyTrades.mockReturnValue({
			trades: [],
			newTradeIds: new Set(),
			isLoading: false,
			isFetching: false,
			isError: true,
			refetch,
		});
		render(<RecentBuyerActivityFeed keyId="k1" />);
		fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
		expect(refetch).toHaveBeenCalled();
	});

	it('renders empty state', () => {
		mockUseKeyTrades.mockReturnValue({
			trades: [],
			newTradeIds: new Set(),
			isLoading: false,
			isFetching: false,
			isError: false,
			refetch: vi.fn(),
		});
		render(<RecentBuyerActivityFeed keyId="k1" />);
		expect(screen.getByTestId('key-activity-empty')).toHaveTextContent('No recent activity');
	});

	it('renders trades and marks new ones', () => {
		mockUseKeyTrades.mockReturnValue({
			trades: [
				{
					id: 't1',
					type: 'buy',
					walletAddress: 'GABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890',
					quantity: 2,
					timestamp: Date.now() - 60_000,
				},
				{
					id: 't2',
					type: 'sell',
					walletAddress: 'GZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZ',
					quantity: 1,
					timestamp: Date.now() - 120_000,
				},
			],
			newTradeIds: new Set(['t1']),
			isLoading: false,
			isFetching: true,
			isError: false,
			refetch: vi.fn(),
		});

		render(<RecentBuyerActivityFeed keyId="k1" />);
		expect(screen.getByTestId('key-activity-feed')).toBeInTheDocument();
		expect(screen.getByText('Live')).toBeInTheDocument();
		expect(screen.getByTestId('key-trade-t1')).toHaveAttribute('data-new-trade', 'true');
		expect(screen.getByTestId('key-trade-t2')).toHaveAttribute('data-new-trade', 'false');
		expect(screen.getByText(/Buy · 2 keys/)).toBeInTheDocument();
		expect(screen.getByText(/Sell · 1 key/)).toBeInTheDocument();
	});
});
