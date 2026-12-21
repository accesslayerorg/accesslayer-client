import { act, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDeferred, renderHookWithProviders } from '@/test';
import {
	useExecuteRebalanceMutation,
	useRebalancePreviewMutation,
} from '@/hooks/useRebalance';
import { queryKeys } from '@/lib/queryKeys';
import type {
	RebalanceAllocationInput,
	RebalancePreview,
} from '@/services/rebalance.service';
import { CONTRACT_ERROR_MAP } from '@/lib/contractErrors';
import { WALLET_ERROR_COPY } from '@/utils/errorHandling.utils';

const mocks = vi.hoisted(() => ({
	getRebalancePreview: vi.fn(),
	submitContractCall: vi.fn(),
	toastError: vi.fn(),
}));

vi.mock('@/services/rebalance.service', () => ({
	rebalanceService: {
		getRebalancePreview: mocks.getRebalancePreview,
	},
}));

vi.mock('@/hooks/useKeyBuyback', () => ({
	submitContractCall: mocks.submitContractCall,
}));

vi.mock('@/utils/toast.util', () => ({
	default: {
		success: vi.fn(),
		error: mocks.toastError,
		message: vi.fn(),
		loading: vi.fn(),
		transactionSuccess: vi.fn(),
	},
}));

const WALLET = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
const ALLOCATIONS: RebalanceAllocationInput[] = [
	{ keyId: 'key-a', targetPercent: 60 },
	{ keyId: 'key-b', targetPercent: 40 },
];
const PREVIEW: RebalancePreview = {
	swaps: [
		{
			keyId: 'key-a',
			keyTitle: 'Key A',
			deltaQuantity: 2,
			estimatedCostStroops: 20_000_000,
		},
		{
			keyId: 'key-b',
			keyTitle: 'Key B',
			deltaQuantity: -1,
			estimatedCostStroops: -10_000_000,
		},
	],
	estimatedTotalCostStroops: 20_000_000,
};

describe('rebalance hooks (#1568)', () => {
	beforeEach(() => {
		mocks.getRebalancePreview.mockReset();
		mocks.submitContractCall.mockReset();
		mocks.toastError.mockReset();
	});

	describe('useRebalancePreviewMutation', () => {
		it('requests a preview for the wallet allocations', async () => {
			mocks.getRebalancePreview.mockResolvedValue(PREVIEW);

			const { result } = renderHookWithProviders(() =>
				useRebalancePreviewMutation(WALLET)
			);

			let preview: RebalancePreview | undefined;
			await act(async () => {
				preview = await result.current.mutateAsync(ALLOCATIONS);
			});

			expect(mocks.getRebalancePreview).toHaveBeenCalledWith(
				WALLET,
				ALLOCATIONS
			);
			expect(preview).toEqual(PREVIEW);
			await waitFor(() => expect(result.current.isSuccess).toBe(true));
		});

		it('requires a wallet before requesting a preview', async () => {
			const { result } = renderHookWithProviders(() =>
				useRebalancePreviewMutation(undefined)
			);

			await act(async () => {
				await expect(
					result.current.mutateAsync(ALLOCATIONS)
				).rejects.toThrow('Wallet is required');
			});

			expect(mocks.getRebalancePreview).not.toHaveBeenCalled();
			expect(mocks.toastError).toHaveBeenCalledWith(
				WALLET_ERROR_COPY.SIGNATURE_FAILED
			);
		});

		it('maps preview failures to an error toast and prevents duplicate submissions', async () => {
			const deferred = createDeferred<RebalancePreview>();
			mocks.getRebalancePreview.mockReturnValue(deferred.promise);

			const { result } = renderHookWithProviders(() =>
				useRebalancePreviewMutation(WALLET)
			);

			act(() => {
				result.current.mutate(ALLOCATIONS);
			});
			await waitFor(() => expect(result.current.isPending).toBe(true));

			act(() => {
				result.current.mutate(ALLOCATIONS);
			});
			expect(mocks.getRebalancePreview).toHaveBeenCalledTimes(1);

			await act(async () => {
				deferred.reject(new Error('User rejected signature'));
				await deferred.promise.catch(() => {});
			});

			await waitFor(() => expect(result.current.isError).toBe(true));
			expect(mocks.toastError).toHaveBeenCalledWith(
				WALLET_ERROR_COPY.SIGNATURE_REJECTED
			);
		});
	});

	describe('useExecuteRebalanceMutation', () => {
		it('submits execute_rebalance, returns a receipt and invalidates holdings', async () => {
			mocks.submitContractCall.mockResolvedValue({
				success: true,
				txHash: '0xtxhash',
				hash: '0xtxhash',
				explorerUrl:
					'https://stellar.expert/explorer/testnet/tx/0xtxhash',
			});

			const { result, queryClient } = renderHookWithProviders(() =>
				useExecuteRebalanceMutation(WALLET)
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			let receipt:
				Awaited<ReturnType<typeof result.current.mutateAsync>> | undefined;
			await act(async () => {
				receipt = await result.current.mutateAsync({
					allocations: ALLOCATIONS,
					preview: PREVIEW,
				});
			});

			expect(mocks.submitContractCall).toHaveBeenCalledWith(
				'execute_rebalance',
				{ wallet: WALLET, allocations: ALLOCATIONS }
			);
			expect(receipt).toMatchObject({
				txHash: '0xtxhash',
				hash: '0xtxhash',
				explorerUrl:
					'https://stellar.expert/explorer/testnet/tx/0xtxhash',
				allocations: ALLOCATIONS,
				swaps: PREVIEW.swaps,
			});
			expect(new Date(receipt!.executedAt).toISOString()).toBe(
				receipt!.executedAt
			);
			expect(invalidateSpy).toHaveBeenCalledWith({
				queryKey: queryKeys.wallet.holdings(WALLET),
			});
		});

		it('maps execution failures to an error toast without invalidating', async () => {
			mocks.submitContractCall.mockRejectedValue(
				new Error('Insufficient balance')
			);

			const { result, queryClient } = renderHookWithProviders(() =>
				useExecuteRebalanceMutation(WALLET)
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

			await act(async () => {
				await expect(
					result.current.mutateAsync({
						allocations: ALLOCATIONS,
						preview: PREVIEW,
					})
				).rejects.toThrow('Insufficient balance');
			});

			expect(mocks.toastError).toHaveBeenCalledWith(
				CONTRACT_ERROR_MAP.INSUFFICIENT_BALANCE.message
			);
			expect(invalidateSpy).not.toHaveBeenCalled();
		});

		it('skips cache invalidation without a wallet and blocks duplicate pending submissions', async () => {
			const deferred = createDeferred<{
				success: true;
				txHash: string;
				hash: string;
				explorerUrl: string;
			}>();
			mocks.submitContractCall.mockReturnValue(deferred.promise);

			const { result, queryClient } = renderHookWithProviders(() =>
				useExecuteRebalanceMutation(undefined)
			);
			const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
			const variables = { allocations: ALLOCATIONS, preview: PREVIEW };

			act(() => {
				result.current.mutate(variables);
			});
			await waitFor(() => expect(result.current.isPending).toBe(true));

			act(() => {
				result.current.mutate(variables);
			});
			expect(mocks.submitContractCall).toHaveBeenCalledTimes(1);

			await act(async () => {
				deferred.resolve({
					success: true,
					txHash: '0xtxhash',
					hash: '0xtxhash',
					explorerUrl:
						'https://stellar.expert/explorer/testnet/tx/0xtxhash',
				});
				await deferred.promise;
			});
			await waitFor(() => expect(result.current.isSuccess).toBe(true));
			expect(invalidateSpy).not.toHaveBeenCalled();
		});
	});
});
