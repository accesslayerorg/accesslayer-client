import { useEffect, useState } from 'react';
import { TRADE_FEE_ESTIMATE } from '@/constants/fees';
import {
	fetchTradeNetworkFeeEstimate,
	formatTransactionFeeDisplay,
	type NetworkFeeDataProvider,
} from '@/utils/transactionFee.utils';
import type { NetworkFeeEstimateState, TradeSide } from '../tradeDialog.types';

export interface UseNetworkFeeEstimateOptions {
	open: boolean;
	amountValid: boolean;
	provider: NetworkFeeDataProvider | undefined;
	parsedAmount: number;
	side: TradeSide;
}

/** Fetches the network fee estimate and returns its display copy (#1610). */
export function useNetworkFeeEstimate({
	open,
	amountValid,
	provider,
	parsedAmount,
	side,
}: UseNetworkFeeEstimateOptions) {
	const [estimate, setEstimate] = useState<NetworkFeeEstimateState>({
		status: 'idle',
		fee: null,
	});

	useEffect(() => {
		if (!open) {
			setEstimate({ status: 'idle', fee: null });
			return;
		}
		if (!amountValid || !provider) {
			setEstimate({ status: 'error', fee: null });
			return;
		}
		let cancelled = false;
		setEstimate({ status: 'loading', fee: null });
		const feeSide = side === 'buy' || side === 'sell' ? side : 'buy';
		fetchTradeNetworkFeeEstimate(provider, {
			side: feeSide,
			amount: parsedAmount,
		})
			.then(fee => {
				if (cancelled) return;
				setEstimate(
					fee == null
						? { status: 'error', fee: null }
						: { status: 'success', fee }
				);
			})
			.catch(() => {
				if (!cancelled) setEstimate({ status: 'error', fee: null });
			});
		return () => {
			cancelled = true;
		};
	}, [amountValid, provider, open, parsedAmount, side]);

	const formatted = formatTransactionFeeDisplay(
		estimate.status === 'success'
			? estimate.fee
			: TRADE_FEE_ESTIMATE.DEFAULT_NETWORK_FEE,
		{ unit: TRADE_FEE_ESTIMATE.UNIT }
	);
	const networkFeeCopy =
		estimate.status === 'loading'
			? 'Estimating...'
			: estimate.status === 'error'
				? 'Cannot estimate network fee'
				: formatted;

	return { estimate, networkFeeCopy };
}
