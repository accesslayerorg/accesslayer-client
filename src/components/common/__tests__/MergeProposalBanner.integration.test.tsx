import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const { mockGet, mockPost } = vi.hoisted(() => ({
	mockGet: vi.fn(),
	mockPost: vi.fn(),
}));

vi.mock('axios', () => ({
	default: {
		create: vi.fn(() => ({
			get: mockGet,
			post: mockPost,
			interceptors: {
				request: { use: vi.fn() },
				response: { use: vi.fn() },
			},
		})),
		isAxiosError: (err: unknown): boolean =>
			err !== null &&
			typeof err === 'object' &&
			(err as Record<string, unknown>).isAxiosError === true,
	},
}));

vi.mock('@/utils/toast.util', () => ({
	default: { error: vi.fn(), success: vi.fn() },
}));

import MergeProposalBanner from '../MergeProposalBanner';
import showToast from '@/utils/toast.util';
import type { MergeProposal } from '@/types/mergeProposal';

function ok<T>(data: T) {
	return { data: { success: true, data, message: 'ok' } };
}

function axiosError(status: number, message: string) {
	return {
		isAxiosError: true,
		response: { status, data: { success: false, message } },
		config: {},
		message,
	};
}

function makeProposal(overrides: Partial<MergeProposal> = {}): MergeProposal {
	return {
		id: 'prop-1',
		sourceKeyId: 'key-source',
		targetKeyId: 'key-target',
		targetKeyName: 'Apex',
		title: 'Merge Nova into Apex',
		description: 'Combine both creator keys into one liquidity pool.',
		status: 'active',
		approveWeight: 120,
		rejectWeight: 30,
		approvalThresholdBps: 6000,
		minHoldingToVote: 1,
		startDate: '2026-12-15T00:00:00.000Z',
		votingDeadline: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
		userVote: null,
		...overrides,
	};
}

function renderBanner(overrides: { holdingsCount?: number; isConnected?: boolean } = {}) {
	return render(
		<MergeProposalBanner
			sourceKeyId="key-source"
			holdingsCount={overrides.holdingsCount ?? 5}
			isConnected={overrides.isConnected ?? true}
		/>
	);
}

beforeEach(() => {
	mockGet.mockReset();
	mockPost.mockReset();
	vi.mocked(showToast.error).mockReset();
	vi.mocked(showToast.success).mockReset();
});

describe('MergeProposalBanner with mergeProposalService', () => {
	it('renders the proposal, tally and accessible vote buttons with real data', async () => {
		mockGet.mockResolvedValue(ok(makeProposal()));

		renderBanner();

		expect(
			await screen.findByRole('heading', { name: 'Merge Nova into Apex' })
		).toBeInTheDocument();
		expect(
			screen.getByText('Combine both creator keys into one liquidity pool.')
		).toBeInTheDocument();
		expect(screen.getByText(/approval · 60% required/)).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled();
		expect(screen.getByRole('button', { name: 'Reject' })).toBeEnabled();
		expect(mockGet).toHaveBeenCalledWith('/keys/key-source/merge-proposal');
	});

	it('submits an approve vote to the merge-proposal votes endpoint', async () => {
		const user = userEvent.setup();
		const updated = makeProposal({ approveWeight: 121, userVote: 'approve' });
		mockGet.mockResolvedValue(ok(makeProposal()));
		mockPost.mockResolvedValue(ok({ proposal: updated, direction: 'approve' }));

		renderBanner();
		const approve = await screen.findByRole('button', { name: 'Approve' });
		mockGet.mockResolvedValue(ok(updated));
		await user.click(approve);

		await waitFor(() =>
			expect(mockPost).toHaveBeenCalledWith(
				'/keys/merge-proposals/prop-1/votes',
				{ direction: 'approve' }
			)
		);
		await waitFor(() =>
			expect(showToast.success).toHaveBeenCalledWith(
				'Vote to approve the merge submitted'
			)
		);
	});

	it('shows the voting gate for a wallet that does not hold enough keys', async () => {
		mockGet.mockResolvedValue(ok(makeProposal({ minHoldingToVote: 10 })));

		renderBanner({ holdingsCount: 2 });

		expect(
			await screen.findByText('Hold at least 10 keys to vote on this proposal.')
		).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
	});

	it('surfaces a rejected vote as an error toast and keeps the previous tally', async () => {
		const user = userEvent.setup();
		mockGet.mockResolvedValue(ok(makeProposal()));
		mockPost.mockRejectedValueOnce(axiosError(403, 'Not enough source keys'));

		renderBanner();
		const reject = await screen.findByRole('button', { name: 'Reject' });
		await user.click(reject);

		await waitFor(() =>
			expect(showToast.error).toHaveBeenCalledWith('Not enough source keys')
		);
		expect(screen.getByText('80.0%')).toBeInTheDocument();
	});

	it('renders nothing while loading and when no proposal exists', async () => {
		let resolveGet: ((value: unknown) => void) | undefined;
		mockGet.mockImplementationOnce(
			() =>
				new Promise(resolve => {
					resolveGet = resolve;
				})
		);

		const { unmount } = renderBanner();
		expect(
			screen.queryByRole('heading', { name: 'Merge Nova into Apex' })
		).not.toBeInTheDocument();

		resolveGet?.(ok(null));
		await waitFor(() =>
			expect(
				screen.queryByRole('heading', { name: 'Merge Nova into Apex' })
			).not.toBeInTheDocument()
		);
		unmount();
	});
});
