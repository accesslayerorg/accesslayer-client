import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/queryKeys';
import { useKeyHolders } from '@/hooks/useKeyHolders';
import { ApiError } from '@/services/api.service';
import { keyDividendService } from '@/services/keyDividend.service';
import type { KeyHolderEntry } from '@/services/course.service';
import type {
	DeclareDividendRequest,
	DeclareDividendResult,
} from '@/types/keyDividend';
import {
	getSignatureErrorMessage,
	WALLET_ERROR_COPY,
} from '@/utils/errorHandling.utils';
import { runAsyncTask } from '@/utils/async.utils';
import showToast from '@/utils/toast.util';

export interface AllKeyHoldersState {
	holders: KeyHolderEntry[];
	/** True until every holder page has loaded (or loading failed). */
	isLoading: boolean;
	isError: boolean;
	/** Retries loading after a failure. */
	retry: () => void;
}

/**
 * Loads every page of the key's holders so pro-rata previews and holder
 * totals cover the full holder set rather than only the first page.
 *
 * Pages are fetched one at a time while `enabled` is true (the declaration
 * modal is open) so a closed modal never pages through holders in the
 * background.
 */
export function useAllKeyHolders(
	keyId: string,
	enabled = true
): AllKeyHoldersState {
	const {
		holders,
		hasNextPage,
		isFetchingNextPage,
		isLoading: isInitialLoading,
		isError: initialError,
		fetchNextPage,
		refetch,
	} = useKeyHolders(enabled ? keyId : '');
	const [loadError, setLoadError] = useState(false);

	useEffect(() => {
		if (!enabled || !hasNextPage || isFetchingNextPage || loadError) return;
		runAsyncTask(async () => {
			try {
				await fetchNextPage();
			} catch {
				setLoadError(true);
			}
		}, 'Failed to load remaining key holders for dividend preview');
	}, [enabled, hasNextPage, isFetchingNextPage, loadError, fetchNextPage]);

	const isError = initialError || loadError;
	const isLoading =
		enabled &&
		!isError &&
		(isInitialLoading || isFetchingNextPage || hasNextPage);

	return {
		holders,
		isLoading,
		isError,
		retry: () => {
			setLoadError(false);
			void refetch();
		},
	};
}

export function getDeclareDividendErrorMessage(error: unknown): string {
	if (error instanceof ApiError) {
		if (error.status === 0) {
			return 'Network error. Check your connection and try again.';
		}
		if (error.status >= 500) {
			return 'The server ran into a problem. Please try again shortly.';
		}
		return error.message;
	}

	// Wallet, contract and demo-guard errors map to their user-facing copy;
	// anything else (for example a missing dividend_id) keeps its own message.
	const mapped = getSignatureErrorMessage(error);
	if (mapped !== WALLET_ERROR_COPY.SIGNATURE_FAILED) return mapped;
	if (error instanceof Error && error.message.trim() !== '') {
		return error.message;
	}
	return mapped;
}

/**
 * Declares a dividend pool for a creator key (#1657).
 *
 * Submits `POST /keys/:id/dividends` with the total amount and token, then
 * triggers the `declare_dividend` contract call. On success the creator's
 * revenue summary and holder queries are invalidated and a transaction toast
 * confirms the declaration.
 */
export function useDeclareDividendMutation(keyId: string, wallet?: string) {
	const queryClient = useQueryClient();

	return useMutation<DeclareDividendResult, Error, DeclareDividendRequest>({
		mutationKey: ['contract', 'declare_dividend', keyId, wallet ?? ''],
		mutationFn: input =>
			keyDividendService.declareDividend(keyId, {
				...input,
				wallet: input.wallet ?? wallet,
			}),
		onSuccess: result => {
			void queryClient.invalidateQueries({
				queryKey: queryKeys.creators.holders(keyId),
			});
			void queryClient.invalidateQueries({
				queryKey: queryKeys.creatorRevenue.summary(keyId),
			});
			showToast.transactionSuccess(
				'Dividend declared',
				`Dividend ID: ${result.dividendId}`,
				result.hash,
				result.explorerUrl
			);
		},
		onError: error => {
			showToast.error(getDeclareDividendErrorMessage(error));
		},
	});
}
