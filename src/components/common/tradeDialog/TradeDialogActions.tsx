import { Button } from '@/components/ui/button';
import { StableButtonContent } from '@/components/ui/stable-button-content';
import { UnavailableAction } from '@/components/ui/unavailable-action';
import type { TradeDialogController } from './hooks/useTradeDialogController';

/** Cancel and confirm buttons (#1610). */
export default function TradeDialogActions({
	controller: c,
}: {
	controller: TradeDialogController;
}) {
	const { side, isSubmitting = false, onOpenChange } = c.props;
	const { guards, preview } = c;

	return (
		<>
			<Button
				type="button"
				variant="ghost"
				onClick={() => onOpenChange(false)}
				disabled={c.isBusy}
				data-focus-order="2"
				data-testid="trade-dialog-cancel"
			>
				Cancel
			</Button>
			<UnavailableAction
				disabled={
					c.simulatedTrade.isBlocked ||
					guards.frozen ||
					guards.paused ||
					(side === 'sell' && guards.isFloorActive)
				}
				reason={c.unavailableReason}
			>
				<Button
					type="button"
					onClick={() => {
						console.log('CONFIRM CLICK; confirmDisabled=', c.confirmDisabled, 'paused=', c.guards.paused, 'isPaused=', c.guards.isPaused, 'frozen=', c.guards.frozen, 'tradingPausedProp=', c.props.tradingPaused, 'previewLoading=', c.preview.previewLoading, 'previewError=', c.preview.previewError, 'amountValid=', c.amountValid, 'exceedsLiquidity=', c.quote.exceedsLiquidityDepth, 'atCap=', c.guards.atCap, 'nonceBusy=', c.nonceTradeSide && Boolean(c.activeAddress) && (c.tradeNonce.isLoading || c.tradeNonce.isRefreshing));
						void c.submission.handleConfirm();
					}}
					disabled={
						c.confirmDisabled ||
						(side === 'buy' &&
							(preview.previewLoading ||
								preview.previewError != null)) ||
						guards.paused
					}
					aria-busy={isSubmitting || undefined}
					title={
						c.guards.isPaused
							? 'Trading suspended: contract is paused'
							: c.unavailableReason ?? undefined
					}
					data-focus-order="3"
					data-testid="trade-dialog-confirm"
				>
					<StableButtonContent
						isLoading={isSubmitting}
						loadingLabel="Submitting…"
					>
						{c.confirmLabel}
					</StableButtonContent>
				</Button>
			</UnavailableAction>
		</>
	);
}
