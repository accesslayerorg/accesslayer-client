import React from 'react';
import { Award, Info } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import Skeleton from '@/components/ui/skeleton';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import {
	computeFeeTierProgressPercent,
	computeFeeTierVolumeGap,
	formatFeeTierPercent,
	formatFeeTierVolume,
	type KeyFeeTier,
} from '@/utils/keyFeeTier.utils';

export interface KeyFeeTierIndicatorProps {
	/** Normalized active fee tier data from `GET /keys/:id/fee-tier`. */
	feeTier?: KeyFeeTier | null;
	/** Show a compact loading placeholder while the fee tier is fetched. */
	isLoading?: boolean;
	className?: string;
}

/**
 * Displays the active fee tier chip on the key trade panel, including:
 * - Current fee rate (`fee_bps` converted to percentage)
 * - Tooltip with current tier threshold, next tier threshold, and volume gap
 * - User's 24h volume contribution
 * - 24h volume progress bar toward unlocking the next lower fee tier (or max tier state)
 */
export const KeyFeeTierIndicator: React.FC<KeyFeeTierIndicatorProps> = ({
	feeTier,
	isLoading = false,
	className,
}) => {
	if (isLoading) {
		return (
			<div
				className={cn(
					'rounded-xl border border-white/10 bg-white/[0.02] p-3',
					className
				)}
				data-testid="fee-tier-loading"
			>
				<div className="flex items-center justify-between gap-2">
					<Skeleton className="h-5 w-28 rounded-full" />
					<Skeleton className="h-3.5 w-24" />
				</div>
				<Skeleton className="mt-2.5 h-1.5 w-full rounded-full" />
			</div>
		);
	}

	if (!feeTier) return null;

	const isMaxTier = feeTier.isMaxTier || feeTier.nextTierThreshold == null;
	const feeRateLabel = formatFeeTierPercent(feeTier.feeBps);
	const progressPercent = computeFeeTierProgressPercent(feeTier);
	const volumeGap = computeFeeTierVolumeGap(feeTier);

	const tooltipContent = (
		<div
			className="min-w-[220px] space-y-1 p-1 text-left"
			data-testid="fee-tier-tooltip"
		>
			<p className="font-semibold text-white">
				{feeTier.tierName ? `${feeTier.tierName} (${feeRateLabel})` : `Active Fee Tier (${feeRateLabel})`}
			</p>
			<p className="text-white/75">
				Current tier threshold:{' '}
				<span
					className="font-mono font-semibold text-white"
					data-testid="fee-tier-current-threshold"
				>
					{formatFeeTierVolume(feeTier.currentTierThreshold)}
				</span>
			</p>
			{isMaxTier || feeTier.nextTierThreshold == null ? (
				<p
					className="font-medium text-emerald-300"
					data-testid="fee-tier-max-reached"
				>
					Max tier reached — lowest fee tier unlocked
				</p>
			) : (
				<>
					<p className="text-white/75">
						Next tier threshold:{' '}
						<span
							className="font-mono font-semibold text-white"
							data-testid="fee-tier-next-threshold"
						>
							{formatFeeTierVolume(feeTier.nextTierThreshold)}
						</span>
						{feeTier.nextTierFeeBps != null && (
							<span className="ml-1 text-emerald-300">
								({formatFeeTierPercent(feeTier.nextTierFeeBps)})
							</span>
						)}
					</p>
					<p className="text-white/75">
						Volume gap to next tier:{' '}
						<span
							className="font-mono font-semibold text-amber-300"
							data-testid="fee-tier-volume-gap"
						>
							{formatFeeTierVolume(volumeGap)}
						</span>
					</p>
				</>
			)}
		</div>
	);

	return (
		<div
			className={cn(
				'space-y-2 rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs',
				className
			)}
			data-testid="fee-tier-indicator"
		>
			<div className="flex flex-wrap items-center justify-between gap-2">
				<Tooltip content={tooltipContent}>
					<button
						type="button"
						data-testid="fee-tier-chip"
						aria-label={`Active fee tier${feeTier.tierName ? ` ${feeTier.tierName}` : ''}: ${feeRateLabel} fee`}
						className={cn(
							'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50',
							isMaxTier
								? 'border-emerald-400/35 bg-emerald-400/15 text-emerald-300 hover:bg-emerald-400/20'
								: 'border-amber-400/30 bg-amber-400/10 text-amber-300 hover:bg-amber-400/15'
						)}
					>
						{isMaxTier && (
							<Award className="size-3 shrink-0" aria-hidden="true" />
						)}
						<span>
							Fee Tier{feeTier.tierName ? ` · ${feeTier.tierName}` : ''}
						</span>
						<span
							className="font-mono tabular-nums"
							data-testid="fee-tier-rate"
						>
							{feeRateLabel}
						</span>
						<Info className="size-3 opacity-75" aria-hidden="true" />
					</button>
				</Tooltip>

				{feeTier.userVolume24h != null && (
					<span
						className="text-white/60 tabular-nums"
						data-testid="fee-tier-user-volume"
					>
						Your 24h vol:{' '}
						<span className="font-mono font-semibold text-white/90">
							{formatFeeTierVolume(feeTier.userVolume24h)}
						</span>
					</span>
				)}
			</div>

			<div className="space-y-1">
				<div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/60">
					{isMaxTier || feeTier.nextTierThreshold == null ? (
						<span
							className="font-semibold text-emerald-300"
							data-testid="fee-tier-max-tier-badge"
						>
							Max tier reached
						</span>
					) : (
						<span>24h volume to next tier</span>
					)}

					<span
						className="font-mono tabular-nums text-white/75"
						data-testid="fee-tier-progress-label"
					>
						{isMaxTier || feeTier.nextTierThreshold == null
							? `${formatFeeTierVolume(feeTier.volume24h)} (24h)`
							: `${formatFeeTierVolume(feeTier.volume24h)} / ${formatFeeTierVolume(feeTier.nextTierThreshold)} (${progressPercent}%)`}
					</span>
				</div>

				<Progress
					value={progressPercent}
					data-testid="fee-tier-progress-bar"
					aria-label={
						isMaxTier
							? 'Max fee tier reached'
							: `24h volume progress toward next fee tier: ${progressPercent}%`
					}
					className={cn(
						'h-1.5 bg-white/10',
						isMaxTier
							? '[&>div]:bg-emerald-400'
							: '[&>div]:bg-amber-400'
					)}
				/>
			</div>
		</div>
	);
};

export default KeyFeeTierIndicator;
