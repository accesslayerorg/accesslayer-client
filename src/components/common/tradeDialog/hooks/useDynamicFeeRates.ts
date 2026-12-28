import { useCallback, useEffect, useRef, useState } from 'react';
import { courseService } from '@/services/course.service';
import type { ContractDynamicFeeRate } from '@/utils/dynamicFeeRate.utils';
import { mergeFeeRates } from '../tradeDialog.utils';

export interface UseDynamicFeeRatesOptions {
	open: boolean;
	creatorId: string | undefined;
	creatorName: string;
	protocolFeeBps: number;
	creatorFeeBps: number;
}

/**
 * Live dynamic fee rate from the contract (#994, #1610). Fetched while the
 * dialog is open (with a small debounce), so the confirmation screen quotes
 * the rate the contract will actually charge. Partial payloads are merged
 * over the configured rates so a fee row is never blank.
 */
export function useDynamicFeeRates({
	open,
	creatorId,
	creatorName,
	protocolFeeBps,
	creatorFeeBps,
}: UseDynamicFeeRatesOptions) {
	const [rates, setRates] = useState<ContractDynamicFeeRate>({
		protocolFeeBps,
		creatorRoyaltyBps: creatorFeeBps,
	});
	const [isLoading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const abortRef = useRef<AbortController | null>(null);

	useEffect(() => {
		if (!open) {
			setRates({ protocolFeeBps, creatorRoyaltyBps: creatorFeeBps });
			setLoading(false);
			setError(null);
			return;
		}

		// Debounce to avoid hammering the contract while the user types.
		const timeoutId = window.setTimeout(() => {
			abortRef.current?.abort();
			const controller = new AbortController();
			abortRef.current = controller;

			setLoading(true);
			setError(null);

			courseService
				.getDynamicFeeRate(creatorId ?? creatorName, {
					signal: controller.signal,
				})
				.then(incoming => {
					if (controller.signal.aborted) return;
					setRates(
						mergeFeeRates(
							{ protocolFeeBps, creatorRoyaltyBps: creatorFeeBps },
							incoming
						)
					);
					setLoading(false);
				})
				.catch((err: unknown) => {
					if (
						controller.signal.aborted ||
						(err instanceof Error && err.name === 'CanceledError')
					) {
						return;
					}
					if (err instanceof DOMException && err.name === 'AbortError') {
						return;
					}
					// Keep the last known good rates; just surface the error.
					setError(
						err instanceof Error
							? err.message
							: 'Failed to fetch the dynamic fee rate'
					);
					setLoading(false);
				});
		}, 200);

		return () => clearTimeout(timeoutId);
	}, [open, creatorId, creatorName, protocolFeeBps, creatorFeeBps]);

	const retry = useCallback(() => {
		setError(null);
		setLoading(true);
		courseService
			.getDynamicFeeRate(creatorId ?? creatorName)
			.then(incoming => {
				setRates(
					mergeFeeRates(
						{ protocolFeeBps, creatorRoyaltyBps: creatorFeeBps },
						incoming
					)
				);
				setLoading(false);
			})
			.catch((err: unknown) => {
				setError(
					err instanceof Error
						? err.message
						: 'Failed to fetch the dynamic fee rate'
				);
				setLoading(false);
			});
	}, [creatorId, creatorName, protocolFeeBps, creatorFeeBps]);

	return { rates, isLoading, error, retry };
}
