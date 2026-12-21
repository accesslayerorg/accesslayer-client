import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDeferred, renderHookWithProviders } from '@/test';
import {
	useAcceptAtomicSwapProposal,
	useAtomicSwapHistory,
	useAtomicSwapProposal,
	useCancelAtomicSwapProposal,
	useCreateAtomicSwapProposal,
	useUserAtomicSwapProposals,
} from '@/hooks/useAtomicSwap';
import { queryKeys } from '@/lib/queryKeys';
import type { AtomicSwapProposal, SwapHistoryEntry } from '@/types/atomicSwap';

const mocks = vi.hoisted(() => ({
	createAtomicSwapProposal: vi.fn(),
	fetchAtomicSwapProposal: vi.fn(),
	acceptAtomicSwapProposal: vi.fn(),
	cancelAtomicSwapProposal: vi.fn(),
	fetchUserAtomicSwapProposals: vi.fn(),
	fetchAtomicSwapHistory: vi.fn(),
	toastSuccess: vi.fn(),
	toastError: vi.fn(),
	toastTransactionSuccess: vi.fn(),
}));

vi.mock('@/services/atomicSwap.service', () => ({
	createAtomicSwapProposal: mocks.createAtomicSwapProposal,
	fetchAtomicSwapProposal: mocks.fetchAtomicSwapProposal,
	acceptAtomicSwapProposal: mocks.acceptAtomicSwapProposal,
	cancelAtomicSwapProposal: mocks.cancelAtomicSwapProposal,
	fetchUserAtomicSwapProposals: mocks.fetchUserAtomicSwapProposals,
	fetchAtomicSwapHistory: mocks.fetchAtomicSwapHistory,
}));

vi.mock('@/utils/toast.util', () => ({
	default: {
		success: mocks.toastSuccess,
		error: mocks.toastError,
		transactionSuccess: mocks.toastTransactionSuccess,
		message: vi.fn(),
		loading: vi.fn(),
	},
}));

const ADDRESS = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
const PROPOSAL_ID = 'swap_1';

function makeProposal(
	overrides: Partial<AtomicSwapProposal> = {}
): AtomicSwapProposal {
	return {
		id: PROPOSAL_ID,
		proposer: 'Alice',
		proposerAddress: ADDRESS,
		offeredKeyId: 'key-a',
		offeredKeyName: 'Key A',
		offeredAmount: 2,
		desiredKeyId: 'key-b',
		desiredKeyName: 'Key B',
		desiredAmount: 1,
		status: 'pending',
		createdAt: 1_700_000_000_000,
		expiresAt: 4_000_000_000_000,
		...overrides,
	};
}

const HISTORY_ENTRY: SwapHistoryEntry = {
	id: 'swap_hist_1',
	type: 'atomic-swap',
	proposer: 'Alice',
	proposerAddress: ADDRESS,
	counterparty: 'Bob',
	counterpartyAddress: 'GBOB',
	offeredKeyId: 'key-a',
	offeredKeyName: 'Key A',
	offeredAmount: 2,
	receivedKeyId: 'key-b',
	receivedKeyName: 'Key B',
	receivedAmount: 1,
	timestamp: 1_700_000_000_000,
	transactionHash: '0xtx',
	status: 'completed',
};

describe('atomic swap hooks (#1568)', () => {
	beforeEach(() => {
		mocks.createAtomicSwapProposal.mockReset();
		mocks.fetchAtomicSwapProposal.mockReset();
		mocks.acceptAtomicSwapProposal.mockReset();
		mocks.cancelAtomicSwapProposal.mockReset();
		mocks.fetchUserAtomicSwapProposals.mockReset();
		mocks.fetchAtomicSwapHistory.mockReset();
		mocks.toastSuccess.mockReset();
		mocks.toastError.mockReset();
		mocks.toastTransactionSuccess.mockReset();
	});

	describe('useCreateAtomicSwapProposal', () => {
		const params = {
			proposerAddress: ADDRESS,
			offeredKeyId: 'key-a',
			offeredKeyName: 'Key A',
			offeredAmount: 2,
			desiredKeyId: 'key-b',
			desiredKeyName: 'Key B',
			desiredAmount: 1,
		};

		it('creates a proposal, invalidates caches and shows a success toast', async () => {
			const proposal = makeProposal();
			mocks.createAtomicSwapProposal.mockResolvedValue(proposal);

			const { result, queryClient } = renderHookWithProviders(() =>
				useCreateAtomicSwapProposal(ADDRESS)
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await result.current.mutateAsync(params);
			});

			expect(mocks.createAtomicSwapProposal).toHaveBeenCalledWith(params);
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.wallet.holdings(ADDRESS),
			});
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: ['atomic-swap', 'proposals', ADDRESS],
			});
			expect(mocks.toastSuccess).toHaveBeenCalledWith('Proposal created');
		});

		it('shows an error toast on failure and falls back for non-Error values', async () => {
			mocks.createAtomicSwapProposal.mockRejectedValue(
				new Error('Expiry must be in the future')
			);

			const { result, queryClient } = renderHookWithProviders(() =>
				useCreateAtomicSwapProposal(ADDRESS)
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await expect(result.current.mutateAsync(params)).rejects.toThrow(
					'Expiry must be in the future'
				);
			});
			expect(mocks.toastError).toHaveBeenLastCalledWith(
				'Expiry must be in the future'
			);
			expect(invalidateSpy).not.toHaveBeenCalled();

			mocks.createAtomicSwapProposal.mockRejectedValue('offline');
			await act(async () => {
				await expect(result.current.mutateAsync(params)).rejects.toBe(
					'offline'
				);
			});
			expect(mocks.toastError).toHaveBeenLastCalledWith(
				'Failed to create proposal'
			);
		});

		it('exposes the pending state and prevents duplicate submissions', async () => {
			const deferred = createDeferred<AtomicSwapProposal>();
			mocks.createAtomicSwapProposal.mockReturnValue(deferred.promise);

			const { result } = renderHookWithProviders(() =>
				useCreateAtomicSwapProposal(ADDRESS)
			);

			act(() => {
				result.current.mutate(params);
			});
			await waitFor(() => expect(result.current.isPending).toBe(true));

			act(() => {
				result.current.mutate(params);
			});
			expect(mocks.createAtomicSwapProposal).toHaveBeenCalledTimes(1);

			await act(async () => {
				deferred.resolve(makeProposal());
				await deferred.promise;
			});
			await waitFor(() => expect(result.current.isPending).toBe(false));
		});
	});

	describe('useAtomicSwapProposal', () => {
		it('fetches the proposal under the proposal query key', async () => {
			const proposal = makeProposal();
			mocks.fetchAtomicSwapProposal.mockResolvedValue(proposal);

			const { result, queryClient } = renderHookWithProviders(() =>
				useAtomicSwapProposal(PROPOSAL_ID)
			);

			await waitFor(() => expect(result.current.isSuccess).toBe(true));

			expect(mocks.fetchAtomicSwapProposal).toHaveBeenCalledWith({
				proposalId: PROPOSAL_ID,
			});
			expect(
				queryClient.getQueryData(queryKeys.atomicSwap.proposal(PROPOSAL_ID))
			).toEqual(proposal);
		});

		it('stays idle when disabled or without an id and surfaces failures', async () => {
			const disabled = renderHookWithProviders(() =>
				useAtomicSwapProposal(PROPOSAL_ID, false)
			);
			const empty = renderHookWithProviders(() => useAtomicSwapProposal(''));
			expect(disabled.result.current.fetchStatus).toBe('idle');
			expect(empty.result.current.fetchStatus).toBe('idle');
			expect(mocks.fetchAtomicSwapProposal).not.toHaveBeenCalled();

			mocks.fetchAtomicSwapProposal.mockRejectedValue(
				new Error('proposal unavailable')
			);
			const { result } = renderHookWithProviders(() =>
				useAtomicSwapProposal(PROPOSAL_ID)
			);
			await waitFor(() => expect(result.current.isError).toBe(true));
		});
	});

	describe('useAcceptAtomicSwapProposal', () => {
		const params = {
			proposalId: PROPOSAL_ID,
			counterpartyAddress: ADDRESS,
		};

		it('accepts the proposal, updates caches, invalidates related queries and shows a toast', async () => {
			const executed = makeProposal({
				status: 'executed',
				counterpartyAddress: ADDRESS,
				transactionHash: '0xhash',
			});
			mocks.acceptAtomicSwapProposal.mockResolvedValue({
				transactionHash: '0xhash',
				proposal: executed,
			});

			const { result, queryClient } = renderHookWithProviders(() =>
				useAcceptAtomicSwapProposal(ADDRESS)
			);
			queryClient.setQueryData(
				queryKeys.atomicSwap.proposal(PROPOSAL_ID),
				makeProposal()
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await result.current.mutateAsync(params);
			});

			expect(mocks.acceptAtomicSwapProposal).toHaveBeenCalledWith(params);
			expect(
				queryClient.getQueryData(queryKeys.atomicSwap.proposal(PROPOSAL_ID))
			).toEqual(executed);
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: ['atomic-swap', 'proposals', ADDRESS],
			});
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: ['atomic-swap', 'history', ADDRESS],
			});
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.wallet.holdings(ADDRESS),
			});
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.creators.all,
			});
			expect(mocks.toastTransactionSuccess).toHaveBeenCalledWith(
				'SwapExecuted',
				'Atomic swap executed successfully',
				'0xhash',
				expect.stringContaining('/tx/0xhash')
			);
		});

		it('maps acceptance failures to an error toast without invalidating', async () => {
			mocks.acceptAtomicSwapProposal.mockRejectedValue(
				new Error('Proposal has expired')
			);

			const { result, queryClient } = renderHookWithProviders(() =>
				useAcceptAtomicSwapProposal(ADDRESS)
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await expect(result.current.mutateAsync(params)).rejects.toThrow(
					'Proposal has expired'
				);
			});

			expect(mocks.toastError).toHaveBeenCalledWith('Proposal has expired');
			expect(mocks.toastTransactionSuccess).not.toHaveBeenCalled();
			expect(invalidateSpy).not.toHaveBeenCalled();
		});

		it('ignores duplicate accept attempts while pending', async () => {
			const deferred = createDeferred<{
				transactionHash: string;
				proposal: AtomicSwapProposal;
			}>();
			mocks.acceptAtomicSwapProposal.mockReturnValue(deferred.promise);

			const { result } = renderHookWithProviders(() =>
				useAcceptAtomicSwapProposal(ADDRESS)
			);

			act(() => {
				result.current.mutate(params);
			});
			await waitFor(() => expect(result.current.isPending).toBe(true));

			act(() => {
				result.current.mutate(params);
			});
			expect(mocks.acceptAtomicSwapProposal).toHaveBeenCalledTimes(1);

			await act(async () => {
				deferred.resolve({
					transactionHash: '0xhash',
					proposal: makeProposal({ status: 'executed' }),
				});
				await deferred.promise;
			});
			await waitFor(() => expect(result.current.isPending).toBe(false));
		});
	});

	describe('useCancelAtomicSwapProposal', () => {
		const params = { proposalId: PROPOSAL_ID, proposerAddress: ADDRESS };

		it('cancels the proposal, updates the cache and shows a toast', async () => {
			const cancelled = makeProposal({ status: 'cancelled' });
			mocks.cancelAtomicSwapProposal.mockResolvedValue({
				transactionHash: '0xcancel',
				proposal: cancelled,
			});

			const { result, queryClient } = renderHookWithProviders(() =>
				useCancelAtomicSwapProposal(ADDRESS)
			);
			queryClient.setQueryData(
				queryKeys.atomicSwap.proposal(PROPOSAL_ID),
				makeProposal()
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await result.current.mutateAsync(params);
			});

			expect(mocks.cancelAtomicSwapProposal).toHaveBeenCalledWith(params);
			expect(
				queryClient.getQueryData(queryKeys.atomicSwap.proposal(PROPOSAL_ID))
			).toEqual(cancelled);
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: ['atomic-swap', 'proposals', ADDRESS],
			});
			expect(mocks.toastTransactionSuccess).toHaveBeenCalledWith(
				'SwapCancelled',
				'Atomic swap proposal cancelled',
				'0xcancel',
				expect.stringContaining('/tx/0xcancel')
			);
		});

		it('maps cancellation failures to an error toast', async () => {
			mocks.cancelAtomicSwapProposal.mockRejectedValue(
				'Only the proposer wallet can cancel this swap'
			);

			const { result } = renderHookWithProviders(() =>
				useCancelAtomicSwapProposal(ADDRESS)
			);

			await act(async () => {
				await expect(result.current.mutateAsync(params)).rejects.toBe(
					'Only the proposer wallet can cancel this swap'
				);
			});

			expect(mocks.toastError).toHaveBeenCalledWith(
				'Failed to cancel proposal'
			);
		});
	});

	describe('useUserAtomicSwapProposals', () => {
		it('fetches proposals filtered by status and encodes status in the query key', async () => {
			const proposals = [makeProposal()];
			mocks.fetchUserAtomicSwapProposals.mockResolvedValue(proposals);

			const { result, queryClient } = renderHookWithProviders(() =>
				useUserAtomicSwapProposals(ADDRESS, 'pending')
			);

			await waitFor(() => expect(result.current.isSuccess).toBe(true));

			expect(mocks.fetchUserAtomicSwapProposals).toHaveBeenCalledWith({
				address: ADDRESS,
				status: 'pending',
			});
			expect(
				queryClient.getQueryData(
					queryKeys.atomicSwap.proposals(ADDRESS, 'pending')
				)
			).toEqual(proposals);
		});

		it('stays idle without an address and surfaces failures', async () => {
			const idle = renderHookWithProviders(() =>
				useUserAtomicSwapProposals('')
			);
			expect(idle.result.current.fetchStatus).toBe('idle');

			mocks.fetchUserAtomicSwapProposals.mockRejectedValue(
				new Error('list failed')
			);
			const { result } = renderHookWithProviders(() =>
				useUserAtomicSwapProposals(ADDRESS)
			);
			await waitFor(() => expect(result.current.isError).toBe(true));
		});
	});

	describe('useAtomicSwapHistory', () => {
		it('loads pages and follows the next cursor', async () => {
			mocks.fetchAtomicSwapHistory
				.mockResolvedValueOnce({
					swaps: [HISTORY_ENTRY],
					nextCursor: HISTORY_ENTRY.id,
				})
				.mockResolvedValueOnce({ swaps: [], nextCursor: null });

			const { result, queryClient } = renderHookWithProviders(() =>
				useAtomicSwapHistory(ADDRESS)
			);

			await waitFor(() => expect(result.current.isSuccess).toBe(true));
			expect(mocks.fetchAtomicSwapHistory).toHaveBeenCalledWith({
				address: ADDRESS,
				cursor: null,
			});
			expect(result.current.hasNextPage).toBe(true);
			expect(
				queryClient.getQueryData(queryKeys.atomicSwap.history(ADDRESS))
			).toBeDefined();

			await act(async () => {
				await result.current.fetchNextPage();
			});
			await waitFor(() =>
				expect(result.current.data?.pages).toHaveLength(2)
			);
			expect(mocks.fetchAtomicSwapHistory).toHaveBeenLastCalledWith({
				address: ADDRESS,
				cursor: HISTORY_ENTRY.id,
			});
			expect(result.current.hasNextPage).toBe(false);
		});

		it('stays idle without an address and surfaces failures', async () => {
			const idle = renderHookWithProviders(() => useAtomicSwapHistory(''));
			expect(idle.result.current.fetchStatus).toBe('idle');

			mocks.fetchAtomicSwapHistory.mockRejectedValue(
				new Error('history failed')
			);
			const { result } = renderHookWithProviders(() =>
				useAtomicSwapHistory(ADDRESS)
			);
			await waitFor(() => expect(result.current.isError).toBe(true));
		});
	});
});
