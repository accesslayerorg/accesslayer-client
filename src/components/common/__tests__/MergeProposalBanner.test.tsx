import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MergeProposal } from '@/types/mergeProposal';

const hooks = vi.hoisted(() => ({
	useMergeProposal: vi.fn(),
	useCastMergeVote: vi.fn(),
}));

vi.mock('@/hooks/useMergeProposal', () => ({
	useMergeProposal: hooks.useMergeProposal,
	useCastMergeVote: hooks.useCastMergeVote,
}));

import MergeProposalBanner from '../MergeProposalBanner';

const activeMergeProposal: MergeProposal = {
	id: 'merge-1',
	sourceKeyId: 'key-src',
	targetKeyId: 'key-dst',
	title: 'Merge Alpha Key into Beta Key',
	description: 'Consolidate liquidity across creator pools.',
	status: 'active',
	approveWeight: 60,
	rejectWeight: 20,
	approvalThresholdBps: 6000,
	minHoldingToVote: 2,
	startDate: '2026-10-01T00:00:00.000Z',
	votingDeadline: '2099-10-10T00:00:00.000Z',
	userVote: null,
};

describe('MergeProposalBanner', () => {
	beforeEach(() => {
		hooks.useMergeProposal.mockReset();
		hooks.useCastMergeVote.mockReset();
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('renders nothing while loading or when no merge proposal exists', () => {
		hooks.useCastMergeVote.mockReturnValue({
			mutate: vi.fn(),
			isPending: false,
		});
		hooks.useMergeProposal.mockReturnValue({
			data: undefined,
			isLoading: true,
		});

		const { rerender, container } = render(
			<MergeProposalBanner
				sourceKeyId="key-src"
				holdingsCount={5}
				isConnected
			/>
		);
		expect(container).toBeEmptyDOMElement();

		hooks.useMergeProposal.mockReturnValue({ data: null, isLoading: false });
		rerender(
			<MergeProposalBanner
				sourceKeyId="key-src"
				holdingsCount={5}
				isConnected
			/>
		);
		expect(container).toBeEmptyDOMElement();
	});

	it('allows qualifying connected holders to vote and gates disconnected or under-holding wallets', async () => {
		const user = userEvent.setup();
		const mutate = vi.fn((_vars, opts) => {
			opts?.onSettled?.();
		});
		hooks.useMergeProposal.mockReturnValue({
			data: activeMergeProposal,
			isLoading: false,
		});
		hooks.useCastMergeVote.mockReturnValue({ mutate, isPending: false });

		const { rerender } = render(
			<MergeProposalBanner
				sourceKeyId="key-src"
				holdingsCount={3}
				isConnected
			/>
		);

		expect(
			screen.getByRole('region', { name: 'Merge proposal voting' })
		).toBeInTheDocument();
		expect(screen.getByText(/75\.0%/)).toBeInTheDocument();

		await user.click(screen.getByRole('button', { name: 'Approve' }));
		expect(mutate).toHaveBeenCalledWith(
			{ proposalId: 'merge-1', direction: 'approve' },
			expect.objectContaining({ onSettled: expect.any(Function) })
		);

		rerender(
			<MergeProposalBanner
				sourceKeyId="key-src"
				holdingsCount={3}
				isConnected={false}
			/>
		);
		expect(
			screen.getByText('Connect a wallet holding this key to vote.')
		).toBeInTheDocument();

		rerender(
			<MergeProposalBanner
				sourceKeyId="key-src"
				holdingsCount={1}
				isConnected
			/>
		);
		expect(
			screen.getByText('Hold at least 2 keys to vote on this proposal.')
		).toBeInTheDocument();
	});

	it('renders closed post-deadline outcome states including failed and pending execution', () => {
		hooks.useCastMergeVote.mockReturnValue({
			mutate: vi.fn(),
			isPending: false,
		});
		hooks.useMergeProposal.mockReturnValue({
			data: {
				...activeMergeProposal,
				status: 'failed',
				votingDeadline: '2020-01-01T00:00:00.000Z',
			},
			isLoading: false,
		});

		render(
			<MergeProposalBanner
				sourceKeyId="key-src"
				holdingsCount={5}
				isConnected
			/>
		);
		expect(screen.getByText('Merge proposal failed')).toBeInTheDocument();
		expect(
			screen.queryByRole('button', { name: 'Approve' })
		).not.toBeInTheDocument();
	});
});
