import { cn } from '@/lib/utils';
import { formatDisplayKeyPrice } from '@/utils/keyPriceDisplay.utils';
import {
	formatParityDeviationPercent,
	type SwapParityResult,
} from '@/utils/swapParity.utils';

interface ParityDeviationPreviewProps {
	/** Result of `computeSwapParity` for the proposal being drafted. */
	parity: SwapParityResult;
	offeredKeyName?: string;
	desiredKeyName?: string;
	className?: string;
}

/**
 * Shows both legs of a draft swap at live key prices and how far they sit from
 * equal value (#1650). Renders nothing when the legs cannot be priced, so the
 * form keeps its previous behaviour for unpriced keys.
 */
export function ParityDeviationPreview({
	parity,
	offeredKeyName,
	desiredKeyName,
	className,
}: ParityDeviationPreviewProps) {
	if (!parity.isComputable) return null;

	const blocked = parity.exceedsTolerance;
	const tolerancePercent = formatParityDeviationPercent(parity.maxDeviationBps);
	const deviationPercent = formatParityDeviationPercent(parity.deviationBps);
	const favoredLabel =
		parity.favoredSide === 'offered'
			? 'you give up more value'
			: parity.favoredSide === 'wanted'
				? 'you receive more value'
				: 'both sides are equal value';

	return (
		<div
			data-testid="swap-parity-preview"
			data-parity-state={blocked ? 'blocked' : 'within-tolerance'}
			role="status"
			aria-live="polite"
			className={cn(
				'rounded-xl border p-4 text-xs',
				blocked
					? 'border-red-500/40 bg-red-500/10 text-red-100'
					: 'border-emerald-500/30 bg-emerald-500/5 text-emerald-100/80',
				className
			)}
		>
			<p className="mb-2 text-xs font-semibold uppercase tracking-wide text-white/50">
				Value at current prices
			</p>
			<dl className="grid grid-cols-2 gap-2">
				<div>
					<dt className="text-white/50">You offer</dt>
					<dd
						className="font-mono text-white/90"
						data-testid="swap-parity-offered-value"
					>
						{formatDisplayKeyPrice(parity.offeredValueStroops)}
						{offeredKeyName ? <span className="text-white/50"> {offeredKeyName}</span> : null}
					</dd>
				</div>
				<div>
					<dt className="text-white/50">You want</dt>
					<dd
						className="font-mono text-white/90"
						data-testid="swap-parity-desired-value"
					>
						{formatDisplayKeyPrice(parity.desiredValueStroops)}
						{desiredKeyName ? <span className="text-white/50"> {desiredKeyName}</span> : null}
					</dd>
				</div>
			</dl>
			<p
				className={cn('mt-3', blocked ? 'text-red-100' : 'text-emerald-200')}
				data-testid="swap-parity-deviation"
			>
				Parity deviation {deviationPercent}
				{parity.deviationBps != null ? ` (${parity.deviationBps} bps)` : null}
				{' · '}
				{blocked
					? `above the ${tolerancePercent} tolerance`
					: `within the ${tolerancePercent} tolerance`}
				<span className="text-white/50"> · {favoredLabel}</span>
			</p>
			{blocked ? (
				<p
					id="swap-parity-blocked-reason"
					className="mt-2 font-medium"
					data-testid="swap-parity-blocked"
				>
					Adjust the amounts so both sides are within {tolerancePercent} of equal
					value before creating this proposal.
				</p>
			) : null}
		</div>
	);
}

export default ParityDeviationPreview;
