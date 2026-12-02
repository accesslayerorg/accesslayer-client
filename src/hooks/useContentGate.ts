import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import {
	checkContentGateAccess,
	fetchContentGateConfig,
} from '@/services/contentGate.service';
import { NO_CONTENT_GATE, type ContentGateConfig } from '@/types/contentGate';

export interface UseContentGateConfigResult {
	/** The key's current gate configuration. */
	config: ContentGateConfig;
	isLoading: boolean;
	isError: boolean;
	/** Refetches the configuration from the server. */
	refetch: () => void;
}

/**
 * Loads a key's content gate configuration (#1207).
 *
 * An unconfigured (or not-yet-deployed) gate resolves to `none` so the key
 * detail page keeps rendering without a gated content section.
 */
export function useContentGateConfig(
	keyId: string
): UseContentGateConfigResult {
	const { data, isLoading, isError, refetch } = useQuery({
		queryKey: queryKeys.creators.gateConfig(keyId),
		queryFn: () => fetchContentGateConfig(keyId),
		enabled: Boolean(keyId),
		staleTime: 15_000,
		retry: false,
	});

	return {
		config: data ?? NO_CONTENT_GATE,
		isLoading,
		isError,
		refetch: () => {
			void refetch();
		},
	};
}

/**
 * Runs the `check_access` contract call for the connected wallet (#1207).
 *
 * The wallet is part of the query key, so connecting or disconnecting a wallet
 * produces a fresh check without a page reload, and disconnected wallets never
 * issue a contract read.
 */
export function useContentGateAccess(
	keyId: string,
	walletAddress?: string | null,
	enabled = true
) {
	return useQuery({
		queryKey: queryKeys.creators.contentGateAccess(
			keyId,
			walletAddress ?? ''
		),
		queryFn: () => checkContentGateAccess(keyId, walletAddress as string),
		enabled: Boolean(keyId) && Boolean(walletAddress) && enabled,
		staleTime: 15_000,
		retry: false,
	});
}
