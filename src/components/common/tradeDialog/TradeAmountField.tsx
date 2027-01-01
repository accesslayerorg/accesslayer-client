import { useTranslation } from 'react-i18next';
import { useLocaleFormat } from '@/hooks/useLocaleFormat';
import { cn } from '@/lib/utils';
import PercentageBadge from '@/components/common/PercentageBadge';
import LiquidityDepthIndicator from '@/components/common/LiquidityDepthIndicator';
import type { TradeDialogController } from './hooks/useTradeDialogController';

/** Amount input, MAX button, validation and holdings (#1610). */
export default function TradeAmountField({
	controller: c,
}: {
	controller: TradeDialogController;
}) {
	const { t } = useTranslation();
	const { formatNumber } = useLocaleFormat();
	const { side, availableHoldings, isSubmitting = false } = c.props;
	const { atCap, isPaused, frozen, isFloorActive, maxBuyable } = c.guards;
	const { amountText, parsedAmount, adjustmentNote } = c.amount;
	const inputLocked =
		atCap || isPaused || frozen || (side === 'sell' && isFloorActive);

	return (
		<>
			<div className="text-sm text-white/70">{t('swap.amount')}</div>
			<div className="relative flex items-center">
				<input
					ref={c.amountInputRef}
					inputMode="decimal"
					value={amountText}
					onChange={event => c.amount.handleChange(event.target.value)}
					onBlur={c.amount.handleBlur}
					disabled={isSubmitting || inputLocked}
					className={cn(
						'w-full rounded-xl border bg-white/[0.04] px-3 py-2 pr-16 text-white outline-none transition-colors',
						'border-white/10 focus:border-amber-500/50 focus:ring-2 focus:ring-amber-500/15',
						c.showError ? 'border-red-500/60' : '',
						inputLocked ? 'opacity-40 cursor-not-allowed' : ''
					)}
					aria-label={t('swap.amountAria')}
					aria-describedby={c.showError ? 'trade-amount-error' : undefined}
					aria-invalid={c.showError || undefined}
					data-focus-order="1"
					data-testid="trade-dialog-amount"
				/>
				<button
					type="button"
					data-testid="trade-dialog-max-button"
					onClick={c.amount.handleMaxClick}
					disabled={
						isSubmitting ||
						frozen ||
						(side === 'buy' && (atCap || isPaused)) ||
						(side === 'sell' && (availableHoldings <= 0 || isFloorActive))
					}
					className="absolute right-2 rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-xs font-bold text-amber-300 transition-colors hover:bg-amber-400/20 active:scale-95 disabled:pointer-events-none disabled:opacity-40"
				>
					{t('swap.max')}
				</button>
			</div>

			{side === 'buy' && adjustmentNote && (
				<div
					className="text-xs text-amber-400 font-medium animate-in fade-in duration-200"
					data-testid="buy-qty-adjustment-note"
				>
					{adjustmentNote}
				</div>
			)}

			{c.showError && (
				<p
					id="trade-amount-error"
					role="alert"
					className="text-xs text-red-300"
					data-testid="trade-dialog-amount-error"
				>
					{c.validationError}
				</p>
			)}

			{side === 'buy' && maxBuyable !== null && !atCap && (
				<p className="text-xs text-white/40">
					{t('swap.maxYouCanBuy')}{' '}
					<span className="font-semibold text-white/60">
						{formatNumber(maxBuyable)}{' '}
						{t('swap.keysCount', { count: maxBuyable })}
					</span>
				</p>
			)}

			{side === 'buy' && c.quote.liquidityMaxDepth != null && (
				<LiquidityDepthIndicator
					maxDepth={c.quote.liquidityMaxDepth}
					slippageTolerancePercent={c.slippageTolerancePercent}
					status={c.quote.liquidityDepthStatus}
				/>
			)}

			<div className="flex flex-wrap items-center gap-2 text-xs text-white/45">
				<span
					aria-label={t('swap.holdingsAria', {
						count: formatNumber(availableHoldings),
					})}
				>
					{t('swap.holdings', {
						count: formatNumber(availableHoldings),
					})}
				</span>
				{(side === 'sell' || side === 'stake' || side === 'transfer') &&
					availableHoldings > 0 &&
					Number.isFinite(parsedAmount) &&
					parsedAmount > 0 && (
						<PercentageBadge
							label={t('swap.ofHoldings')}
							value={(parsedAmount / availableHoldings) * 100}
							tone={
								parsedAmount > availableHoldings
									? 'negative'
									: 'neutral'
							}
						/>
					)}
			</div>
		</>
	);
}
