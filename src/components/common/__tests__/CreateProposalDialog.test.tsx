import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Proposal } from '@/types/governance';

const hooks = vi.hoisted(() => ({
	useCreateProposalMutation: vi.fn(),
}));

vi.mock('@/hooks/useGovernanceProposals', () => ({
	useCreateProposalMutation: hooks.useCreateProposalMutation,
}));

import { CreateProposalDialog } from '../CreateProposalDialog';

const createdProposal: Proposal = {
	id: 'proposal-99',
	creatorId: 'creator-1',
	title: 'Raise quorum to 60%',
	description: 'Protect treasury against low-turnout votes.',
	status: 'active',
	quorumBps: 6000,
	totalCirculatingSupply: 1000,
	totalVotingWeight: 0,
	startDate: '2026-10-01T00:00:00.000Z',
	endDate: '2026-10-15',
	forVotes: 0,
	againstVotes: 0,
	abstainVotes: 0,
};

describe('CreateProposalDialog', () => {
	beforeEach(() => {
		hooks.useCreateProposalMutation.mockReset();
	});

	it('opens via trigger, submits trimmed fields through mutation, and closes on success', async () => {
		const user = userEvent.setup();
		const mutateAsync = vi.fn().mockResolvedValue(createdProposal);
		const onSuccess = vi.fn();
		hooks.useCreateProposalMutation.mockReturnValue({
			mutateAsync,
			mutate: vi.fn(),
			isPending: false,
		});

		render(
			<CreateProposalDialog
				creatorId="creator-1"
				onSuccess={onSuccess}
				trigger={<button type="button">New Proposal</button>}
			/>
		);

		await user.click(screen.getByRole('button', { name: 'New Proposal' }));
		expect(
			screen.getByRole('heading', { name: 'Create Proposal' })
		).toBeInTheDocument();

		await user.type(
			screen.getByLabelText('Title'),
			'  Raise quorum to 60%  '
		);
		await user.type(
			screen.getByLabelText('Description'),
			'  Protect treasury against low-turnout votes.  '
		);
		await user.type(screen.getByLabelText('Voting end date'), '2026-10-15');
		await user.click(screen.getByRole('button', { name: 'Submit Proposal' }));

		expect(mutateAsync).toHaveBeenCalledWith({
			title: 'Raise quorum to 60%',
			description: 'Protect treasury against low-turnout votes.',
			endDate: '2026-10-15',
		});
		expect(onSuccess).toHaveBeenCalledWith(createdProposal);
	});

	it('displays an accessible error alert on mutation failure and disables buttons while pending', async () => {
		const user = userEvent.setup();
		const mutateAsync = vi
			.fn()
			.mockRejectedValue(new Error('Horizon RPC rejected proposal'));
		hooks.useCreateProposalMutation.mockReturnValue({
			mutateAsync,
			mutate: vi.fn(),
			isPending: false,
		});

		const { rerender } = render(<CreateProposalDialog defaultOpen />);

		await user.type(screen.getByLabelText('Title'), 'Broken Proposal');
		await user.type(
			screen.getByLabelText('Description'),
			'Will fail upstream'
		);
		await user.type(screen.getByLabelText('Voting end date'), '2026-11-01');
		await user.click(screen.getByRole('button', { name: 'Submit Proposal' }));

		expect(await screen.findByRole('alert')).toHaveTextContent(
			'Horizon RPC rejected proposal'
		);

		hooks.useCreateProposalMutation.mockReturnValue({
			mutateAsync,
			mutate: vi.fn(),
			isPending: true,
		});
		rerender(<CreateProposalDialog defaultOpen />);
		expect(
			screen.getByRole('button', { name: 'Submitting…' })
		).toBeDisabled();
		expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
	});
});
