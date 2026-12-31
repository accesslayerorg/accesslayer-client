import { useCallback, useEffect, useRef, useState } from 'react';
import {
	fetchPricePreview,
	type FeeBreakdown,
} from '@/utils/pricePreview.utils';
import type { TradeSide } from '../tradeDialog.types';

export interface UsePricePreviewOptions {
	side: TradeSide;
	parsedAmount: number;
	keyPriceStroops: number | null | undefined;
	currentSupply: number | null | undefined;
	protocolFeeBps: number;
	creatorFeeBps: number;
}

/** Debounced buy price preview (#1610). Sells and other sides have none. */
export function usePricePreview({
	side,
	parsedAmount,
	keyPriceStroops,
	currentSupply,
	protocolFeeBps,
	creatorFeeBps,
}: UsePricePreviewOptions) {
	const [pricePreview, setPricePreview] = useState<FeeBreakdown | null>(null);
	const [previewLoading, setPreviewLoading] = useState(false);
	const [previewError, setPreviewError] = useState<string | null>(null);
	const previewAbortControllerRef = useRef<AbortController | null>(null);

	const reset = useCallback(() => {
		setPricePreview(null);
		setPreviewLoading(false);
		setPreviewError(null);
	}, []);

	/** Retry from the fee breakdown: clears the error and shows loading. */
	const retry = useCallback(() => {
		setPreviewError(null);
		setPreviewLoading(true);
	}, []);

	useEffect(() => {
		if (side !== 'buy' || keyPriceStroops == null) {
			setPricePreview(null);
			setPreviewLoading(false);
			return;
		}
		if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
			setPricePreview(null);
			setPreviewLoading(false);
			setPreviewError(null);
			return;
		}
		const timeoutId = window.setTimeout(() => {
			void (async () => {
				if (previewAbortControllerRef.current)
					previewAbortControllerRef.current.abort();
				setPreviewLoading(true);
				setPreviewError(null);
				try {
					const preview = await fetchPricePreview({
						quantity: parsedAmount,
						keyPriceStroops,
						currentSupply: currentSupply ?? 0,
						protocolFeeBps,
						creatorFeeBps,
					});
					setPricePreview(preview);
				} catch (error) {
					if (error instanceof Error && error.name === 'AbortError')
						return;
					setPreviewError(
						error instanceof Error
							? error.message
							: 'Failed to fetch price preview'
					);
					setPricePreview(null);
				} finally {
					setPreviewLoading(false);
				}
			})();
		}, 200);
		return () => clearTimeout(timeoutId);
	}, [
		side,
		parsedAmount,
		keyPriceStroops,
		currentSupply,
		protocolFeeBps,
		creatorFeeBps,
	]);

	return { pricePreview, previewLoading, previewError, reset, retry };
}
