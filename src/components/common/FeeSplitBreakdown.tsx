/**
 * Fee split section for the trade confirmation modal (#1671).
 *
 * Shows how the trade fee is shared between the protocol treasury, creator
 * earnings, and the LP reward pool. Collapsed by default so the modal stays
 * clean; expanding it reveals three rows with each destination's basis-point
 * percentage, estimated amount and an explanatory tooltip.
 */

import React, { useId, useState } from 'react';
import {
	ChevronDown,
	ChevronRight,
	HelpCircle,
	PieChart,
	RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { formatDisplayKeyPrice } from '@/utils/keyPriceDisplay.utils';
import { bpsToPercent } from '@/utils/numberFormat.utils';
import {
	computeFeeSplitRows,
	type FeeSplitConfig,
} from '@/utils/feeSplit.utils';

export interface FeeSplitBreakdownProps {
	/** Split config from `GET /keys/:id/fee-split`; null when not configured. */
	config: FeeSplitConfig | null;
	/** Total trade fee in stroops that the split applies to. */
	totalFeeStroops?: number | null;
	/** True while the fee split request is in flight. */
	isLoading?: boolean;
	/** Error message when the fee split request failed. */
	error?: string | null;
	/** Retry callback for the error state. */
	onRetry?: () => void;
}

const FeeSplitBreakdown: React.FC<FeeSplitBreakdownProps> = ({
	config,
	totalFeeStroops,
	isLoading = false,
	error = null,
	onRetry,
}) => {
	const [expanded, setExpanded] = useState(false);
	const [previousConfig, setPreviousConfig] = useState(config);
	const contentId = useId();

	// Collapse again whenever a new split config arrives (for example after a
	// key change). Resetting during render avoids an effect that could race
	// with a toggle click right after the config loads.
	if (config !== previousConfig) {
		setPreviousConfig(config);
		setExpanded(false);
	}

	if (error) {
		return (
			<div
				className="rounded-xl border border-red-500/30 bg-red-500/5 p-3"
				role="alert"
				data-testid="fee-split-error"
			>
				<p className="text-xs text-red-300">
					Couldn't load the fee split. {error}
				</p>
				<Button
					type="button"
					variant="ghost"
					size="sm"
					onClick={onRetry}
					className="mt-1 h-auto p-1 text-xs text-red-400 hover:bg-red-500/10 hover:text-red-300"
					data-testid="fee-split-retry"
				>
					<RefreshCw className="mr-1 h-3 w-3" />
					Retry
				</Button>
			</div>
		);
	}

	if (isLoading) {
		return (
			<div
				className="rounded-xl border border-white/10 bg-white/[0.03] p-3"
				role="status"
				aria-live="polite"
				data-testid="fee-split-loading"
			>
				<div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white/70">
					<PieChart className="h-3.5 w-3.5 text-amber-400" />
					<span>Fee Split</span>
				</div>
				<p className="mt-1.5 text-xs text-white/50">Fetching fee split…</p>
			</div>
		);
	}

	if (!config) return null;

	const rows = computeFeeSplitRows(config, totalFeeStroops);

	return (
		<div
			className="rounded-xl border border-white/10 bg-white/[0.03] p-3"
			data-testid="fee-split-section"
		>
			<button
				type="button"
				onClick={() => setExpanded(previous => !previous)}
				aria-expanded={expanded}
				aria-controls={contentId}
				className="flex w-full items-center justify-between gap-2 text-left"
				data-testid="fee-split-toggle"
			>
				<span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white/70">
					{expanded ? (
						<ChevronDown className="h-3.5 w-3.5 text-white/60" />
					) : (
						<ChevronRight className="h-3.5 w-3.5 text-white/60" />
					)}
					<PieChart className="h-3.5 w-3.5 text-amber-400" />
					<span>Fee Split</span>
				</span>
				<span className="text-[11px] text-white/50">
					{expanded ? 'Hide' : 'How the fee is shared'}
				</span>
			</button>

			{expanded && (
				<div
					id={contentId}
					className="mt-2.5 space-y-2 border-t border-white/10 pt-2.5"
					data-testid="fee-split-content"
				>
					{rows.map(row => (
						<div
							key={row.id}
							className="flex items-center justify-between gap-2 text-xs"
							data-testid={`fee-split-row-${row.id}`}
						>
							<span className="flex items-center gap-1 text-white/60">
								<span>{row.label}</span>
								<Tooltip content={row.explanation}>
									<button
										type="button"
										className="inline-flex cursor-help items-center rounded-sm text-white/50 hover:text-white/80 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400"
										data-testid={`fee-split-${row.id}-tooltip`}
										aria-label={`${row.label} info`}
									>
										<HelpCircle className="h-3 w-3" />
									</button>
								</Tooltip>
							</span>
							<span className="flex items-center gap-2 text-right">
								<span
									className={cn(
										'rounded-md bg-white/5 px-1.5 py-0.5 font-mono text-[11px] text-white/70 tabular-nums'
									)}
									data-testid={`fee-split-${row.id}-share`}
								>
									{row.bps} bps ({bpsToPercent(row.bps)})
								</span>
								<span
									className="min-w-[64px] font-mono font-semibold text-white/90 tabular-nums"
									data-testid={`fee-split-${row.id}-amount`}
								>
									{formatDisplayKeyPrice(row.amountStroops)}
								</span>
							</span>
						</div>
					))}
				</div>
			)}
		</div>
	);
};

export default FeeSplitBreakdown;
