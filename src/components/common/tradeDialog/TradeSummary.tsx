import { useTranslation } from 'react-i18next';
import { useLocaleFormat } from '@/hooks/useLocaleFormat';
import { PRICE_IMPACT_THRESHOLD_PERCENT } from '@/utils/priceImpact.utils';
import NetworkFeeHint from '@/components/common/NetworkFeeHint';
import BuyFeeBreakdown from '@/components/common/BuyFeeBreakdown';
import SellFeeBreakdown from '@/components/common/SellFeeBreakdown';
import SlippageToleranceSelector from '@/components/common/SlippageToleranceSelector';
import PriceImpactWarning from '@/components/common/PriceImpactWarning';
import PriceImpactOverrideCheckbox from '@/components/common/PriceImpactOverrideCheckbox';
import CircuitBreakerStatusIndicator from '@/components/common/CircuitBreakerStatusIndicator';
import type { TradeDialogController } from './hooks/useTradeDialogController';

/**
 * Trade summary (#1610): circuit breaker, network fee, fee breakdowns,
 * estimated total and slippage bounds.
 */
export default function TradeSummary({
	controller: c,
}: {
	controller: TradeDialogController;
}) {
	const { t } = useTranslation();
	const { formatKeyPrice } = useLocaleFormat();
	const { side, isSubmitting = false } = c.props;
	const { quote, preview, amountValid } = c;
	const confirmationOpen = c.submission.confirmationOpen;

	return (
		<>
			{side === 'buy' && (
				<CircuitBreakerStatusIndicator
					impactPercent={quote.priceImpactPercent}
					thresholdPercent={quote.effectiveCircuitBreakerThresholdPercent}
					thresholdBps={quote.effectiveCircuitBreakerThresholdBps}
					isValid={amountValid}
				/>
			)}

			<NetworkFeeHint
				variant="text"
				label={t('swap.networkFeeLabel')}
				fee={c.networkFeeCopy}
				className="text-white/45"
			/>

			{side === 'buy' && amountValid && (
				<BuyFeeBreakdown
					breakdown={preview.pricePreview}
					isLoading={preview.previewLoading}
					error={preview.previewError}
					feeDiscount={c.feeDiscount}
					onRetry={preview.retry}
				/>
			)}
			{side === 'buy' && quote.estimatedTotalStroops != null && (
				<div className="text-xs text-white/45 mt-2">
					{t('swap.estimatedTotal')}{' '}
					<span className="font-semibold text-amber-300/90 tabular-nums">
						{formatKeyPrice(quote.estimatedTotalStroops)}
					</span>
				</div>
			)}
			{side === 'sell' && (
				<SellFeeBreakdown
					grossProceedsStroops={quote.estimatedProceedsStroops}
					launchPenalty={quote.launchPenalty}
				/>
			)}

			{amountValid && (
				<div className="mt-3 border-t border-white/10 pt-3">
					{!confirmationOpen && (
						<SlippageToleranceSelector
							value={c.slippageTolerancePercent}
							onChange={c.setSlippageTolerancePercent}
							disabled={isSubmitting}
						/>
					)}
					{quote.slippageBounds && (
						<p
							className="mt-2 text-[0.7rem] text-white/45"
							data-testid="trade-dialog-slippage-bound"
						>
							{side === 'buy'
								? quote.slippageBounds.maxPriceStroops != null && (
										<>
											{t('swap.maxPrice')}{' '}
											<span className="font-semibold text-white/70 tabular-nums">
												{formatKeyPrice(
													quote.slippageBounds.maxPriceStroops
												)}
											</span>
										</>
									)
								: quote.slippageBounds.minPriceStroops != null && (
										<>
											{t('swap.minPrice')}{' '}
											<span className="font-semibold text-white/70 tabular-nums">
												{formatKeyPrice(
													quote.slippageBounds.minPriceStroops
												)}
											</span>
										</>
									)}
						</p>
					)}
					{!confirmationOpen && (
						<PriceImpactWarning
							impactPercent={quote.priceImpactPercent}
							threshold={PRICE_IMPACT_THRESHOLD_PERCENT}
							className="mt-2"
						/>
					)}
					{!confirmationOpen && c.impactWarningActive && (
						<PriceImpactOverrideCheckbox
							checked={c.impactAcknowledged}
							onChange={checked => {
								console.log(
									'CHECKBOX onChange',
									checked,
									'key',
									c.impactAcknowledgementKey
								);
								c.setAcknowledgedImpactKey(
									checked ? c.impactAcknowledgementKey : null
								);
							}}
						/>
					)}
				</div>
			)}
		</>
	);
}
