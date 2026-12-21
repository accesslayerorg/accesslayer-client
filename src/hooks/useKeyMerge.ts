import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { keyMergeService } from '@/services/keyMerge.service';
import { creatorKeyService } from '@/services/creatorKey.service';
import { isOwnWallet } from '@/utils/isOwnWallet';
import {
	computeMergedSupply,
	validateMergeRatioBps,
} from '@/utils/keyMerge.utils';
import { getSignatureErrorMessage } from '@/utils/errorHandling.utils';
import showToast from '@/utils/toast.util';
import type {
	InitiateKeyMergeInput,
	InitiateKeyMergeResult,
	KeyMerge,
} from '@/types/keyMerge';

export interface InitiateKeyMergeVariables extends InitiateKeyMergeInput {
	/** Supply of key A, used to estimate the merged supply tracker data. */
	supplyA?: number;
	supplyB?: number;
	holdersTotalA?: number;
	holdersTotalB?: number;
}

function augmentMergeWithContext(
	merge: KeyMerge,
	variables: InitiateKeyMergeVariables
): KeyMerge {
	const supplyA = variables.supplyA ?? merge.supplyA ?? 0;
	const supplyB = variables.supplyB ?? merge.supplyB ?? 0;
	return {
		...merge,
		supplyA,
		supplyB,
		mergedSupply:
			merge.mergedSupply ??
			computeMergedSupply({
				supplyA,
				supplyB,
				mergeRatioABps: merge.mergeRatioABps,
			}),
		holdersTotalA:
			variables.holdersTotalA ?? merge.holdersTotalA ?? 0,
		holdersTotalB:
			variables.holdersTotalB ?? merge.holdersTotalB ?? 0,
	};
}

/** Keys deployed by the connected wallet, used by the second-key selector. */
export function useOwnedCreatorKeys(
	walletAddress: string | null | undefined,
	enabled = true
) {
	return useQuery({
		queryKey: queryKeys.keyMerge.ownedKeys(walletAddress ?? ''),
		queryFn: async () => {
			if (!walletAddress) return [];
			const keys = await creatorKeyService.getDeployedKeys(walletAddress);
			return keys.filter(key =>
				isOwnWallet(walletAddress, key.creatorAddress)
			);
		},
		enabled: Boolean(walletAddress) && enabled,
		staleTime: 30_000,
		retry: false,
	});
}

/** Admin merge config — whether multi-sig confirmation is required. */
export function useKeyMergeConfig(enabled = true) {
	return useQuery({
		queryKey: queryKeys.keyMerge.config(),
		queryFn: () => keyMergeService.getConfig(),
		enabled,
		staleTime: 60_000,
		retry: false,
	});
}

/** Active merge for a key (source A, source B or merged key). */
export function useKeyMergeForKey(
	keyId: string | null | undefined,
	enabled = true
) {
	return useQuery({
		queryKey: queryKeys.keyMerge.byKey(keyId ?? ''),
		queryFn: () => keyMergeService.getMergeForKey(keyId ?? ''),
		enabled: Boolean(keyId) && enabled,
		staleTime: 15_000,
		refetchInterval: 30_000,
		retry: false,
	});
}

/**
 * Initiates a key merge. The contract call receives both key IDs and the
 * ratio; on success both source-key caches are updated so the tracker and
 * profile badges reflect the merge immediately.
 */
export function useInitiateKeyMergeMutation() {
	const queryClient = useQueryClient();

	return useMutation<InitiateKeyMergeResult, Error, InitiateKeyMergeVariables>({
		mutationKey: ['keyMerge', 'initiate'],
		mutationFn: async variables => {
			if (variables.keyAId.trim() === variables.keyBId.trim()) {
				throw new Error('Choose two different keys to merge.');
			}
			const ratioError = validateMergeRatioBps(
				variables.mergeRatioABps
			);
			if (ratioError) throw new Error(ratioError);

			const payload: InitiateKeyMergeInput = {
				keyAId: variables.keyAId,
				keyBId: variables.keyBId,
				mergeRatioABps: variables.mergeRatioABps,
			};
			if (variables.signature) {
				payload.signature = variables.signature;
				if (variables.signer) payload.signer = variables.signer;
			}

			const result = await keyMergeService.initiateMerge(payload);
			const merge = augmentMergeWithContext(result.merge, variables);
			keyMergeService.rememberMerge(merge);
			return { ...result, merge };
		},
		onError: error => {
			showToast.error(
				getSignatureErrorMessage(error) ||
					'The key merge could not be initiated.'
			);
		},
		onSuccess: result => {
			const { merge } = result;
			queryClient.setQueryData(
				queryKeys.keyMerge.byKey(merge.keyAId),
				merge
			);
			queryClient.setQueryData(
				queryKeys.keyMerge.byKey(merge.keyBId),
				merge
			);
			queryClient.setQueryData(
				queryKeys.keyMerge.byKey(merge.mergedKeyId),
				merge
			);
			showToast.success(
				merge.status === 'pending_multisig'
					? 'Merge request signed and submitted'
					: 'Key merge initiated'
			);
		},
	});
}
