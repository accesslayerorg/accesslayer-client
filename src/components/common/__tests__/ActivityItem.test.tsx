import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import ActivityItem from '../ActivityItem';
import type { WalletActivityTrade } from '@/services/walletActivity.service';

const TX_HASH =
	'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';

function renderItem(overrides: Partial<WalletActivityTrade>) {
	render(
		<ActivityItem
			entry={{
				id: 'tx-1',
				type: 'buy',
				creatorId: 'key-1',
				creatorHandle: '@ada',
				timestamp: Date.now() - 5 * 60_000,
				txHash: TX_HASH,
				status: 'completed',
				...overrides,
			}}
		/>
	);
	return screen.getByTestId('activity-item-tx-1');
}

describe('ActivityItem (#1628)', () => {
	afterEach(cleanup);

	it.each([
		['buy', { amount: 2, price: 1.5 }, 'Buy', ['2 keys', '1.5000 XLM / key']],
		[
			'sell',
			{ amount: 1, price: 0.25 },
			'Sell',
			['1 key', '0.2500 XLM / key'],
		],
		['stake', { amount: 3 }, 'Stake', ['3 keys']],
		['unstake', { amount: 1 }, 'Unstake', ['1 key']],
		['claim', { price: 4.2 }, 'Claim Reward', ['4.2000 XLM']],
		[
			'governance_vote',
			{ proposalId: '42', voteChoice: 'for' },
			'Governance Vote',
			['Proposal 42', '✓ For'],
		],
	] as const)('renders a %s event', (type, fields, label, details) => {
		const item = renderItem({ type, ...fields });
		expect(item).toHaveTextContent('@ada');
		expect(screen.getByText(label)).toBeInTheDocument();
		for (const detail of details) expect(item).toHaveTextContent(detail);
	});

	it.each([
		['against', '✗ Against'],
		['abstain', '— Abstain'],
	] as const)('labels a vote %s', (voteChoice, label) => {
		expect(
			renderItem({ type: 'governance_vote', voteChoice })
		).toHaveTextContent(label);
	});

	it('leaves out details that are missing from the entry', () => {
		const item = renderItem({ type: 'buy' });
		expect(item).not.toHaveTextContent('XLM');
		expect(item).not.toHaveTextContent(/undefined|NaN/);
	});

	it('shows a relative time and a safe explorer link', () => {
		expect(renderItem({})).toHaveTextContent(/5 min/);
		const link = screen.getByRole('link', {
			name: /view transaction .* on stellar expert/i,
		});
		expect(link).toHaveAttribute('href', expect.stringContaining(TX_HASH));
		expect(link).toHaveAttribute('target', '_blank');
		expect(link).toHaveAttribute('rel', 'noopener noreferrer');
	});
});
