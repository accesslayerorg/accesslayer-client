import { useState } from 'react';
import toast from 'react-hot-toast';
import { useAccount } from 'wagmi';
import { Button } from '@/components/ui/button';
import SpotlightBidPlacedToast from '@/components/auction/SpotlightBidPlacedToast';
import { usePlaceSpotlightBidMutation } from '@/hooks/useCreatorContractActions';
import type { SpotlightSlot } from '@/services/spotlightAuction.service';
import {
	computeSpotlightFeeBreakdown,
	getMinimumSpotlightBid,
	validateSpotlightBid,
} from '@/utils/spotlightAuction.utils';
import { formatAuctionBidAmount } from '@/utils/auctionBid.utils';
import DemoDataBanner from '@/components/common/DemoDataBanner';
import { getSimulatedActionState } from '@/utils/demoMode.utils';

const fieldClass =
	'w-full rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-white/30 outline-none transition-colors focus:border-amber-400/40 focus:ring-[3px] focus:ring-amber-400/20 disabled:opacity-50';

interface SpotlightBidFormProps {
	creatorId: string;
	slots: SpotlightSlot[];
	highestBid: number | null;
	minIncrement: number | null;
	/** Protocol fee in bps for the breakdown; defaults when omitted (#1584). */
	feeBps?: number | null;
	disabled?: boolean;
	/** Called after a bid is placed, e.g. to close the Place Bid modal (#1584). */
	onPlaced?: () => void;
}

/**
 * Place Bid form for the spotlight round (#1147). Shows the minimum accepted
 * bid, validates against it, then calls `place_spotlight_bid`.
 */
export default function SpotlightBidForm({
	creatorId,
	slots,
	highestBid,
	minIncrement,
	feeBps,
	disabled = false,
	onPlaced,
}: SpotlightBidFormProps) {
	const { isConnected } = useAccount();
	const mutation = usePlaceSpotlightBidMutation(creatorId);

	const [slotId, setSlotId] = useState(slots[0]?.id ?? '');
	const [amountText, setAmountText] = useState('');
	const [showError, setShowError] = useState(false);

	const minimumBid = getMinimumSpotlightBid(highestBid, minIncrement);
	const amount = Number(amountText);
	const validationError = validateSpotlightBid(
		amountText.trim() === '' ? Number.NaN : amount,
		minimumBid,
		slotId
	);
	const simulatedBid = getSimulatedActionState('auction-bids');
	const isBusy = mutation.isPending || disabled;

	const handleSubmit = (e: React.FormEvent) => {
		e.preventDefault();
		if (isBusy) return;
		if (validationError) {
			setShowError(true);
			return;
		}

		const slotLabel = slots.find(s => s.id === slotId)?.label ?? 'this slot';
		mutation.mutate(
			{ slotId, amount },
			{
				onSuccess: () => {
					setAmountText('');
					setShowError(false);
					toast.custom(() => (
						<SpotlightBidPlacedToast amount={amount} slotLabel={slotLabel} />
					));
					onPlaced?.();
				},
			}
		);
	};

	return (
		<form onSubmit={handleSubmit} className="space-y-4" noValidate data-testid="spotlight-bid-form">
			<DemoDataBanner feature="auction-bids" />
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<div className="space-y-1.5">
					<label htmlFor="spotlight-slot" className="text-xs font-bold uppercase tracking-[0.18em] text-white/50">
						Spotlight slot
					</label>
					<select
						id="spotlight-slot"
						data-testid="spotlight-slot-select"
						value={slotId}
						onChange={e => setSlotId(e.target.value)}
						disabled={isBusy}
						className={fieldClass}
					>
						{slots.map(slot => (
							<option key={slot.id} value={slot.id} className="bg-[#06111f]">
								{slot.label}
							</option>
						))}
					</select>
				</div>

				<div className="space-y-1.5">
					<label htmlFor="spotlight-bid-amount" className="text-xs font-bold uppercase tracking-[0.18em] text-white/50">
						Bid amount (XLM)
					</label>
					<input
						id="spotlight-bid-amount"
						data-testid="spotlight-bid-input"
						type="number"
						inputMode="decimal"
						min={0}
						step="0.01"
						value={amountText}
						onChange={e => setAmountText(e.target.value)}
						disabled={isBusy}
						placeholder={`At least ${formatAuctionBidAmount(minimumBid)}`}
						aria-invalid={showError && validationError ? 'true' : undefined}
						aria-describedby="spotlight-bid-minimum"
						className={fieldClass}
					/>
				</div>
			</div>

			<p id="spotlight-bid-minimum" data-testid="spotlight-min-bid" className="text-xs text-white/50">
				Minimum bid: <span className="font-bold text-amber-300">{formatAuctionBidAmount(minimumBid)}</span>
			</p>

			{amount > 0 && Number.isFinite(amount) && (
				<dl
					data-testid="spotlight-fee-breakdown"
					className="space-y-1 rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-white/60"
				>
					{(() => {
						const breakdown = computeSpotlightFeeBreakdown(amount, feeBps);
						return (
							<>
								<div className="flex justify-between">
									<dt>Bid amount</dt>
									<dd>{formatAuctionBidAmount(breakdown.amount)}</dd>
								</div>
								<div className="flex justify-between">
									<dt>
										Protocol fee ({(breakdown.feeBps / 100).toFixed(2)}%)
									</dt>
									<dd>{formatAuctionBidAmount(breakdown.fee)}</dd>
								</div>
								<div className="flex justify-between font-bold text-white">
									<dt>Total</dt>
									<dd data-testid="spotlight-fee-total">
										{formatAuctionBidAmount(breakdown.total)}
									</dd>
								</div>
							</>
						);
					})()}
				</dl>
			)}

			{showError && validationError && (
				<p role="alert" data-testid="spotlight-bid-error" className="text-xs text-red-400">
					{validationError}
				</p>
			)}

			<Button
				type="submit"
				data-testid="spotlight-bid-submit"
				disabled={isBusy || simulatedBid.isBlocked}
				title={simulatedBid.blockedReason ?? undefined}
			>
				{mutation.isPending
					? 'Placing bid…'
					: isConnected
						? 'Place Bid'
						: 'Connect wallet to bid'}
			</Button>
		</form>
	);
}
