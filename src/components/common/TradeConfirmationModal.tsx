import React from 'react';
import { useTranslation } from 'react-i18next';
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { StableButtonContent } from '@/components/ui/stable-button-content';
import { useLocaleFormat } from '@/hooks/useLocaleFormat';
import PriceImpactWarning from '@/components/common/PriceImpactWarning';
import DynamicFeeBreakdown from '@/components/common/DynamicFeeBreakdown';
import { isHighPriceImpact } from '@/utils/priceImpact.utils';
import type { DynamicFeeBreakdown as DynamicFeeBreakdownData } from '@/utils/dynamicFeeRate.utils';
import { ShieldCheck, ArrowRight, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TradeConfirmationModalProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	side: 'buy' | 'sell';
	creatorName: string;
	amount: number;
	unitPriceStroops?: number | null;
	totalStroops?: number | null;
	slippageTolerancePercent: number;
	maxPriceStroops?: number | null;
	minPriceStroops?: number | null;
	priceImpactPercent?: number | null;
	/** Dynamic fee quote from the contract; rendered when provided (#994). */
	feeBreakdown?: DynamicFeeBreakdownData | null;
	/** True while the dynamic fee rate is being fetched from the contract. */
	feeIsLoading?: boolean;
	/** Error message when the dynamic fee rate could not be fetched. */
	feeError?: string | null;
	/** Retry callback for the dynamic fee fetch. */
	onFeeRetry?: () => void;
	onConfirm: () => Promise<void> | void;
	onCancel?: () => void;
	isSubmitting?: boolean;
}

/**
 * Trade confirmation modal showing max_price/min_price bounds and slippage
 * protection controls before transaction submission (#919).
 */
export const TradeConfirmationModal: React.FC<TradeConfirmationModalProps> = ({
	open,
	onOpenChange,
	side,
	creatorName,
	amount,
	unitPriceStroops,
	totalStroops,
	slippageTolerancePercent,
	maxPriceStroops,
	minPriceStroops,
	priceImpactPercent,
	feeBreakdown = null,
	feeIsLoading = false,
	feeError = null,
	onFeeRetry,
	onConfirm,
	onCancel,
	isSubmitting = false,
}) => {
	const { t } = useTranslation();
	const { formatNumber, formatKeyPrice } = useLocaleFormat();
	const isBuy = side === 'buy';
	const title = t(
		isBuy ? 'swap.confirmation.title.buy' : 'swap.confirmation.title.sell'
	);
	const confirmButtonLabel = t(
		isBuy ? 'swap.confirmation.confirm.buy' : 'swap.confirmation.confirm.sell'
	);

	const handleCancel = () => {
		if (isSubmitting) return;
		if (onCancel) {
			onCancel();
		} else {
			onOpenChange(false);
		}
	};

	return (
		<Dialog
			open={open}
			onOpenChange={next => !isSubmitting && onOpenChange(next)}
		>
			<DialogContent
				className="max-w-md border-white/10 bg-[#0b1728] text-white p-6"
				showCloseButton={!isSubmitting}
				showEscapeHint={!isSubmitting}
				onEscapeKeyDown={event => {
					if (isSubmitting) event.preventDefault();
				}}
				onInteractOutside={event => {
					if (isSubmitting) event.preventDefault();
				}}
				data-testid="trade-confirmation-modal"
			>
				<DialogHeader className="space-y-1.5 text-left">
					<div className="flex items-center gap-2">
						<span
							className={cn(
								'rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider',
								isBuy
									? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
									: 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
							)}
							data-testid="confirmation-modal-side-badge"
						>
							{side}
						</span>
						<DialogTitle
							className="text-lg font-bold"
							data-testid="trade-confirmation-modal-title"
						>
							{title}
						</DialogTitle>
					</div>
					<DialogDescription className="text-xs text-white/60">
						{t('swap.confirmation.description')}
					</DialogDescription>
				</DialogHeader>

				<div className="mt-4 space-y-4">
					{/* Trade Overview */}
					<div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
						<div className="flex items-center justify-between text-sm">
							<span className="text-white/60">{t('swap.confirmation.creator')}</span>
							<span className="font-semibold text-white">
								{creatorName}
							</span>
						</div>
						<div className="flex items-center justify-between text-sm">
							<span className="text-white/60">{t('swap.confirmation.quantity')}</span>
							<span
								className="font-mono font-semibold text-white"
								data-testid="confirmation-modal-amount"
							>
								{formatNumber(amount)}{' '}
												{t('swap.confirmation.key', { count: amount })}
							</span>
						</div>
						{unitPriceStroops != null && (
							<div className="flex items-center justify-between text-sm">
								<span className="text-white/60">{t('swap.confirmation.unitPrice')}</span>
								<span className="font-mono text-white/90">
									{formatKeyPrice(unitPriceStroops)}
								</span>
							</div>
						)}
						{totalStroops != null && (
							<div className="flex items-center justify-between border-t border-white/5 pt-2 text-sm">
								<span className="text-white/70 font-medium">
									{t(
												isBuy
													? 'swap.confirmation.estimatedTotal'
													: 'swap.confirmation.estimatedProceeds'
											)}
								</span>
								<span
									className="font-mono text-base font-bold text-amber-300"
									data-testid="confirmation-modal-total"
								>
									{formatKeyPrice(totalStroops)}
								</span>
							</div>
						)}
					</div>

					{/* Dynamic fee breakdown (#994) — rendered whenever a fee quote
					    or its fetch state is supplied by the parent. */}
					{(feeBreakdown || feeIsLoading || feeError) && (
						<DynamicFeeBreakdown
							breakdown={feeBreakdown}
							isLoading={feeIsLoading}
							error={feeError}
							onRetry={onFeeRetry ?? (() => {})}
						/>
					)}

					{/* Slippage Protection Bounds */}
					<div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.05] p-4 space-y-3">
						<div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
							<ShieldCheck className="h-4 w-4 text-amber-400" />
							<span>{t('swap.confirmation.slippageControls')}</span>
						</div>

						<div className="flex items-center justify-between text-sm">
							<span className="text-white/70">{t('swap.confirmation.tolerance')}</span>
							<span
								className="font-mono font-bold text-amber-300"
								data-testid="confirmation-modal-slippage"
							>
								{slippageTolerancePercent}%
							</span>
						</div>

						{isBuy && maxPriceStroops != null && (
							<div className="flex items-center justify-between text-sm border-t border-amber-500/10 pt-2">
								<div className="flex items-center gap-1 text-white/80">
									<span className="font-medium">
										{t('swap.confirmation.maxPrice')}
									</span>
								</div>
								<span
									className="font-mono font-bold text-amber-300 text-sm"
									data-testid="confirmation-modal-max-price"
								>
									{formatKeyPrice(maxPriceStroops)}
								</span>
							</div>
						)}

						{!isBuy && minPriceStroops != null && (
							<div className="flex items-center justify-between text-sm border-t border-amber-500/10 pt-2">
								<div className="flex items-center gap-1 text-white/80">
									<span className="font-medium">
										{t('swap.confirmation.minPrice')}
									</span>
								</div>
								<span
									className="font-mono font-bold text-amber-300 text-sm"
									data-testid="confirmation-modal-min-price"
								>
									{formatKeyPrice(minPriceStroops)}
								</span>
							</div>
						)}

						<div className="flex items-start gap-1.5 text-[11px] text-white/50">
							<Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-400/70" />
							<p>
								{isBuy
									? t('swap.confirmation.revertBuy', { price: formatKeyPrice(maxPriceStroops) })
									: t('swap.confirmation.revertSell', { price: formatKeyPrice(minPriceStroops) })}
							</p>
						</div>
					</div>

					{/* Price Impact Warning if exceeds 5% */}
					{priceImpactPercent != null &&
						isHighPriceImpact(
							priceImpactPercent,
							slippageTolerancePercent
						) && (
							<div data-testid="confirmation-modal-impact-warning">
								<PriceImpactWarning
									impactPercent={priceImpactPercent}
									threshold={slippageTolerancePercent}
								/>
							</div>
						)}
				</div>

				<DialogFooter className="mt-6 flex flex-row items-center justify-between gap-3 sm:justify-between">
					<Button
						type="button"
						variant="ghost"
						onClick={handleCancel}
						disabled={isSubmitting}
						data-testid="confirmation-modal-cancel"
						className="text-white/70 hover:text-white"
					>
						{t('swap.confirmation.back')}
					</Button>
					<Button
						type="button"
						onClick={onConfirm}
						disabled={isSubmitting}
						aria-busy={isSubmitting || undefined}
						data-testid="confirmation-modal-confirm"
						className={cn(
							'font-semibold',
							isBuy
								? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
								: 'bg-rose-500 hover:bg-rose-400 text-white'
						)}
					>
						<StableButtonContent
							isLoading={isSubmitting}
							loadingLabel="Submitting…"
						>
							<span className="flex items-center gap-1.5">
								{confirmButtonLabel}
								<ArrowRight className="h-4 w-4" />
							</span>
						</StableButtonContent>
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};

export default TradeConfirmationModal;
