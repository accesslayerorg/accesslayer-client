import { useState, useEffect, useRef } from 'react';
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
import { formatDisplayKeyPrice } from '@/utils/keyPriceDisplay.utils';
import { formatNumber } from '@/utils/numberFormat.utils';
import { formatAbsoluteDateTime } from '@/utils/time.utils';
import { STROOPS_PER_XLM } from '@/constants/stellar';
import {
	useKeyBuyback,
	useSubmitKeyBuybackMutation,
	type KeyBuybackReceipt,
} from '@/hooks/useKeyBuyback';
import { CheckCircle2, Copy, Check } from 'lucide-react';
import { copyTextToClipboard } from '@/utils/clipboard.utils';
import showToast from '@/utils/toast.util';
import DemoDataBanner from '@/components/common/DemoDataBanner';
import { getSimulatedActionState } from '@/utils/demoMode.utils';

export interface KeyBuybackModalProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	creatorId: string;
	creatorTitle: string;
	holdingsCount: number;
	buybackPriceStroops?: number;
	expiryDate?: string | null;
	terms?: string | null;
	userAddress?: string;
	onSettled?: (receipt: KeyBuybackReceipt) => void;
}

export const DEFAULT_BUYBACK_TERMS =
	'Real contract buyback execution is not currently supported in this client. In demo mode, this action runs as a local simulation only and does not submit a wallet transaction or on-chain settlement.';

export default function KeyBuybackModal({
	open,
	onOpenChange,
	creatorId,
	creatorTitle,
	holdingsCount,
	buybackPriceStroops: explicitPriceStroops,
	expiryDate: explicitExpiryDate,
	userAddress,
	onSettled,
}: KeyBuybackModalProps) {
	const [receipt, setReceipt] = useState<KeyBuybackReceipt | null>(null);
	const [copiedTx, setCopiedTx] = useState(false);
	const [selectedQuantity, setSelectedQuantity] = useState(holdingsCount);
	const triggerElementRef = useRef<HTMLElement | null>(null);

	const { data: contractBuyback } = useKeyBuyback(creatorId, open);
	const buybackPriceStroops =
		explicitPriceStroops != null && explicitPriceStroops > 0
			? explicitPriceStroops
			: (contractBuyback?.buybackPriceStroops ?? 0);
	const expiryDate = explicitExpiryDate ?? contractBuyback?.expiryDate;

	const buybackMutation = useSubmitKeyBuybackMutation(userAddress);
	const simulatedBuyback = getSimulatedActionState('key-buybacks');
	const isSubmitting = buybackMutation.isPending;

	const maxQuantity = Math.max(0, Math.floor(holdingsCount));
	const quantity = Math.min(
		maxQuantity,
		Math.max(0, Math.floor(Number.isFinite(selectedQuantity) ? selectedQuantity : 0))
	);

	useEffect(() => {
		if (open) {
			triggerElementRef.current = document.activeElement as HTMLElement | null;
			setSelectedQuantity(Math.max(0, Math.floor(holdingsCount)));
		} else {
			// Reset receipt state after closed
			const timer = setTimeout(() => {
				setReceipt(null);
				setCopiedTx(false);
			}, 200);
			return () => clearTimeout(timer);
		}
	}, [open, holdingsCount]);

	const totalPayoutStroops = quantity * buybackPriceStroops;
	const totalPayoutXlm = totalPayoutStroops / STROOPS_PER_XLM;

	const handleConfirmBuyback = async () => {
		if (quantity <= 0 || isSubmitting) return;

		if (simulatedBuyback.isBlocked) {
			return;
		}
		try {
			const result = await buybackMutation.mutateAsync({
				creatorId,
				quantity,
				buybackPriceStroops,
			});
			setReceipt(result);
			onSettled?.(result);
		} catch {
			// Toast is handled by mutation error callback
		}
	};

	const handleCopyTx = async (txHash: string) => {
		try {
			await copyTextToClipboard(txHash);
			setCopiedTx(true);
			setTimeout(() => setCopiedTx(false), 2000);
		} catch {
			showToast.error('Could not copy the simulated reference. Please copy it manually.');
		}
	};

	const handleClose = () => {
		if (isSubmitting) return;
		onOpenChange(false);
	};

	const formattedExpiry = expiryDate
		? formatAbsoluteDateTime(expiryDate) ?? expiryDate
		: 'Open exit window';

	return (
		<Dialog
			open={open}
			onOpenChange={next => {
				if (!isSubmitting) {
					onOpenChange(next);
				}
			}}
		>
			<DialogContent
				className="max-w-md border-white/10 bg-[#0a1526]/95 text-white backdrop-blur-xl"
				showCloseButton={!isSubmitting}
				showEscapeHint={!isSubmitting}
				data-testid="key-buyback-modal"
				onCloseAutoFocus={event => {
					event.preventDefault();
					triggerElementRef.current?.focus();
				}}
				onEscapeKeyDown={event => {
					if (isSubmitting) event.preventDefault();
				}}
				onInteractOutside={event => {
					if (isSubmitting) event.preventDefault();
				}}
			>
				{receipt ? (
					/* Post-exit simulated result state */
					<div className="space-y-5 py-2">
						<div className="flex flex-col items-center text-center">
							<div className="flex size-14 items-center justify-center rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 mb-3 shadow-lg shadow-emerald-500/10">
								<CheckCircle2 className="size-8" />
							</div>
							<DialogTitle
								className="text-xl font-bold font-grotesque text-white tracking-tight"
								data-testid="buyback-settlement-confirmed"
							>
								Simulated Exit Complete
							</DialogTitle>
							<DialogDescription className="text-sm text-white/70 mt-1">
								Demo-mode simulation recorded for your{' '}
								<span className="font-semibold text-white">
									{creatorTitle}
								</span>{' '}
								key exit. No wallet transaction or on-chain settlement occurred.
							</DialogDescription>
						</div>

						<div
							className="rounded-xl border border-emerald-500/20 bg-emerald-950/10 p-4 space-y-3 text-sm"
							data-testid="buyback-settlement-receipt"
						>
							<div className="flex items-center justify-between pb-2 border-b border-white/10">
								<span className="text-white/60">Status</span>
								<span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-400">
									<Check className="size-3" /> Simulated
								</span>
							</div>

							<div className="flex items-center justify-between">
								<span className="text-white/60">Keys exited (simulated)</span>
								<span className="font-semibold text-white tabular-nums">
									{formatNumber(receipt.quantity)}
								</span>
							</div>

							<div className="flex items-center justify-between">
								<span className="text-white/60">Floor price per key</span>
								<span className="font-semibold text-white tabular-nums">
									{formatDisplayKeyPrice(receipt.buybackPriceStroops)}
								</span>
							</div>

							<div className="flex items-center justify-between">
								<span className="text-white/60">Simulated proceeds</span>
								<span className="font-bold text-emerald-400 tabular-nums text-base">
									{formatNumber(
										receipt.totalPayoutStroops / STROOPS_PER_XLM,
										{
											minimumFractionDigits: 2,
											maximumFractionDigits: 4,
										}
									)}{' '}
									XLM
								</span>
							</div>

							<div className="flex items-center justify-between pt-1">
								<span className="text-white/60">Recorded at</span>
								<span className="text-xs text-white/80 tabular-nums">
									{formatAbsoluteDateTime(receipt.settledAt) ??
										receipt.settledAt}
								</span>
							</div>

							<div className="pt-2 border-t border-white/10">
								<div className="flex items-center justify-between text-xs text-white/60 mb-1">
									<span>Simulated reference</span>
									<button
										type="button"
										onClick={() => {
											void handleCopyTx(receipt.txHash);
										}}
										className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 font-medium transition-colors"
										title="Copy simulated reference"
									>
										{copiedTx ? (
											<>
												<Check className="size-3 text-emerald-400" />
												<span className="text-emerald-400">Copied</span>
											</>
										) : (
											<>
												<Copy className="size-3" />
												<span>Copy</span>
											</>
										)}
									</button>
								</div>
								<p className="font-mono text-xs text-white/80 break-all select-all bg-black/30 p-2 rounded border border-white/5">
									{receipt.txHash}
								</p>
							</div>

							<p className="text-xs text-white/50 text-center pt-1 italic">
								{receipt.quantity >= holdingsCount
									? 'Simulated exit applied locally. 0 keys remaining in this demo portfolio view.'
									: `Simulated exit applied locally. ${formatNumber(Math.max(0, holdingsCount - receipt.quantity))} keys remaining in this demo portfolio view.`}
							</p>
						</div>

						<DialogFooter className="sm:justify-end">
							<Button
								type="button"
								onClick={handleClose}
								className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold"
								data-testid="buyback-done-button"
							>
								Done
							</Button>
						</DialogFooter>
					</div>
				) : (
					/* Review Terms & Confirmation State */
					<div className="space-y-5 py-1">
						<DialogHeader>
							<DialogTitle className="text-xl font-bold font-grotesque text-white tracking-tight">
								Confirm Key Buyback
							</DialogTitle>
							<DialogDescription className="text-sm text-white/70">
								Review a simulated demo exit for your position in{' '}
								<span className="font-semibold text-white">
									{creatorTitle}
								</span>
								. Real contract buyback execution is not currently supported.
							</DialogDescription>
						</DialogHeader>

						<DemoDataBanner feature="key-buybacks" />
						{simulatedBuyback.isBlocked && simulatedBuyback.blockedReason && (
							<p
								className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
								data-testid="buyback-blocked-reason"
								role="status"
							>
								{simulatedBuyback.blockedReason}
							</p>
						)}

						{/* Breakdown Card */}
						<div className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm">
							<div className="flex items-center justify-between gap-3">
								<label
									htmlFor="buyback-quantity"
									className="text-white/60"
								>
									Keys to exit
								</label>
								<div className="flex items-center gap-2">
									<input
										id="buyback-quantity"
										data-testid="buyback-quantity-input"
										type="number"
										inputMode="numeric"
										min={1}
										max={maxQuantity}
										step={1}
										value={quantity}
										onChange={e =>
											setSelectedQuantity(Number(e.target.value))
										}
										disabled={
											isSubmitting ||
											maxQuantity <= 0 ||
											simulatedBuyback.isBlocked
										}
										className="w-24 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-right text-sm text-white tabular-nums outline-none focus:border-amber-400/40"
									/>
									<span className="text-xs text-white/45">
										/ {formatNumber(maxQuantity)}
									</span>
								</div>
							</div>

							<div className="flex items-center justify-between">
								<span className="text-white/60">Floor price</span>
								<span className="font-semibold text-white tabular-nums">
									{formatDisplayKeyPrice(buybackPriceStroops)}
								</span>
							</div>

							<div className="flex items-center justify-between">
								<span className="text-white/60">Exit window</span>
								<span className="font-medium text-white/80 tabular-nums text-xs">
									{formattedExpiry}
								</span>
							</div>

							<div className="h-px bg-white/10 my-1" />

							<div className="flex items-center justify-between">
									<span className="font-medium text-white/80">
										Simulated proceeds at floor price
									</span>
								<span
									className="text-base font-bold text-amber-300 tabular-nums"
									data-testid="buyback-total-proceeds"
								>
									{formatNumber(totalPayoutXlm, {
										minimumFractionDigits: 2,
										maximumFractionDigits: 4,
									})}{' '}
									XLM
								</span>
							</div>
						</div>

						<p
							className="text-xs text-white/55 leading-relaxed"
							data-testid="buyback-terms"
						>
							{DEFAULT_BUYBACK_TERMS}
						</p>

						<DialogFooter className="sm:justify-between gap-3">
							<Button
								type="button"
								variant="ghost"
								onClick={handleClose}
								disabled={isSubmitting}
								className="text-white/70 hover:text-white"
								data-testid="cancel-buyback-button"
							>
								Cancel
							</Button>
							<Button
								type="button"
								onClick={() => {
									void handleConfirmBuyback();
								}}
								disabled={
									isSubmitting ||
									quantity <= 0 ||
									simulatedBuyback.isBlocked
								}
								title={simulatedBuyback.blockedReason ?? undefined}
								aria-busy={isSubmitting || undefined}
								className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold"
								data-testid="confirm-buyback-button"
							>
								<StableButtonContent
									isLoading={isSubmitting}
									loadingLabel="Simulating exit..."
								>
									Confirm simulated exit
								</StableButtonContent>
							</Button>
						</DialogFooter>
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}
