import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import showToast from '@/utils/toast.util';
import { swapNotificationSocket } from '@/services/swapNotifications.service';

/**
 * Listens for swap notifications addressed to `walletAddress` (#1650).
 *
 * When a counterparty proposes a swap against this wallet the user is told
 * straight away and the pending-proposal list refetches, so the incoming
 * proposal is confirmable without a manual reload. A rejected proposal clears
 * out of the pending list the same way. No-op without a websocket URL.
 */
export function useAtomicSwapNotifications(walletAddress: string) {
	const queryClient = useQueryClient();

	useEffect(() => {
		if (!walletAddress) return;

		return swapNotificationSocket.subscribeWallet(walletAddress, event => {
			if (event.type === 'SWAP_PROPOSED') {
				showToast.success('New atomic swap proposal received');
			} else {
				showToast.error('An atomic swap proposal was rejected');
			}

			void queryClient.invalidateQueries({ queryKey: ['atomic-swap'] });
		});
	}, [walletAddress, queryClient]);
}

export default useAtomicSwapNotifications;
