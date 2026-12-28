import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { keyTierSubscriptionService } from '@/services/keyTierSubscription.service';

export function useKeyTierSubscription(
	keyId: string,
	walletAddress?: string | null
) {
	return useQuery({
		queryKey: queryKeys.creators.tierSubscription(keyId, walletAddress ?? ''),
		queryFn: () =>
			keyTierSubscriptionService.getStatus(keyId, walletAddress ?? ''),
		enabled: Boolean(keyId && walletAddress),
		staleTime: 30_000,
		refetchInterval: 30_000,
		retry: false,
	});
}
