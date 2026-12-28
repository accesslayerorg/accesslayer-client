import { useMemo } from 'react';
import { estimateSellProceeds } from '@/utils/keyPriceDisplay.utils';
import { calculateLaunchPenalty } from '@/utils/launchPenalty.utils';
import {
	buildDynamicFeeBreakdown,
	type ContractDynamicFeeRate,
	type DynamicFeeBreakdown,
} from '@/utils/dynamicFeeRate.utils';
import type { FeeBreakdown } from '@/utils/pricePreview.utils';
import type { KeyConfig } from '@/services/course.service';
import { evaluateCircuitBreakerStatus } from '@/utils/circuitBreaker.utils';
import { calculateTradePriceImpact } from '@/utils/priceImpact.utils';
import {
	computeSlippageBounds,
	type SlippageBounds,
} from '@/utils/slippageTolerance.utils';
import {
	classifyLiquidityDepth,
	computeMaxBuyWithinSlippage,
} from '@/utils/liquidityDepth.utils';
import type { TradeSide } from '../tradeDialog.types';

export interface UseTradeQuoteOptions {
	side: TradeSide;
	parsedAmount: number;
	amountValid: boolean;
	keyPriceStroops: number | null | undefined;
	currentSupply: number | null | undefined;
	createdAtLedger: number | null | undefined;
	currentLedger: number | null | undefined;
	launchPenaltyBps: number | null | undefined;
	pricePreview: FeeBreakdown | null;
	slippageTolerancePercent: number;
	keyConfig: KeyConfig | null | undefined;
	circuitBreakerThresholdPercent: number | null | undefined;
	circuitBreakerThresholdBps: number | null | undefined;
	dynamicFeeRates: ContractDynamicFeeRate;
	xlmUsdRate: number | null;
}

/**
 * Derived trade numbers (#1610): estimates, launch penalty, slippage bounds,
 * price impact, circuit breaker, liquidity depth and the dynamic fee
 * breakdown. Pure calculations, no side effects.
 */
export function useTradeQuote({
	side,
	parsedAmount,
	amountValid,
	keyPriceStroops,
	currentSupply,
	createdAtLedger,
	currentLedger,
	launchPenaltyBps,
	pricePreview,
	slippageTolerancePercent,
	keyConfig,
	circuitBreakerThresholdPercent,
	circuitBreakerThresholdBps,
	dynamicFeeRates,
	xlmUsdRate,
}: UseTradeQuoteOptions) {
	const priceImpactPercent = useMemo(() => {
		if (
			!amountValid ||
			!Number.isFinite(parsedAmount) ||
			(side !== 'buy' && side !== 'sell')
		)
			return 0;
		return calculateTradePriceImpact({
			side,
			quantity: parsedAmount,
			currentSupply: currentSupply ?? 0,
		});
	}, [amountValid, parsedAmount, side, currentSupply]);

	const effectiveCircuitBreakerThresholdPercent =
		circuitBreakerThresholdPercent ??
		keyConfig?.circuitBreakerThresholdPercent ??
		null;
	const effectiveCircuitBreakerThresholdBps =
		circuitBreakerThresholdBps ??
		keyConfig?.circuitBreakerThresholdBps ??
		null;

	const circuitBreakerStatus = useMemo(() => {
		if (side !== 'buy' || !amountValid) return null;
		return evaluateCircuitBreakerStatus({
			impactPercent: priceImpactPercent,
			thresholdPercent: effectiveCircuitBreakerThresholdPercent,
			thresholdBps: effectiveCircuitBreakerThresholdBps,
		});
	}, [
		side,
		amountValid,
		priceImpactPercent,
		effectiveCircuitBreakerThresholdPercent,
		effectiveCircuitBreakerThresholdBps,
	]);

	const isCircuitBreakerBreached = Boolean(
		side === 'buy' && circuitBreakerStatus?.isBreached
	);

	// Liquidity depth (#1108): max keys buyable within the slippage tolerance.
	const liquidityMaxDepth = useMemo(
		() =>
			side === 'buy' && currentSupply != null
				? computeMaxBuyWithinSlippage({
						currentSupply,
						slippageTolerancePercent,
					})
				: null,
		[side, currentSupply, slippageTolerancePercent]
	);
	const liquidityDepthStatus =
		liquidityMaxDepth != null
			? classifyLiquidityDepth(parsedAmount, liquidityMaxDepth)
			: 'ok';
	const exceedsLiquidityDepth = liquidityDepthStatus === 'exceeded';

	const estimatedProceedsStroops = useMemo(() => {
		if (
			side !== 'sell' ||
			!Number.isFinite(parsedAmount) ||
			parsedAmount <= 0
		)
			return null;
		return estimateSellProceeds(keyPriceStroops, currentSupply, parsedAmount);
	}, [side, keyPriceStroops, currentSupply, parsedAmount]);

	const launchPenalty = useMemo(
		() =>
			calculateLaunchPenalty(
				estimatedProceedsStroops,
				createdAtLedger,
				currentLedger,
				launchPenaltyBps
			),
		[
			estimatedProceedsStroops,
			createdAtLedger,
			currentLedger,
			launchPenaltyBps,
		]
	);

	const estimatedTotalStroops = useMemo(() => {
		if (
			side !== 'buy' ||
			!Number.isFinite(parsedAmount) ||
			parsedAmount <= 0 ||
			keyPriceStroops == null
		)
			return null;
		return keyPriceStroops * parsedAmount;
	}, [side, keyPriceStroops, parsedAmount]);

	const slippageReferencePriceStroops = useMemo(() => {
		if (side === 'buy')
			return pricePreview?.totalCostStroops ?? estimatedTotalStroops ?? null;
		return estimatedProceedsStroops;
	}, [side, pricePreview, estimatedTotalStroops, estimatedProceedsStroops]);

	const slippageBounds = useMemo<SlippageBounds | null>(() => {
		if (
			slippageReferencePriceStroops == null ||
			(side !== 'buy' && side !== 'sell')
		)
			return null;
		return computeSlippageBounds(
			side,
			slippageReferencePriceStroops,
			slippageTolerancePercent
		);
	}, [side, slippageReferencePriceStroops, slippageTolerancePercent]);

	const dynamicFeeBreakdown = useMemo<DynamicFeeBreakdown | null>(() => {
		if (side === 'buy') {
			if (
				!amountValid ||
				parsedAmount <= 0 ||
				estimatedTotalStroops == null ||
				estimatedTotalStroops <= 0
			) {
				return null;
			}
		} else if (
			!amountValid ||
			parsedAmount <= 0 ||
			estimatedProceedsStroops == null ||
			estimatedProceedsStroops <= 0
		) {
			return null;
		}

		return buildDynamicFeeBreakdown({
			// Fees are computed on the gross key cost / gross proceeds — never
			// on the fee-inclusive total — so components never compound.
			notionalStroops:
				side === 'buy' ? estimatedTotalStroops : estimatedProceedsStroops,
			rates: dynamicFeeRates,
			isSell: side === 'sell',
			xlmUsdRate,
		});
	}, [
		side,
		amountValid,
		parsedAmount,
		estimatedTotalStroops,
		estimatedProceedsStroops,
		dynamicFeeRates,
		xlmUsdRate,
	]);

	return {
		priceImpactPercent,
		effectiveCircuitBreakerThresholdPercent,
		effectiveCircuitBreakerThresholdBps,
		isCircuitBreakerBreached,
		liquidityMaxDepth,
		liquidityDepthStatus,
		exceedsLiquidityDepth,
		estimatedProceedsStroops,
		launchPenalty,
		estimatedTotalStroops,
		slippageReferencePriceStroops,
		slippageBounds,
		dynamicFeeBreakdown,
	};
}
