import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { holderReputationService } from '@/services/holderReputation.service';
import {
	HOLDER_RATING_COMMENT_MAX_LENGTH,
	type HolderRatingEntry,
	type KeyHolderReputation,
} from '@/utils/holderReputation.utils';
import showToast from '@/utils/toast.util';

export const HOLDER_REPUTATION_STALE_TIME_MS = 60 * 1000;

export function useHolderReputation(keyId: string | undefined) {
	return useQuery<KeyHolderReputation>({
		queryKey: queryKeys.creators.holderReputation(keyId ?? ''),
		queryFn: () => holderReputationService.getHolderReputation(keyId!),
		enabled: Boolean(keyId),
		staleTime: HOLDER_REPUTATION_STALE_TIME_MS,
		retry: false,
	});
}

export interface SubmitHolderRatingVariables {
	walletAddress: string;
	score: number;
	comment?: string;
}

export function useSubmitHolderRatingMutation(keyId: string) {
	const queryClient = useQueryClient();

	return useMutation<HolderRatingEntry, Error, SubmitHolderRatingVariables>({
		mutationKey: ['holder-reputation', 'submit-rating', keyId],
		mutationFn: async ({ walletAddress, score, comment }) => {
			if (!walletAddress.trim()) {
				throw new Error('Connect your wallet to submit a rating.');
			}

			const trimmedComment = comment?.trim();
			if (
				trimmedComment &&
				Array.from(trimmedComment).length > HOLDER_RATING_COMMENT_MAX_LENGTH
			) {
				throw new Error(
					`Comment must be ${HOLDER_RATING_COMMENT_MAX_LENGTH} characters or less.`
				);
			}

			return holderReputationService.submitHolderRating({
				keyId,
				walletAddress,
				score,
				comment: trimmedComment || undefined,
			});
		},
		onSuccess: () => {
			showToast.success('Reputation rating submitted');
			void queryClient.invalidateQueries({
				queryKey: queryKeys.creators.holderReputation(keyId),
			});
			void queryClient.invalidateQueries({
				queryKey: queryKeys.creators.reputation(keyId),
			});
		},
		onError: error => {
			showToast.error(
				error instanceof Error
					? error.message
					: 'Failed to submit reputation rating.'
			);
		},
	});
}
