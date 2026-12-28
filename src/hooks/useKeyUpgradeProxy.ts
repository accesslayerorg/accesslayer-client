import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { decodeContractError } from '@/lib/contractErrors';
import { submitCreatorContractCall } from '@/hooks/useCreatorContractActions';
import {
	keyUpgradeProxyCacheKey,
	keyUpgradeProxyService,
} from '@/services/keyUpgradeProxy.service';
import {
	CANCEL_UPGRADE_FUNCTION,
	EXECUTE_UPGRADE_FUNCTION,
	PROPOSE_UPGRADE_FUNCTION,
} from '@/utils/keyUpgradeProxy.utils';
import { cacheManager } from '@/utils/cache.utils';
import { getSignatureErrorMessage } from '@/utils/errorHandling.utils';
import showToast from '@/utils/toast.util';
import type { KeyUpgradeProxyState } from '@/types/keyUpgradeProxy';

function handleError(error: unknown) {
	const decoded = decodeContractError(error);
	showToast.error(
		decoded.rawCode !== null
			? decoded.entry.message
			: getSignatureErrorMessage(error)
	);
}

/**
 * Upgrade-proxy state for a creator key (#1654).
 *
 * Disabled until a `keyId` is known, so non-creators never fetch it. Refetches
 * every 15 seconds so the pending card and history follow on-chain changes.
 */
export function useKeyUpgradeProxy(keyId: string | undefined) {
	return useQuery<KeyUpgradeProxyState>({
		queryKey: queryKeys.creators.upgradeProxy(keyId ?? ''),
		queryFn: () => keyUpgradeProxyService.getState(keyId!),
		enabled: Boolean(keyId),
		staleTime: 15_000,
		refetchInterval: 15_000,
		retry: false,
	});
}

/**
 * `propose_upgrade`, `cancel_upgrade` and `execute_upgrade` for a key. Each
 * call is signed by the connected creator wallet; on success the cached proxy
 * state is dropped so the panel refetches it.
 */
export function useKeyUpgradeProxyActions(keyId: string) {
	const queryClient = useQueryClient();

	const refresh = () => {
		cacheManager.invalidate(keyUpgradeProxyCacheKey(keyId));
		void queryClient.invalidateQueries({
			queryKey: queryKeys.creators.upgradeProxy(keyId),
		});
	};

	const propose = useMutation({
		mutationKey: ['contract', PROPOSE_UPGRADE_FUNCTION, keyId],
		mutationFn: (newImplementation: string) =>
			submitCreatorContractCall(PROPOSE_UPGRADE_FUNCTION, {
				creatorId: keyId,
				newImplementation,
			}),
		onError: handleError,
		onSuccess: () => {
			refresh();
			showToast.success('Upgrade proposed');
		},
	});

	const cancel = useMutation({
		mutationKey: ['contract', CANCEL_UPGRADE_FUNCTION, keyId],
		mutationFn: () =>
			submitCreatorContractCall(CANCEL_UPGRADE_FUNCTION, {
				creatorId: keyId,
			}),
		onError: handleError,
		onSuccess: () => {
			// Clear the pending card at once; the refetch confirms it.
			queryClient.setQueryData<KeyUpgradeProxyState | undefined>(
				queryKeys.creators.upgradeProxy(keyId),
				state => (state ? { ...state, pendingUpgrade: null } : state)
			);
			refresh();
			showToast.success('Pending upgrade cancelled');
		},
	});

	const execute = useMutation({
		mutationKey: ['contract', EXECUTE_UPGRADE_FUNCTION, keyId],
		mutationFn: () =>
			submitCreatorContractCall(EXECUTE_UPGRADE_FUNCTION, {
				creatorId: keyId,
			}),
		onError: handleError,
		onSuccess: () => {
			refresh();
			showToast.success('Upgrade executed');
		},
	});

	return { propose, cancel, execute };
}
