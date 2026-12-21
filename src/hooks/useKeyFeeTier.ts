import {
	useQuery,
	useQueryClient,
	type QueryClient,
} from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { fetchKeyFeeTier } from '@/services/keyFeeTier.service';
import type { KeyFeeTier } from '@/utils/keyFeeTier.utils';

export const KEY_FEE_TIER_STALE_TIME_MS = 30_000;

/**
 * Fetches the active fee tier, user 24h volume contribution, and next-tier
 * unlock progress from `GET /keys/:id/fee-tier`.
 */
export function useKeyFeeTier(
	keyId: string | undefined,
	walletAddress?: string | null
) {
	return useQuery<KeyFeeTier | null>({
		queryKey: queryKeys.creators.feeTier(keyId ?? '', walletAddress ?? undefined),
		queryFn: () => fetchKeyFeeTier(keyId as string, walletAddress),
		enabled: Boolean(keyId),
		staleTime: KEY_FEE_TIER_STALE_TIME_MS,
		retry: false,
	});
}

/**
 * Invalidates the cached fee tier for a key across all wallet scopes so the
 * chip and progress bar refetch immediately after a trade submission.
 */
export function invalidateKeyFeeTier(
	queryClient: QueryClient | ReturnType<typeof useQueryClient>,
	keyId: string
): void {
	if (!keyId) return;
	void queryClient.invalidateQueries({
		queryKey: queryKeys.creators.feeTier(keyId),
	});
}
