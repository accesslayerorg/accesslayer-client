import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import {
	keyLeaderboardService,
	type KeyHolderLeaderboardEntry,
	type KeyHolderLeaderboardTab,
} from '@/services/keyLeaderboard.service';

interface UseKeyHolderLeaderboardOptions {
	enabled?: boolean;
}

export function useKeyHolderLeaderboard(
	keyId: string,
	tab: KeyHolderLeaderboardTab,
	options: UseKeyHolderLeaderboardOptions = {}
) {
	return useQuery<KeyHolderLeaderboardEntry[]>({
		queryKey: queryKeys.keyLeaderboard.holders(keyId, tab),
		queryFn: () => keyLeaderboardService.getKeyHolderLeaderboard(keyId, tab),
		enabled: Boolean(keyId) && (options.enabled ?? true),
		staleTime: 30_000,
	});
}
