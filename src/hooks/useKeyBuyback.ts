import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { courseService, type KeyBuybackInfo } from '@/services/course.service';
import type { HeldKeyPosition } from '@/utils/portfolioValue.utils';
import showToast from '@/utils/toast.util';
import { getSignatureErrorMessage } from '@/utils/errorHandling.utils';
import { assertSimulatedCallAllowed } from '@/utils/demoMode.utils';
import {
	createSimulatedTransactionHash,
	requireTransactionHash,
} from '@/utils/onChainMutation.utils';

export type { KeyBuybackInfo };

export interface KeyBuybackVariables {
	creatorId: string;
	quantity: number;
	buybackPriceStroops: number;
}

export interface KeyBuybackReceipt {
	txHash: string;
	hash: string;
	explorerUrl: string;
	creatorId: string;
	quantity: number;
	buybackPriceStroops: number;
	totalPayoutStroops: number;
	settledAt: string;
	simulated: true;
}

export async function submitContractCall(
	fn: string,
	args: unknown
): Promise<{ success: true; txHash: string } & {
	hash: string;
	explorerUrl: string;
}> {
	assertSimulatedCallAllowed(fn);
	void args;
	const txHash = `0x${createSimulatedTransactionHash()}`;
	return requireTransactionHash({ success: true as const, txHash });
}

/**
 * Fetches key buyback details (floor price, expiry date, terms) for a creator key.
 * Read-only: uses the existing GET buyback API.
 */
export function useKeyBuyback(keyId: string | undefined, enabled: boolean = true) {
	return useQuery<KeyBuybackInfo>({
		queryKey: queryKeys.creators.buyback(keyId ?? ''),
		queryFn: () => {
			if (!keyId) throw new Error('Key ID is required');
			return courseService.getKeyBuyback(keyId);
		},
		enabled: Boolean(keyId) && enabled,
		staleTime: 60_000,
		retry: false,
	});
}

/**
 * Simulates a deprecated-key exit in demo mode only.
 *
 * Real buyback/exit contract submission is not wired in this client, so this
 * mutation is blocked outside demo mode by the simulated-action guard and must
 * never be presented as on-chain settlement.
 */
export function useSubmitKeyBuybackMutation(address?: string) {
	const queryClient = useQueryClient();

	return useMutation<KeyBuybackReceipt, Error, KeyBuybackVariables>({
		mutationKey: ['contract', 'buyback_keys', address],
		mutationFn: async (variables: KeyBuybackVariables) => {
			const res = await submitContractCall('buyback_keys', {
				creatorId: variables.creatorId,
				quantity: variables.quantity,
				address,
			});

			return {
				txHash: res.txHash,
				hash: res.hash,
				explorerUrl: res.explorerUrl,
				creatorId: variables.creatorId,
				quantity: variables.quantity,
				buybackPriceStroops: variables.buybackPriceStroops,
				totalPayoutStroops: variables.quantity * variables.buybackPriceStroops,
				settledAt: new Date().toISOString(),
				simulated: true as const,
			};
		},
		onSuccess: (receipt, variables) => {
			if (address) {
				// Update holdings cache for the simulated demo exit only.
				queryClient.setQueryData<HeldKeyPosition[]>(
					queryKeys.wallet.holdings(address),
					(old = []) =>
						old.flatMap(h => {
							if (h.creatorId !== variables.creatorId) return [h];
							const remaining = (h.quantity ?? 0) - receipt.quantity;
							return remaining > 0 ? [{ ...h, quantity: remaining }] : [];
						})
				);
				void queryClient.invalidateQueries({
					queryKey: queryKeys.wallet.holdings(address),
				});
			}

			// Invalidate creator detail and holders list
			void queryClient.invalidateQueries({
				queryKey: queryKeys.creators.detail(variables.creatorId),
			});
			void queryClient.invalidateQueries({
				queryKey: queryKeys.creators.holders(variables.creatorId),
			});

			showToast.success('Simulated exit completed (demo mode)');
		},
		onError: error => {
			showToast.error(getSignatureErrorMessage(error));
		},
	});
}
