import { beforeEach, describe, expect, it, vi } from 'vitest';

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

import { ApiError } from '../api.service';
import { mergeProposalService } from '../mergeProposal.service';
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

const PROPOSAL: MergeProposal = {
	id: 'prop-1',
	sourceKeyId: 'key-source',
	targetKeyId: 'key-target',
	targetKeyName: 'Apex',
	title: 'Merge Nova into Apex',
	description: 'Combine both creator keys into a single liquidity pool.',
	status: 'active',
	approveWeight: 120,
	rejectWeight: 30,
	approvalThresholdBps: 6000,
	minHoldingToVote: 1,
	startDate: '2026-12-15T00:00:00.000Z',
	votingDeadline: '2099-01-01T00:00:00.000Z',
	userVote: null,
};

beforeEach(() => {
	mockGet.mockReset();
	mockPost.mockReset();
});

describe('mergeProposalService.getMergeProposal', () => {
	it('fetches the active proposal for a source key', async () => {
		mockGet.mockResolvedValueOnce(ok(PROPOSAL));

		await expect(
			mergeProposalService.getMergeProposal('key-source')
		).resolves.toEqual(PROPOSAL);
		expect(mockGet).toHaveBeenCalledWith('/keys/key-source/merge-proposal');
	});

	it('returns null when no proposal exists', async () => {
		mockGet.mockResolvedValueOnce(ok(null));

		await expect(
			mergeProposalService.getMergeProposal('key-source')
		).resolves.toBeNull();
	});

	it('throws ApiError for a missing source key', async () => {
		mockGet.mockRejectedValueOnce(axiosError(404, 'Key not found'));

		await expect(
			mergeProposalService.getMergeProposal('missing')
		).rejects.toMatchObject({ name: 'ApiError', status: 404 });
	});

	it('throws ApiError when the server fails', async () => {
		mockGet.mockRejectedValueOnce(axiosError(503, 'Governance indexer down'));

		const error = await mergeProposalService
			.getMergeProposal('key-source')
			.catch((err: unknown) => err);

		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({ status: 503 });
	});
});

describe('mergeProposalService.castVote', () => {
	it('casts an approve vote and returns the updated proposal', async () => {
		const updated: MergeProposal = {
			...PROPOSAL,
			userVote: 'approve',
			approveWeight: 121,
		};
		mockPost.mockResolvedValueOnce(
			ok({ proposal: updated, direction: 'approve' })
		);

		await expect(
			mergeProposalService.castVote('prop-1', 'approve')
		).resolves.toEqual({ proposal: updated, direction: 'approve' });
		expect(mockPost).toHaveBeenCalledWith('/keys/merge-proposals/prop-1/votes', {
			direction: 'approve',
		});
	});

	it('casts a reject vote with the reject payload', async () => {
		const updated: MergeProposal = {
			...PROPOSAL,
			userVote: 'reject',
			rejectWeight: 31,
		};
		mockPost.mockResolvedValueOnce(
			ok({ proposal: updated, direction: 'reject' })
		);

		await expect(
			mergeProposalService.castVote('prop-1', 'reject')
		).resolves.toEqual({ proposal: updated, direction: 'reject' });
		expect(mockPost).toHaveBeenCalledWith('/keys/merge-proposals/prop-1/votes', {
			direction: 'reject',
		});
	});

	it('throws ApiError when the wallet does not hold enough keys', async () => {
		mockPost.mockRejectedValueOnce(axiosError(403, 'Not enough source keys'));

		await expect(
			mergeProposalService.castVote('prop-1', 'approve')
		).rejects.toMatchObject({
			name: 'ApiError',
			status: 403,
			message: 'Not enough source keys',
		});
	});

	it('throws ApiError when voting is closed', async () => {
		mockPost.mockRejectedValueOnce(axiosError(409, 'Voting has closed'));

		await expect(
			mergeProposalService.castVote('prop-1', 'reject')
		).rejects.toMatchObject({ status: 409, message: 'Voting has closed' });
	});
});
