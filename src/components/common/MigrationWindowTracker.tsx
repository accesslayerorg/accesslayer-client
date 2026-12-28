import { Link } from 'react-router';
import { ArrowRight, CheckCircle2, Clock, GitMerge, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useNowMs } from '@/hooks/useNowMs';
import { formatCountdownDuration } from '@/utils/mergeProposal.utils';
import { formatPercent } from '@/utils/numberFormat.utils';
import {
	getKeyMigrationPercent,
	getMergeStatusLabel,
	getMigrationProgressPercent,
	getMigrationRemainingMs,
	getTotalMergeHolders,
	getTotalMigratedHolders,
	isMergeActive,
} from '@/utils/keyMerge.utils';
import type { KeyMerge } from '@/types/keyMerge';

export interface MigrationWindowTrackerProps {
	merge: KeyMerge;
	/** Deterministic clock override for tests; defaults to a 1s ticker. */
	nowMs?: number;
	className?: string;
}

/**
 * Live migration window tracker (#1648): shows time remaining and the
 * percentage of holders migrated for both source keys' balances.
 */
export default function MigrationWindowTracker({
	merge,
	nowMs,
	className,
}: MigrationWindowTrackerProps) {
	const tickingNow = useNowMs(1_000);
	const now = nowMs ?? tickingNow;

	const remainingMs = getMigrationRemainingMs(
		merge.migrationWindowEndsAt,
		now
	);
	const progressPercent = getMigrationProgressPercent(merge);
	const totalHolders = getTotalMergeHolders(merge);
	const totalMigrated = getTotalMigratedHolders(merge);
	const percentA = getKeyMigrationPercent(
		merge.holdersMigratedA,
		merge.holdersTotalA
	);
	const percentB = getKeyMigrationPercent(
		merge.holdersMigratedB,
		merge.holdersTotalB
	);
	const complete =
		merge.status === 'completed' || progressPercent >= 100;
	const windowOpen = !complete && remainingMs > 0;

	return (
		<section
			className={cn(
				'rounded-2xl border border-sky-400/25 bg-sky-400/[0.05] p-5 md:p-6',
				className
			)}
			data-testid="migration-window-tracker"
			aria-label="Merge migration window"
		>
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div>
					<div className="flex flex-wrap items-center gap-2">
						<span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-400/15 px-2.5 py-0.5 text-xs font-semibold text-sky-200">
							<GitMerge className="size-3.5" aria-hidden="true" />
							{getMergeStatusLabel(merge.status)}
						</span>
						{isMergeActive(merge) && (
							<Link
								to={`/creator/${merge.mergedKeyId}`}
								className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 underline-offset-4 hover:underline"
								data-testid="migration-merged-key-link"
							>
								{merge.mergedKeyName ?? 'Merged key'}
								<ArrowRight className="size-3.5" aria-hidden="true" />
							</Link>
						)}
					</div>
					<h3 className="mt-2.5 font-grotesque text-base font-bold text-white">
						Holder balance migration
					</h3>
					<p className="mt-1 text-xs text-white/55">
						{totalMigrated} of {totalHolders} holders migrated across both
						source keys.
					</p>
				</div>

				<div
					className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 text-xs font-semibold text-white/80"
					role="status"
					aria-live="polite"
				>
					{complete ? (
						<CheckCircle2
							className="size-3.5 text-emerald-400"
							aria-hidden="true"
						/>
					) : (
						<Clock className="size-3.5 text-amber-300" aria-hidden="true" />
					)}
					<span data-testid="migration-countdown">
						{complete
							? 'Migration complete'
							: windowOpen
								? `Time remaining: ${formatCountdownDuration(remainingMs)}`
								: 'Migration window ended'}
					</span>
				</div>
			</div>

			<div className="mt-5 space-y-2">
				<div className="flex items-center justify-between text-xs text-white/60">
					<span className="inline-flex items-center gap-1.5">
						<Users className="size-3.5" aria-hidden="true" />
						Migration progress
					</span>
					<span
						className="font-semibold text-sky-200 tabular-nums"
						data-testid="migration-migrated-percent"
					>
						{formatPercent(progressPercent, { maximumFractionDigits: 1 })}
					</span>
				</div>
				<div
					className="relative h-2 w-full overflow-hidden rounded-full bg-white/[0.08]"
					role="progressbar"
					aria-label="Holders migrated"
					aria-valuemin={0}
					aria-valuemax={100}
					aria-valuenow={Math.round(progressPercent)}
					data-testid="migration-progress-bar"
				>
					<div
						className={cn(
							'absolute inset-y-0 left-0 rounded-full transition-all duration-500',
							complete ? 'bg-emerald-500' : 'bg-sky-400'
						)}
						style={{ width: `${Math.min(100, progressPercent)}%` }}
						aria-hidden="true"
					/>
				</div>
			</div>

			<dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
				<div
					className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
					data-testid="migration-key-a-progress"
				>
					<dt className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-white/40">
						Key A &middot; {merge.keyAId}
					</dt>
					<dd className="mt-1 text-sm font-semibold text-white">
						{merge.holdersMigratedA} / {merge.holdersTotalA} holders migrated
					</dd>
					<dd className="text-xs text-sky-300">
						{formatPercent(percentA, { maximumFractionDigits: 1 })}
					</dd>
				</div>
				<div
					className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
					data-testid="migration-key-b-progress"
				>
					<dt className="text-[0.65rem] font-bold uppercase tracking-[0.22em] text-white/40">
						Key B &middot; {merge.keyBId}
					</dt>
					<dd className="mt-1 text-sm font-semibold text-white">
						{merge.holdersMigratedB} / {merge.holdersTotalB} holders migrated
					</dd>
					<dd className="text-xs text-sky-300">
						{formatPercent(percentB, { maximumFractionDigits: 1 })}
					</dd>
				</div>
			</dl>
		</section>
	);
}
