import { useCallback, useEffect, useRef } from 'react';
import type { TradeSide } from '../tradeDialog.types';

export interface UsePricePreviewFailureLoggingOptions {
	open: boolean;
	side: TradeSide;
	keyPriceStroops: number | null | undefined;
	estimatedProceedsStroops: number | null;
	creatorName: string;
	parsedAmount: number;
}

/**
 * Logs (once per opening) when a price preview cannot be shown (#1610).
 * Silent in tests.
 */
export function usePricePreviewFailureLogging({
	open,
	side,
	keyPriceStroops,
	estimatedProceedsStroops,
	creatorName,
	parsedAmount,
}: UsePricePreviewFailureLoggingOptions) {
	const logged = useRef(false);

	const reset = useCallback(() => {
		logged.current = false;
	}, []);

	useEffect(() => {
		if (process.env.NODE_ENV === 'test' || !open || logged.current) return;
		if (side === 'buy' && keyPriceStroops == null) {
			console.debug('[price-preview-failure]', {
				creator_name: creatorName,
				quantity: Number.isFinite(parsedAmount) ? parsedAmount : null,
				side: 'buy',
				reason: 'key_price_missing',
				timestamp: new Date().toISOString(),
			});
			logged.current = true;
		}
	}, [open, side, keyPriceStroops, creatorName, parsedAmount]);

	useEffect(() => {
		if (process.env.NODE_ENV === 'test' || !open || logged.current) return;
		if (side === 'sell' && estimatedProceedsStroops == null) {
			console.debug('[price-preview-failure]', {
				creator_name: creatorName,
				quantity: Number.isFinite(parsedAmount) ? parsedAmount : null,
				side: 'sell',
				reason: 'estimate_unavailable',
				timestamp: new Date().toISOString(),
			});
			logged.current = true;
		}
	}, [open, side, estimatedProceedsStroops, creatorName, parsedAmount]);

	return { reset };
}
