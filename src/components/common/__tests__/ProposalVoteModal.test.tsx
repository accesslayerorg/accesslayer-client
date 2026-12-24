import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Proposal } from '@/types/governance';

const mocks = vi.hoisted(() => ({
	castVote: vi.fn(),
	toastSuccess: vi.fn(),
	toastError: vi.fn(),
}));

vi.mock('@/services/governanceContract.service', () => ({
	governanceContractService: {
		cast_vote: mocks.castVote,
	},
}));

vi.mock('@/utils/toast.util', () => ({
	default: {
		success: mocks.toastSuccess,
		error: mocks.toastError,
		message: vi.fn(),
	},
}));

import { ProposalVoteModal } from '../ProposalVoteModal';

const proposal: Proposal = {
	id: 'proposal-55',
	creatorId: 'creator-1',
	title: 'Reduce protocol fee',
	description: 'Lower fee by 10 bps.',
	status: 'active',
	quorumBps: 4000,
	totalCirculatingSupply: 1000,
	totalVotingWeight: 200,
	startDate: '2026-10-01T00:00:00.000Z',
	endDate: '2026-10-20T00:00:00.000Z',
	forVotes: 150,
	againstVotes: 50,
	abstainVotes: 0,
};

describe('ProposalVoteModal', () => {
	beforeEach(() => {
		mocks.castVote.mockReset();
		mocks.toastSuccess.mockReset();
		mocks.toastError.mockReset();
	});

	it('renders nothing when proposal is null and disables submission when voteWeight is zero', () => {
		const { rerender, container } = render(
			<ProposalVoteModal
				open
				onOpenChange={vi.fn()}
				proposal={null}
				voteWeight={10}
			/>
		);
		expect(container).toBeEmptyDOMElement();

		rerender(
			<ProposalVoteModal
				open
				onOpenChange={vi.fn()}
				proposal={proposal}
				voteWeight={0}
			/>
		);
		expect(
			screen.getByRole('button', { name: 'Submit Vote' })
		).toBeDisabled();
	});

	it('toggles Against vote, submits to governanceContractService, and handles contract failure', async () => {
		const user = userEvent.setup();
		const onOpenChange = vi.fn();
		const onVoteSubmitted = vi.fn();
		mocks.castVote.mockResolvedValueOnce(undefined);

		render(
			<ProposalVoteModal
				open
				onOpenChange={onOpenChange}
				proposal={proposal}
				voterAddress="GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
				voteWeight={25}
				onVoteSubmitted={onVoteSubmitted}
			/>
		);

		expect(
			screen.getByRole('heading', { name: 'Cast Vote: Reduce protocol fee' })
		).toBeInTheDocument();

		await user.click(screen.getByRole('button', { name: 'Against' }));
		await user.click(screen.getByRole('button', { name: 'Submit Vote' }));

		await waitFor(() => {
			expect(mocks.castVote).toHaveBeenCalledWith({
				proposalId: 'proposal-55',
				voter: 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',
				support: false,
				weight: 25,
			});
		});
		expect(onVoteSubmitted).toHaveBeenCalledWith({
			proposalId: 'proposal-55',
			support: false,
			direction: 'against',
			weight: 25,
		});
		expect(mocks.toastSuccess).toHaveBeenCalledTimes(1);
		expect(onOpenChange).toHaveBeenCalledWith(false);

		mocks.castVote.mockRejectedValueOnce(
			new Error('Wallet rejected signature')
		);
		await user.click(screen.getByRole('button', { name: 'Submit Vote' }));
		await waitFor(() => {
			expect(mocks.toastError).toHaveBeenCalledWith(
				'Wallet rejected signature'
			);
		});
	});
});
