/**
 * Tests for RecentlyViewedSection and RecentlyViewedKeyCard (#1684)
 *
 * Coverage:
 *  - Section hidden when wallet is disconnected
 *  - Section hidden when keys list is empty (even when connected)
 *  - Section visible when connected with keys
 *  - Clears the list on wallet disconnect
 *  - Each card renders the creator name and links to its detail page
 *  - Price display and 24h change badge (positive / negative / absent)
 * Wallet is mocked at the wagmi boundary; store state is set directly.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router';
import RecentlyViewedSection from '@/components/home/RecentlyViewedSection';
import { useRecentlyViewed, type RecentlyViewedKey } from '@/hooks/useRecentlyViewed';
import type { XlmFiatRateQuery } from '@/components/common/xlmFiatRateContext';

// Stub wagmi account hook.
vi.mock('wagmi', () => ({
	useAccount: vi.fn(),
}));

// Stub FiatValue — needs rate context we don't want to wire up.
vi.mock('@/components/common/FiatValue', () => ({
	default: () => null,
}));

// Stub CreatorInitialsAvatar to avoid canvas / image deps.
vi.mock('@/components/common/CreatorInitialsAvatar', async () => {
	const React = await import('react');
	return {
		default: ({ name }: { name: string }) =>
			React.createElement('span', { 'aria-label': name }, name[0]),
	};
});

// Stub ethereum-blockies-base64 so we don't need a real wallet address.
vi.mock('ethereum-blockies-base64', () => ({
	default: () => 'data:image/png;base64,stub',
}));

// Stub IntersectionObserver for scroll-reveal effects.
vi.stubGlobal(
	'IntersectionObserver',
	class {
		observe = vi.fn();
		unobserve = vi.fn();
		disconnect = vi.fn();
		constructor(public cb: IntersectionObserverCallback) {}
	}
);

import * as wagmi from 'wagmi';

function setWallet(isConnected: boolean) {
	vi.mocked(wagmi.useAccount).mockReturnValue({ isConnected } as ReturnType<
		typeof wagmi.useAccount
	>);
}

function makeKey(id: string, partial: Partial<RecentlyViewedKey> = {}): RecentlyViewedKey {
	return {
		id,
		title: `Creator ${id}`,
		price: 0.05,
		priceStroops: 500_000,
		viewedAt: Date.now(),
		walletAddress: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
		...partial,
	};
}

/** Directly set the zustand store state without triggering persistence. */
function seedStore(keys: RecentlyViewedKey[]) {
	useRecentlyViewed.setState({ keys });
}

describe('RecentlyViewedSection (#1684)', () => {
	beforeEach(() => {
		// Reset store between tests.
		useRecentlyViewed.setState({ keys: [] });
		vi.restoreAllMocks();
	});

	it('renders nothing when the wallet is not connected', () => {
		setWallet(false);
		seedStore([makeKey('a')]);
		const { container } = render(
			<MemoryRouter>
				<RecentlyViewedSection />
			</MemoryRouter>
		);
		expect(container.firstChild).toBeNull();
	});

	it('renders nothing when the wallet is connected but no keys have been viewed', () => {
		setWallet(true);
		seedStore([]);
		const { container } = render(
			<MemoryRouter>
				<RecentlyViewedSection />
			</MemoryRouter>
		);
		expect(container.firstChild).toBeNull();
	});

	it('renders the section when wallet is connected and keys are present', () => {
		setWallet(true);
		seedStore([makeKey('a'), makeKey('b')]);
		render(
			<MemoryRouter>
				<RecentlyViewedSection />
			</MemoryRouter>
		);
		expect(screen.getByText('Pick up where')).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /explore keys/i })).toBeInTheDocument();
	});

	it('renders a card for each recently-viewed key', () => {
		setWallet(true);
		seedStore([makeKey('x'), makeKey('y')]);
		render(
			<MemoryRouter>
				<RecentlyViewedSection />
			</MemoryRouter>
		);
		expect(screen.getByTestId('recently-viewed-card-x')).toBeInTheDocument();
		expect(screen.getByTestId('recently-viewed-card-y')).toBeInTheDocument();
	});

	it('each card links to the creator detail page', () => {
		setWallet(true);
		seedStore([makeKey('c1')]);
		render(
			<MemoryRouter>
				<RecentlyViewedSection />
			</MemoryRouter>
		);
		const card = screen.getByTestId('recently-viewed-card-c1');
		expect(card.closest('a')?.getAttribute('href')).toBe('/creator/c1');
	});

	it('displays the creator name inside each card', () => {
		setWallet(true);
		seedStore([makeKey('named', { title: 'Aria Martinez' })]);
		render(
			<MemoryRouter>
				<RecentlyViewedSection />
			</MemoryRouter>
		);
		expect(screen.getByText('Aria Martinez')).toBeInTheDocument();
	});

	it('shows a positive 24h change badge in emerald', () => {
		setWallet(true);
		seedStore([makeKey('up', { change24h: 8.3 })]);
		render(
			<MemoryRouter>
				<RecentlyViewedSection />
			</MemoryRouter>
		);
		const badge = screen.getByText('+8.3%');
		expect(badge).toBeInTheDocument();
		expect(badge.className).toMatch(/emerald/);
	});

	it('shows a negative 24h change badge in red', () => {
		setWallet(true);
		seedStore([makeKey('down', { change24h: -3.5 })]);
		render(
			<MemoryRouter>
				<RecentlyViewedSection />
			</MemoryRouter>
		);
		const badge = screen.getByText('-3.5%');
		expect(badge).toBeInTheDocument();
		expect(badge.className).toMatch(/red/);
	});

	it('omits the change badge when change24h is undefined', () => {
		setWallet(true);
		seedStore([makeKey('flat', { change24h: undefined })]);
		render(
			<MemoryRouter>
				<RecentlyViewedSection />
			</MemoryRouter>
		);
		// No percentage text should appear.
		expect(screen.queryByText(/%/)).not.toBeInTheDocument();
	});

	it('clears the store when the wallet disconnects', () => {
		setWallet(false);
		seedStore([makeKey('stale')]);
		render(
			<MemoryRouter>
				<RecentlyViewedSection />
			</MemoryRouter>
		);
		// After render the effect should have called clear().
		expect(useRecentlyViewed.getState().keys).toHaveLength(0);
	});
});
