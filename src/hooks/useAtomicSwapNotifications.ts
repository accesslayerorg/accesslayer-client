import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import showToast from '@/utils/toast.util';
import { swapNotificationSocket } from '@/services/swapNotifications.service';

/**
 * Keeps atomic-swap data fresh from realtime proposal events (#1650).
 *
 * When the backend announces an accept, cancel or execution for this wallet,
 * the affected swap queries are invalidated so the proposals list, the open
 * proposal and the history all refetch without waiting for the next poll. A
 * no-op when the WebSocket endpoint is not configured.
 */
export function useAtomicSwapNotifications(address: string): void {
	const queryClient = useQueryClient();

	useEffect(() => {
		if (!address || !swapNotificationSocket.isEnabled) return;

		const unsubscribe = swapNotificationSocket.subscribe(address, event => {
			void queryClient.invalidateQueries({
				queryKey: ['atomic-swap', 'proposals', address],
			});
			void queryClient.invalidateQueries({
				queryKey: ['atomic-swap', 'history', address],
			});
			void queryClient.invalidateQueries({
				queryKey: ['atomic-swap', 'proposal', event.proposalId],
			});
			// Balances move once a swap actually executes.
			if (event.kind === 'swap-executed' || event.kind === 'proposal-accepted') {
				void queryClient.invalidateQueries({
					queryKey: queryKeys.wallet.holdings(address),
				});
			}
			if (event.kind === 'proposal-accepted') {
				showToast.success('Your swap proposal was accepted');
			}
		});

		return unsubscribe;
	}, [address, queryClient]);
}

export default useAtomicSwapNotifications;
