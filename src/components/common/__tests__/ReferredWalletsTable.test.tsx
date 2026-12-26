import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ReferredWalletsTable from '../ReferredWalletsTable';
import type { ReferredWallet } from '@/services/referral.service';

vi.mock('@/utils/referral.utils', () => ({
	describeReferredWalletStatus: (wallet: ReferredWallet) =>
		wallet.status === 'rewarded' ? 'Rewarded' : wallet.status,
}));

const wallets: ReferredWallet[] = [
	{
		address: 'GABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890ABCDEFGHIJKLMNOPQRSTUV',
		displayName: 'alice.stellar',
		joinedAt: '2026-01-02T00:00:00Z',
		status: 'rewarded',
		firstTradeAt: '2026-01-03T00:00:00Z',
		rewardXlm: 12.5,
	},
	{
		address: 'GBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
		displayName: null,
		joinedAt: '2026-01-04T00:00:00Z',
		status: 'joined',
		firstTradeAt: null,
		rewardXlm: 0,
	},
];

describe('ReferredWalletsTable', () => {
	it('renders loading skeleton', () => {
		render(<ReferredWalletsTable wallets={[]} isLoading />);
		expect(screen.getByTestId('referred-wallets-skeleton')).toBeInTheDocument();
	});

	it('renders error state', () => {
		render(<ReferredWalletsTable wallets={[]} isError />);
		expect(screen.getByRole('alert')).toHaveTextContent(
			"We couldn't load your referred wallets. Please refresh and try again."
		);
	});

	it('renders empty state', () => {
		render(<ReferredWalletsTable wallets={[]} />);
		expect(screen.getByTestId('referred-wallets-empty')).toHaveTextContent(
			'No referred wallets yet.'
		);
	});

	it('renders rows and handles load more', () => {
		const onLoadMore = vi.fn();
		render(
			<ReferredWalletsTable
				wallets={wallets}
				hasNextPage
				onLoadMore={onLoadMore}
			/>
		);

		expect(screen.getByTestId('referred-wallets-table')).toBeInTheDocument();
		const rows = screen.getAllByTestId('referred-wallet-row');
		expect(rows).toHaveLength(2);
		expect(screen.getByText('alice.stellar')).toHaveAttribute(
			'href',
			expect.stringContaining('stellar.expert')
		);
		expect(rows[0]).toHaveTextContent('Yes');
		expect(rows[0]).toHaveTextContent('Rewarded');
		expect(rows[1]).toHaveTextContent('Not yet');

		fireEvent.click(screen.getByTestId('referred-wallets-load-more'));
		expect(onLoadMore).toHaveBeenCalledTimes(1);
	});

	it('disables load more while fetching next page', () => {
		render(
			<ReferredWalletsTable
				wallets={wallets}
				hasNextPage
				isFetchingNextPage
				onLoadMore={vi.fn()}
			/>
		);
		expect(screen.getByRole('button', { name: 'Loading…' })).toBeDisabled();
	});
});
