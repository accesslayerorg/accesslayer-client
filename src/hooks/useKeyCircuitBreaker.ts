import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import {
	courseService,
	type KeyCircuitBreakerStatus,
} from '@/services/course.service';
import { isAdminWallet } from '@/utils/adminAccess';

/** Poll cadence so the banner clears shortly after the key returns to active. */
export const CIRCUIT_BREAKER_POLL_INTERVAL_MS = 15_000;

/** True when the wallet holds the admin role on this key (#1645). */
export function hasKeyAdminRole(
	address: string | undefined,
	status: KeyCircuitBreakerStatus | null | undefined
): boolean {
	if (!address) return false;
	if (isAdminWallet(address)) return true;
	const needle = address.toLowerCase();
	return (status?.adminWallets ?? []).some(
		wallet => wallet.toLowerCase() === needle
	);
}

/**
 * Circuit breaker status + admin reset for a key (#1645).
 *
 * Polls `GET /keys/:keyId/circuit-breaker/status`; `isTriggered` flips back to
 * false automatically once the API reports `active`, dismissing the banner.
 * Status errors fail open (not triggered) so a flaky endpoint never hides
 * the trade panel; the contract still enforces the breaker.
 */
export function useKeyCircuitBreaker(
	creatorId: string | undefined,
	walletAddress?: string
) {
	const queryClient = useQueryClient();
	const queryKey = queryKeys.creators.circuitBreaker(creatorId ?? '');

	const query = useQuery({
		queryKey,
		queryFn: () => courseService.getKeyCircuitBreakerStatus(creatorId ?? ''),
		enabled: Boolean(creatorId),
		refetchInterval: CIRCUIT_BREAKER_POLL_INTERVAL_MS,
	});

	const status = query.data ?? null;
	const isTriggered = status?.status === 'triggered';

	const reset = useMutation({
		mutationKey: ['creators', creatorId, 'circuit-breaker', 'reset'],
		mutationFn: (input: { signature: string; signer: string; message: string }) =>
			courseService.resetKeyCircuitBreaker(creatorId ?? '', input),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey });
		},
	});

	return {
		status,
		isTriggered,
		isAdmin: isTriggered && hasKeyAdminRole(walletAddress, status),
		isLoading: query.isLoading,
		reset,
	};
}
