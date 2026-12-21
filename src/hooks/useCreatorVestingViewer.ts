import { useMemo } from 'react';
import { useWalletHoldings } from '@/hooks/useWallet';
import { useCreatorPrices } from '@/hooks/useCreatorPrices';

/**
 * Keys to check for the wallet's vesting allocations (#1117): the key this
 * dashboard belongs to plus every key the wallet currently holds, so the
 * viewer can list all active schedules in one place (#1611).
 */
export function useCreatorVestingViewer(
	keyId: string,
	keyTitle: string | undefined,
	address: string | undefined
) {
	const { data: walletHoldings = [] } = useWalletHoldings(address ?? '');
	const { data: allCreators = [] } = useCreatorPrices();

	const keyIds = useMemo(() => {
		const ids = new Set<string>();
		if (keyId) ids.add(keyId);
		for (const holding of walletHoldings) {
			if (holding.creatorId) ids.add(holding.creatorId);
		}
		return [...ids];
	}, [keyId, walletHoldings]);

	const keyNames = useMemo(() => {
		const map: Record<string, string | undefined> = {};
		if (keyId) map[keyId] = keyTitle;
		for (const candidate of allCreators) {
			map[candidate.id] = candidate.title;
		}
		return map;
	}, [keyId, keyTitle, allCreators]);

	return { keyIds, keyNames };
}
