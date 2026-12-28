import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
	DEFAULT_NONCE_TTL_SECONDS,
	fetchWalletNonce,
	type TradeNonceData,
} from '@/services/nonce.service';
import { queryKeys } from '@/lib/queryKeys';
import {
	formatNonceCountdown,
	isStaleNonceError,
} from '@/utils/tradeSigning.utils';

export interface UseTradeNonceOptions {
	walletAddress?: string | null;
	enabled?: boolean;
	defaultTtlSeconds?: number;
	now?: () => number;
}

export interface UseTradeNonceResult {
	nonce: string | null;
	ttlSeconds: number;
	expiresAt: number | null;
	remainingSeconds: number;
	formattedCountdown: string;
	isLoading: boolean;
	isRefreshing: boolean;
	isExpired: boolean;
	error: string | null;
	needsResignPrompt: boolean;
	refreshNonce: () => Promise<TradeNonceData | null>;
	ensureFreshNonce: () => Promise<string | null>;
	handleNonceError: (error: unknown) => Promise<boolean>;
	clearResignPrompt: () => void;
}

export function useTradeNonce({
	walletAddress,
	enabled = true,
	defaultTtlSeconds = DEFAULT_NONCE_TTL_SECONDS,
	now = Date.now,
}: UseTradeNonceOptions): UseTradeNonceResult {
	const queryClient = useQueryClient();
	const normalizedWallet = walletAddress?.trim() ?? '';
	const isActive = enabled && Boolean(normalizedWallet);

	const [nonceData, setNonceData] = useState<TradeNonceData | null>(null);
	const [remainingSeconds, setRemainingSeconds] =
		useState<number>(defaultTtlSeconds);
	const [isRefreshing, setIsRefreshing] = useState(false);
	const [manualError, setManualError] = useState<string | null>(null);
	const [needsResignPrompt, setNeedsResignPrompt] = useState(false);

	const isRefreshingRef = useRef(false);
	const isActiveRef = useRef(isActive);
	isActiveRef.current = isActive;

	const nonceQuery = useQuery({
		queryKey: queryKeys.wallet.nonce(normalizedWallet || 'none'),
		queryFn: () => fetchWalletNonce(normalizedWallet),
		enabled: isActive,
		staleTime: 0,
		gcTime: 0,
		retry: false,
		refetchOnWindowFocus: false,
	});

	// Sync query results into local countdown state.
	useEffect(() => {
		if (!isActive) {
			setNonceData(null);
			setRemainingSeconds(defaultTtlSeconds);
			setIsRefreshing(false);
			setManualError(null);
			setNeedsResignPrompt(false);
			isRefreshingRef.current = false;
			return;
		}

		if (nonceQuery.data) {
			setNonceData(nonceQuery.data);
			setManualError(null);
			const nextRemaining = Math.max(
				0,
				Math.ceil((nonceQuery.data.expiresAt - now()) / 1_000)
			);
			setRemainingSeconds(nextRemaining);
		}
	}, [defaultTtlSeconds, isActive, nonceQuery.data, now]);

	const refreshNonce =
		useCallback(async (): Promise<TradeNonceData | null> => {
			if (!normalizedWallet || isRefreshingRef.current) {
				return null;
			}

			isRefreshingRef.current = true;
			setIsRefreshing(true);
			setManualError(null);

			try {
				const fresh = await fetchWalletNonce(normalizedWallet);
				if (!isActiveRef.current) return null;

				setNonceData(fresh);
				queryClient.setQueryData(
					queryKeys.wallet.nonce(normalizedWallet),
					fresh
				);
				const nextRemaining = Math.max(
					0,
					Math.ceil((fresh.expiresAt - now()) / 1_000)
				);
				setRemainingSeconds(nextRemaining);
				return fresh;
			} catch (error) {
				if (isActiveRef.current) {
					setManualError(
						error instanceof Error
							? error.message
							: 'Failed to refresh signing nonce.'
					);
				}
				return null;
			} finally {
				isRefreshingRef.current = false;
				setIsRefreshing(false);
			}
		}, [normalizedWallet, now, queryClient]);

	// Tick countdown every second and auto-refresh when countdown reaches zero.
	useEffect(() => {
		if (!isActive || !nonceData) return;

		const tick = () => {
			const nextRemaining = Math.max(
				0,
				Math.ceil((nonceData.expiresAt - now()) / 1_000)
			);
			setRemainingSeconds(nextRemaining);

			if (nextRemaining <= 0 && !isRefreshingRef.current) {
				void refreshNonce();
			}
		};

		tick();
		const intervalId = window.setInterval(tick, 1_000);
		return () => window.clearInterval(intervalId);
	}, [isActive, nonceData, now, refreshNonce]);

	const ensureFreshNonce = useCallback(async (): Promise<string | null> => {
		if (!isActive) return null;
		if (
			nonceData &&
			nonceData.expiresAt > now() &&
			remainingSeconds > 0 &&
			!isRefreshingRef.current
		) {
			return nonceData.nonce;
		}
		const fresh = await refreshNonce();
		return fresh?.nonce ?? null;
	}, [isActive, nonceData, now, refreshNonce, remainingSeconds]);

	const handleNonceError = useCallback(
		async (error: unknown): Promise<boolean> => {
			if (!isStaleNonceError(error)) {
				return false;
			}
			setNeedsResignPrompt(true);
			await refreshNonce();
			return true;
		},
		[refreshNonce]
	);

	const clearResignPrompt = useCallback(() => {
		setNeedsResignPrompt(false);
	}, []);

	const queryErrorMessage =
		nonceQuery.error instanceof Error
			? nonceQuery.error.message
			: nonceQuery.error
				? 'Failed to fetch signing nonce.'
				: null;

	const error = manualError ?? queryErrorMessage;
	const isLoading = isActive && nonceQuery.isLoading && !nonceData;
	const isExpired = Boolean(nonceData) && remainingSeconds <= 0;

	return useMemo(
		() => ({
			nonce: nonceData?.nonce ?? null,
			ttlSeconds: nonceData?.ttlSeconds ?? defaultTtlSeconds,
			expiresAt: nonceData?.expiresAt ?? null,
			remainingSeconds,
			formattedCountdown: formatNonceCountdown(remainingSeconds),
			isLoading,
			isRefreshing,
			isExpired,
			error,
			needsResignPrompt,
			refreshNonce,
			ensureFreshNonce,
			handleNonceError,
			clearResignPrompt,
		}),
		[
			clearResignPrompt,
			defaultTtlSeconds,
			ensureFreshNonce,
			error,
			handleNonceError,
			isExpired,
			isLoading,
			isRefreshing,
			needsResignPrompt,
			nonceData,
			refreshNonce,
			remainingSeconds,
		]
	);
}

export default useTradeNonce;
