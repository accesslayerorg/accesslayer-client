/**
 * Tests for ActivityFeed (#1684)
 *
 * Coverage: loading skeleton, empty state (hidden), populated rows,
 * buy/sell label distinction, link targets, and accessible loading label.
 * Network is mocked at the module boundary via useRecentActivity.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import ActivityFeed from '@/components/home/ActivityFeed';
import * as useRecentActivityModule from '@/hooks/useRecentActivity';
import type { GlobalActivityTrade } from '@/services/globalActivity.service';

// Stub out IntersectionObserver so the scroll-reveal effect doesn't throw.
vi.stubGlobal(
	'IntersectionObserver',
	class {
		observe = vi.fn();
		unobserve = vi.fn();
		disconnect = vi.fn();
		constructor(public cb: IntersectionObserverCallback) {}
	}
);

function mockActivity(
	overrides: Partial<ReturnType<typeof useRecentActivityModule.useRecentActivity>>
) {
	vi.spyOn(useRecentActivityModule, 'useRecentActivity').mockReturnValue({
		trades: [],
		isLoading: false,
		isError: false,
		error: null,
		refetch: vi.fn(),
		...overrides,
	});
}

function makeTrade(
	id: string,
	partial: Partial<GlobalActivityTrade> = {}
): GlobalActivityTrade {
	return {
		id,
		walletAddress: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
		type: 'buy',
		creatorName: `Creator ${id}`,
		creatorId: `creator-${id}`,
		quantity: 2,
		timestamp: Date.now() - 1000 * 60 * 5,
		...partial,
	};
}

describe('ActivityFeed (home, #1684)', () => {
	it('renders nothing when not loading and trades list is empty', () => {
		mockActivity({ trades: [], isLoading: false });
		const { container } = render(
			<MemoryRouter>
				<ActivityFeed />
			</MemoryRouter>
		);
		expect(container.firstChild).toBeNull();
	});

	it('shows an accessible loading skeleton while the query is in flight', () => {
		mockActivity({ trades: [], isLoading: true });
		render(
			<MemoryRouter>
				<ActivityFeed />
			</MemoryRouter>
		);
		// The skeleton list carries role="status" and an accessible label.
		expect(screen.getByRole('status')).toBeInTheDocument();
		expect(screen.getByLabelText('Loading recent activity')).toBeInTheDocument();
	});

	it('renders a row for every returned trade when data loads', () => {
		const trades = [makeTrade('a'), makeTrade('b'), makeTrade('c')];
		mockActivity({ trades, isLoading: false });
		render(
			<MemoryRouter>
				<ActivityFeed />
			</MemoryRouter>
		);
		// Each trade renders its creator name as a link.
		expect(screen.getByText('Creator a')).toBeInTheDocument();
		expect(screen.getByText('Creator b')).toBeInTheDocument();
		expect(screen.getByText('Creator c')).toBeInTheDocument();
	});

	it('shows "Bought" for buy trades and "Sold" for sell trades', () => {
		const trades = [
			makeTrade('buy-trade', { type: 'buy' }),
			makeTrade('sell-trade', { type: 'sell' }),
		];
		mockActivity({ trades, isLoading: false });
		render(
			<MemoryRouter>
				<ActivityFeed />
			</MemoryRouter>
		);
		expect(screen.getByText('Bought')).toBeInTheDocument();
		expect(screen.getByText('Sold')).toBeInTheDocument();
	});

	it('truncates the wallet address to first-6…last-4 format', () => {
		const wallet = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
		mockActivity({ trades: [makeTrade('w', { walletAddress: wallet })], isLoading: false });
		render(
			<MemoryRouter>
				<ActivityFeed />
			</MemoryRouter>
		);
		// First 6 chars + last 4 chars with ellipsis.
		expect(screen.getByText(`${wallet.slice(0, 6)}...${wallet.slice(-4)}`)).toBeInTheDocument();
	});

	it('links each creator name to its detail page', () => {
		const trades = [makeTrade('x', { creatorId: 'creator-x', creatorName: 'Alice' })];
		mockActivity({ trades, isLoading: false });
		render(
			<MemoryRouter>
				<ActivityFeed />
			</MemoryRouter>
		);
		const link = screen.getByRole('link', { name: 'Alice' });
		expect(link).toHaveAttribute('href', '/creator/creator-x');
	});

	it('displays the quantity for each trade row', () => {
		mockActivity({ trades: [makeTrade('q', { quantity: 7 })], isLoading: false });
		render(
			<MemoryRouter>
				<ActivityFeed />
			</MemoryRouter>
		);
		expect(screen.getByText('7')).toBeInTheDocument();
	});
});
