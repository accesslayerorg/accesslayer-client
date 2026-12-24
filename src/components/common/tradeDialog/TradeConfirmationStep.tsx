import TradeConfirmationModal from '@/components/common/TradeConfirmationModal';
import type { TradeDialogController } from './hooks/useTradeDialogController';

/**
 * Optional confirmation step (#919) for buys and sells, with the live
 * dynamic fee breakdown (#994) and nonce state (#1610).
 */
export default function TradeConfirmationStep({
	controller: c,
}: {
	controller: TradeDialogController;
}) {
	const { side, creatorName, keyPriceStroops, isSubmitting = false } = c.props;
	if (side !== 'buy' && side !== 'sell') return null;

	const { quote, submission, tradeNonce, feeRates } = c;

	return (
		<TradeConfirmationModal
			open={submission.confirmationOpen}
			onOpenChange={submission.setConfirmationOpen}
			side={side}
			creatorName={creatorName}
			amount={c.amount.parsedAmount}
			unitPriceStroops={keyPriceStroops}
			totalStroops={quote.slippageReferencePriceStroops}
			feeBreakdown={quote.dynamicFeeBreakdown}
			feeIsLoading={feeRates.isLoading}
			feeError={feeRates.error}
			onFeeRetry={feeRates.retry}
			keyId={c.props.creatorId ?? null}
			slippageTolerancePercent={c.slippageTolerancePercent}
			onSlippageChange={c.setSlippageTolerancePercent}
			maxPriceStroops={quote.slippageBounds?.maxPriceStroops ?? null}
			minPriceStroops={quote.slippageBounds?.minPriceStroops ?? null}
			priceImpactPercent={quote.priceImpactPercent}
			onConfirm={async () => {
				if (quote.isCircuitBreakerBreached) return;
				await submission.executeConfirmedTrade();
				submission.setConfirmationOpen(false);
			}}
			nonceState={
				c.nonceTradeSide && Boolean(c.activeAddress)
					? {
							nonce: tradeNonce.nonce,
							formattedCountdown: tradeNonce.formattedCountdown,
							remainingSeconds: tradeNonce.remainingSeconds,
							isLoading: tradeNonce.isLoading,
							isRefreshing: tradeNonce.isRefreshing,
							error: tradeNonce.error,
							needsResignPrompt: tradeNonce.needsResignPrompt,
							onRetry: () => {
								void tradeNonce.refreshNonce();
							},
						}
					: null
			}
			onStaleNonceError={tradeNonce.handleNonceError}
			onCancel={() => submission.setConfirmationOpen(false)}
			isSubmitting={isSubmitting}
		/>
	);
}
