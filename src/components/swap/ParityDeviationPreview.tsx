import { cn } from '@/lib/utils';
import { formatNumber } from '@/utils/numberFormat.utils';
import {
	type SwapParityResult,
	formatDeviationPercent,
} from '@/utils/swapParity.utils';

interface ParityDeviationPreviewProps {
	parity: SwapParityResult;
	offeredKeyName?: string;
	desiredKeyName?: string;
	className?: string;
}

/**
 * Live parity deviation preview for an atomic key swap (#1650).
 *
 * Shows the market value of both legs and how far apart they are, coloured
 * green while the deviation sits inside the configured tolerance and red as
 * soon as it exceeds it. The tolerance boundary itself counts as inside.
 */
export function ParityDeviationPreview({
	parity,
	offeredKeyName,
	desiredKeyName,
	className,
}: ParityDeviationPreviewProps) {
	if (!parity.isComputable) return null;

	const askingMore = parity.deviationBps > 0;
	const direction = askingMore
		? 'asking for more value than you offer'
		: parity.deviationBps < 0
			? 'offering more value than you ask for'
			: 'at parity';

	return (
		<div
			data-testid="swap-parity-preview"
			className={cn(
				'rounded-xl border p-4 text-sm transition-colors',
				parity.exceedsTolerance
					? 'border-red-500/40 bg-red-500/10'
					: 'border-emerald-500/40 bg-emerald-500/10',
				className
			)}
		>
			<div className="mb-2 flex items-center justify-between gap-2">
				<p className="text-xs font-semibold uppercase tracking-wide text-white/60">
					Parity deviation
				</p>
				<span
					data-testid="swap-parity-deviation"
					aria-live="polite"
					className={cn(
						'font-mono text-sm font-bold',
						parity.exceedsTolerance ? 'text-red-300' : 'text-emerald-300'
					)}
				>
					{formatDeviationPercent(parity.deviationPercent)}
				</span>
			</div>

			<dl className="grid grid-cols-2 gap-2 text-xs text-white/70">
				<div>
					<dt className="text-white/50">You give</dt>
					<dd className="font-mono text-white/90">
						{formatNumber(parity.offeredValueStroops)} stroops
						{offeredKeyName ? ` of ${offeredKeyName}` : ''}
					</dd>
				</div>
				<div>
					<dt className="text-white/50">You receive</dt>
					<dd className="font-mono text-white/90">
						{formatNumber(parity.desiredValueStroops)} stroops
						{desiredKeyName ? ` of ${desiredKeyName}` : ''}
					</dd>
				</div>
			</dl>

			<p
				data-testid="swap-parity-message"
				className={cn(
					'mt-2 text-xs',
					parity.exceedsTolerance ? 'text-red-200' : 'text-emerald-200/90'
				)}
			>
				{parity.exceedsTolerance
					? `Deviation exceeds the ${formatDeviationPercent(parity.tolerancePercent)} tolerance (${parity.toleranceBps} bps) and must be reduced before submitting.`
					: `Within the ${formatDeviationPercent(parity.tolerancePercent)} tolerance (${parity.toleranceBps} bps) - you are ${direction}.`}
			</p>
		</div>
	);
}

export default ParityDeviationPreview;
