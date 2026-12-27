import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import VotedHistorySection from '@/components/governance/VotedHistorySection';
import type { VotedProposal } from '@/types/governance';

const baseProposal: VotedProposal['proposal'] = {
	id: 'proposal-1',
	creatorId: 'creator-1',
	title: 'Raise the protocol limit',
	description: 'Description',
	status: 'passed',
	outcome: 'passed',
	quorumBps: 4000,
	totalCirculatingSupply: 100,
	totalVotingWeight: 80,
	startDate: '2026-01-01T00:00:00.000Z',
	endDate: '2026-01-02T00:00:00.000Z',
	forVotes: 60,
	againstVotes: 20,
	abstainVotes: 0,
};

const items: VotedProposal[] = [
	{
		proposal: baseProposal,
		vote: {
			id: 'vote-1',
			voter: 'GTEST',
			weight: 12,
			direction: 'for',
			timestamp: '2026-01-02T00:00:00.000Z',
		},
		outcome: 'passed',
		won: true,
	},
	{
		proposal: {
			...baseProposal,
			id: 'proposal-2',
			title: 'Pending change',
			status: 'active',
			outcome: undefined,
		},
		vote: {
			id: 'vote-2',
			voter: 'GTEST',
			weight: 5,
			direction: 'against',
			timestamp: '2026-01-03T00:00:00.000Z',
		},
		outcome: 'pending',
		won: null,
	},
];

function renderSection() {
	return render(
		<MemoryRouter>
			<VotedHistorySection items={items} isConnected />
		</MemoryRouter>
	);
}

describe('VotedHistorySection', () => {
	it('shows choice, exact weight, outcome, and won indicator', () => {
		renderSection();

		expect(screen.getByTestId('voted-history-list')).toBeInTheDocument();
		expect(screen.getByText('Raise the protocol limit')).toBeInTheDocument();
		expect(screen.getAllByText('Choice:')).toHaveLength(2);
		expect(screen.getByText('12')).toBeInTheDocument();
		expect(screen.getByText('Won')).toBeInTheDocument();
		expect(screen.getAllByText('Pending')).toHaveLength(2);
		expect(screen.queryByText('Lost')).not.toBeInTheDocument();
	});

	it('filters entries by outcome', async () => {
		renderSection();
		await screen.getByTestId('voted-history-filter-pending').click();

		expect(
			screen.queryByTestId('voted-history-item-proposal-1')
		).not.toBeInTheDocument();
		expect(
			screen.getByTestId('voted-history-item-proposal-2')
		).toBeInTheDocument();
	});
});
